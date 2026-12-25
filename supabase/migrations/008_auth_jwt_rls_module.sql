-- CafeCo Authentication, Custom JWT Claims, Shared Tablet PIN & RLS Security Module
-- Version: 008_auth_jwt_rls_module

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. ROLE ENUM & SCHEMA EXTENSIONS
-- ============================================================================
alter type public.staff_role add value if not exists 'super_admin';
alter type public.staff_role add value if not exists 'manager';

-- 1.1 Tenants: SaaS plan tier & active status
alter table public.tenants
  add column if not exists plan_tier text not null default 'starter'
    check (plan_tier in ('starter', 'pro', 'fleet')),
  add column if not exists is_active boolean not null default true;

-- 1.2 Locations (Trucks / Branches per Tenant)
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists locations_tenant_idx on public.locations (tenant_id, is_active);

drop trigger if exists locations_set_updated_at on public.locations;
create trigger locations_set_updated_at
before update on public.locations
for each row execute function public.set_updated_at();

-- Backfill a default location for any existing tenant that does not have one
insert into public.locations (tenant_id, name, address, is_active)
select t.id, t.name || ' - Main', t.address_note, true
from public.tenants t
where not exists (
  select 1 from public.locations l where l.tenant_id = t.id
);

-- 1.3 Profiles: location_id, pin_hash, lockout tracking
alter table public.profiles
  add column if not exists location_id uuid references public.locations (id) on delete set null,
  add column if not exists pin_hash text,
  add column if not exists pin_attempts integer not null default 0 check (pin_attempts >= 0),
  add column if not exists pin_locked_until timestamptz;

alter table public.profiles
  alter column pin_code_hash drop not null;

-- Migrate any existing pin_code_hash into pin_hash
update public.profiles
set pin_hash = pin_code_hash
where pin_hash is null and pin_code_hash is not null;

-- Assign default location to existing profiles missing location_id
update public.profiles p
set location_id = (
  select l.id from public.locations l
  where l.tenant_id = p.tenant_id
  order by l.created_at asc
  limit 1
)
where p.location_id is null;

create index if not exists profiles_location_idx on public.profiles (location_id);

-- 1.4 Orders: location_id, voided_by, voided_at, customer_user_id (for QR guest tracking)
alter table public.orders
  add column if not exists location_id uuid references public.locations (id) on delete set null,
  add column if not exists voided_by uuid references public.profiles (id) on delete set null,
  add column if not exists voided_at timestamptz,
  add column if not exists customer_user_id uuid references auth.users (id) on delete set null;

create index if not exists orders_customer_user_idx on public.orders (customer_user_id)
  where customer_user_id is not null;

-- 1.5 Auth & Security Audit Logs
create table if not exists public.auth_audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  action text not null check (
    action in ('login', 'pin_switch', 'pin_failed', 'void_order', 'staff_revoked', 'staff_invited')
  ),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists auth_audit_logs_tenant_created_idx
  on public.auth_audit_logs (tenant_id, created_at desc);
create index if not exists auth_audit_logs_actor_idx
  on public.auth_audit_logs (actor_profile_id, created_at desc);

-- ============================================================================
-- 2. JWT & AUTHORIZATION HELPER FUNCTIONS
-- ============================================================================
create or replace function public.jwt_tenant_id()
returns uuid
language sql
stable
as $$
  select nullif(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::uuid;
$$;

create or replace function public.jwt_location_id()
returns uuid
language sql
stable
as $$
  select nullif(auth.jwt() -> 'app_metadata' ->> 'location_id', '')::uuid;
$$;

create or replace function public.jwt_role()
returns text
language sql
stable
as $$
  select nullif(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

create or replace function public.jwt_plan_tier()
returns text
language sql
stable
as $$
  select coalesce(nullif(auth.jwt() -> 'app_metadata' ->> 'plan_tier', ''), 'starter');
$$;

create or replace function public.is_staff_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when public.jwt_role() = 'super_admin' then true
      when coalesce((auth.jwt() -> 'app_metadata' ->> 'is_active')::boolean, false) = false then false
      else exists (
        select 1
        from public.profiles p
        join public.tenants t on t.id = p.tenant_id
        where p.id = auth.uid()
          and p.is_active = true
          and t.is_active = true
      )
    end;
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
as $$
  select public.jwt_role() = 'super_admin';
$$;

-- Keep legacy helper functions aligned with JWT claims + active DB check
create or replace function public.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_staff_active() then coalesce(
      public.jwt_tenant_id(),
      (select tenant_id from public.profiles where id = auth.uid() and is_active = true limit 1)
    )
    else null
  end;
$$;

create or replace function public.current_staff_role()
returns public.staff_role
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_staff_active() then coalesce(
      nullif(public.jwt_role(), '')::public.staff_role,
      (select role from public.profiles where id = auth.uid() and is_active = true limit 1)
    )
    else null
  end;
$$;

create or replace function public.is_tenant_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_staff_active()
    and public.jwt_role() in ('owner', 'manager', 'admin', 'super_admin');
$$;

-- ============================================================================
-- 3. CUSTOM ACCESS TOKEN HOOK (SUPABASE AUTH)
-- ============================================================================
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_claims jsonb;
  v_app_meta jsonb;
  v_user_id uuid;
  v_is_anon boolean;
  v_profile record;
begin
  v_claims := coalesce(event -> 'claims', '{}'::jsonb);
  v_app_meta := coalesce(v_claims -> 'app_metadata', '{}'::jsonb);
  v_user_id := nullif(event ->> 'user_id', '')::uuid;
  v_is_anon := coalesce((v_claims ->> 'is_anonymous')::boolean, false);

  -- Preserve Super Admin platform operator claim
  if (v_app_meta ->> 'role') = 'super_admin' then
    v_app_meta := v_app_meta || jsonb_build_object(
      'role', 'super_admin',
      'is_active', true
    );
    v_claims := jsonb_set(v_claims, '{app_metadata}', v_app_meta, true);
    return jsonb_set(event, '{claims}', v_claims, true);
  end if;

  -- Guest / Anonymous QR customer session
  if v_is_anon or v_user_id is null then
    v_app_meta := v_app_meta || jsonb_build_object(
      'tenant_id', null,
      'location_id', null,
      'role', 'guest',
      'plan_tier', 'starter',
      'is_active', true
    );
    v_claims := jsonb_set(v_claims, '{app_metadata}', v_app_meta, true);
    return jsonb_set(event, '{claims}', v_claims, true);
  end if;

  -- Staff / Owner lookup
  select
    p.tenant_id,
    coalesce(p.location_id, (
      select l.id from public.locations l
      where l.tenant_id = p.tenant_id and l.is_active = true
      order by l.created_at asc
      limit 1
    )) as location_id,
    p.role::text as role,
    t.plan_tier,
    (p.is_active and t.is_active) as is_active
  into v_profile
  from public.profiles p
  join public.tenants t on t.id = p.tenant_id
  where p.id = v_user_id
  limit 1;

  if found then
    v_app_meta := v_app_meta || jsonb_build_object(
      'tenant_id', v_profile.tenant_id,
      'location_id', v_profile.location_id,
      'role', v_profile.role,
      'plan_tier', v_profile.plan_tier,
      'is_active', v_profile.is_active
    );
  else
    v_app_meta := v_app_meta || jsonb_build_object(
      'tenant_id', null,
      'location_id', null,
      'role', 'guest',
      'plan_tier', 'starter',
      'is_active', false
    );
  end if;

  v_claims := jsonb_set(v_claims, '{app_metadata}', v_app_meta, true);
  return jsonb_set(event, '{claims}', v_claims, true);
end;
$$;

-- Required permissions for Supabase Auth Hook
grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;

grant select on table public.profiles to supabase_auth_admin;
grant select on table public.tenants to supabase_auth_admin;
grant select on table public.locations to supabase_auth_admin;

-- ============================================================================
-- 4. OWNER SIGNUP ATOMIC PROVISIONING TRIGGER
-- ============================================================================
create or replace function public.handle_new_owner_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_location_id uuid;
  v_business_name text;
  v_full_name text;
  v_slug text;
begin
  -- Skip anonymous QR customers and admin-invited staff (handled by invite-staff Edge Function)
  if coalesce(new.is_anonymous, false) = true then
    return new;
  end if;

  if coalesce((new.raw_app_meta_data ->> 'invited_by_admin')::boolean, false) = true
     or (new.raw_app_meta_data ->> 'role') = 'super_admin' then
    return new;
  end if;

  -- Skip if profile already exists
  if exists (select 1 from public.profiles where id = new.id) then
    return new;
  end if;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'owner'), '@', 1)
  );
  v_business_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'business_name'), ''),
    v_full_name || '''s Cafe'
  );
  v_slug := regexp_replace(lower(v_business_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then
    v_slug := 'cafeco';
  end if;
  v_slug := v_slug || '-' || substr(replace(new.id::text, '-', ''), 1, 6);

  insert into public.tenants (name, slug, plan_tier, is_active)
  values (left(v_business_name, 120), v_slug, 'starter', true)
  returning id into v_tenant_id;

  insert into public.locations (tenant_id, name, is_active)
  values (v_tenant_id, 'Main Location', true)
  returning id into v_location_id;

  insert into public.profiles (id, tenant_id, location_id, full_name, role, is_active)
  values (new.id, v_tenant_id, v_location_id, left(v_full_name, 120), 'owner', true);

  insert into public.auth_audit_logs (tenant_id, user_id, actor_profile_id, action, metadata)
  values (
    v_tenant_id,
    new.id,
    new.id,
    'login',
    jsonb_build_object('event', 'owner_signup', 'provider', coalesce(new.raw_app_meta_data ->> 'provider', 'email'))
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_provision_owner on auth.users;
create trigger on_auth_user_created_provision_owner
after insert on auth.users
for each row execute function public.handle_new_owner_signup();

-- ============================================================================
-- 5. COLUMN-LEVEL PROTECTION & SAFE PROFILE VIEW
-- ============================================================================
revoke select (pin_hash, pin_code_hash) on public.profiles from authenticated, anon;

create or replace view public.profiles_safe as
select
  id,
  tenant_id,
  location_id,
  full_name,
  role,
  pin_attempts,
  pin_locked_until,
  is_active,
  created_at,
  updated_at
from public.profiles;

grant select on public.profiles_safe to authenticated;

-- ============================================================================
-- 6. STRICT ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.tenants enable row level security;
alter table public.locations enable row level security;
alter table public.profiles enable row level security;
alter table public.auth_audit_logs enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.modifier_groups enable row level security;
alter table public.modifier_options enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- 6.1 Tenants
drop policy if exists "tenants_public_read" on public.tenants;
drop policy if exists "tenants_admin_update" on public.tenants;
drop policy if exists "tenants_select_isolated" on public.tenants;
drop policy if exists "tenants_owner_update" on public.tenants;

-- Allow authenticated staff to read their own tenant, super_admin to read all,
-- and public QR menu slug lookup when qr_ordering_enabled = true & is_active = true
create policy "tenants_select_isolated"
on public.tenants for select
using (
  public.is_super_admin()
  or (id = public.jwt_tenant_id() and public.is_staff_active())
  or (qr_ordering_enabled = true and is_active = true)
);

create policy "tenants_owner_update"
on public.tenants for update
using (
  public.is_super_admin()
  or (id = public.jwt_tenant_id() and public.jwt_role() = 'owner' and public.is_staff_active())
)
with check (
  public.is_super_admin()
  or (id = public.jwt_tenant_id() and public.jwt_role() = 'owner' and public.is_staff_active())
);

-- 6.2 Locations
drop policy if exists "locations_select_isolated" on public.locations;
drop policy if exists "locations_owner_manage" on public.locations;

create policy "locations_select_isolated"
on public.locations for select
using (
  public.is_super_admin()
  or (tenant_id = public.jwt_tenant_id() and public.is_staff_active())
);

create policy "locations_owner_manage"
on public.locations for all
using (
  public.is_super_admin()
  or (tenant_id = public.jwt_tenant_id() and public.jwt_role() = 'owner' and public.is_staff_active())
)
with check (
  public.is_super_admin()
  or (tenant_id = public.jwt_tenant_id() and public.jwt_role() = 'owner' and public.is_staff_active())
);

-- 6.3 Profiles
drop policy if exists "profiles_tenant_select" on public.profiles;
drop policy if exists "profiles_admin_manage" on public.profiles;
drop policy if exists "profiles_manager_insert" on public.profiles;
drop policy if exists "profiles_manager_update" on public.profiles;
drop policy if exists "profiles_manager_delete" on public.profiles;

create policy "profiles_tenant_select"
on public.profiles for select
using (
  public.is_super_admin()
  or (tenant_id = public.jwt_tenant_id() and public.is_staff_active())
);

create policy "profiles_manager_insert"
on public.profiles for insert
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

create policy "profiles_manager_update"
on public.profiles for update
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
)
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

create policy "profiles_manager_delete"
on public.profiles for delete
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() = 'owner'
    and public.is_staff_active()
  )
);

-- 6.4 Auth Audit Logs
drop policy if exists "auth_audit_logs_select" on public.auth_audit_logs;
create policy "auth_audit_logs_select"
on public.auth_audit_logs for select
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

-- 6.5 Categories, Menu Items, Modifiers
drop policy if exists "categories_public_read" on public.categories;
drop policy if exists "categories_admin_write" on public.categories;

create policy "categories_public_read"
on public.categories for select
using (
  is_active = true
  or (tenant_id = public.jwt_tenant_id() and public.is_staff_active())
  or public.is_super_admin()
);

create policy "categories_admin_write"
on public.categories for all
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
)
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

drop policy if exists "menu_items_public_read" on public.menu_items;
drop policy if exists "menu_items_staff_update" on public.menu_items;
drop policy if exists "menu_items_admin_insert_delete" on public.menu_items;
drop policy if exists "menu_items_admin_delete" on public.menu_items;

create policy "menu_items_public_read"
on public.menu_items for select
using (
  is_available = true
  or (tenant_id = public.jwt_tenant_id() and public.is_staff_active())
  or public.is_super_admin()
);

create policy "menu_items_admin_insert"
on public.menu_items for insert
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

create policy "menu_items_admin_update"
on public.menu_items for update
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
)
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

create policy "menu_items_admin_delete"
on public.menu_items for delete
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

drop policy if exists "modifier_groups_public_read" on public.modifier_groups;
drop policy if exists "modifier_groups_admin_write" on public.modifier_groups;

create policy "modifier_groups_public_read"
on public.modifier_groups for select
using (true);

create policy "modifier_groups_admin_write"
on public.modifier_groups for all
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
)
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

drop policy if exists "modifier_options_public_read" on public.modifier_options;
drop policy if exists "modifier_options_admin_write" on public.modifier_options;

create policy "modifier_options_public_read"
on public.modifier_options for select
using (
  is_available = true
  or (tenant_id = public.jwt_tenant_id() and public.is_staff_active())
  or public.is_super_admin()
);

create policy "modifier_options_admin_write"
on public.modifier_options for all
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
)
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin')
    and public.is_staff_active()
  )
);

-- 6.6 Orders & Order Items (Staff + Kitchen + Void Restrictions + Guest Own-Order Tracking)
drop policy if exists "orders_tenant_select" on public.orders;
drop policy if exists "orders_tenant_insert" on public.orders;
drop policy if exists "orders_tenant_update" on public.orders;

create policy "orders_tenant_select"
on public.orders for select
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.is_staff_active()
    and (
      public.jwt_role() in ('owner', 'manager', 'admin', 'cashier')
      or (public.jwt_role() = 'kitchen' and status in ('pending', 'preparing', 'ready'))
    )
  )
  or (customer_user_id is not null and customer_user_id = auth.uid())
);

create policy "orders_tenant_insert"
on public.orders for insert
with check (
  (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin', 'cashier')
    and public.is_staff_active()
  )
  or (
    source = 'qr'
    and customer_user_id = auth.uid()
    and exists (
      select 1 from public.tenants t
      where t.id = tenant_id and t.qr_ordering_enabled = true and t.is_active = true
    )
  )
);

create policy "orders_tenant_update"
on public.orders for update
using (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin', 'cashier', 'kitchen')
    and public.is_staff_active()
  )
)
with check (
  public.is_super_admin()
  or (
    tenant_id = public.jwt_tenant_id()
    and public.jwt_role() in ('owner', 'manager', 'admin', 'cashier', 'kitchen')
    and public.is_staff_active()
  )
);

drop policy if exists "order_items_select" on public.order_items;
drop policy if exists "order_items_insert" on public.order_items;
drop policy if exists "order_items_update" on public.order_items;

create policy "order_items_select"
on public.order_items for select
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (
        public.is_super_admin()
        or (o.tenant_id = public.jwt_tenant_id() and public.is_staff_active())
        or (o.customer_user_id is not null and o.customer_user_id = auth.uid())
      )
  )
);

create policy "order_items_insert"
on public.order_items for insert
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (
        (o.tenant_id = public.jwt_tenant_id()
         and public.jwt_role() in ('owner', 'manager', 'admin', 'cashier')
         and public.is_staff_active())
        or (o.source = 'qr' and o.customer_user_id = auth.uid())
      )
  )
);

create policy "order_items_update"
on public.order_items for update
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and o.tenant_id = public.jwt_tenant_id()
      and public.jwt_role() in ('owner', 'manager', 'admin', 'cashier', 'kitchen')
      and public.is_staff_active()
  )
);

-- Enforce strict role rules on order updates (kitchen status-only, owner/manager-only void/refund)
create or replace function public.enforce_order_update_permissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    return new;
  end if;

  if not public.is_staff_active() then
    raise exception 'Inactive staff account cannot modify orders';
  end if;

  v_role := public.jwt_role();

  -- Kitchen can only transition preparing -> ready (or pending -> preparing -> ready)
  if v_role = 'kitchen' then
    if new.status::text not in ('preparing', 'ready')
      or new.payment_status is distinct from old.payment_status
      or new.refunded_amount is distinct from old.refunded_amount
      or new.refund_reason is distinct from old.refund_reason
      or new.subtotal is distinct from old.subtotal
      or new.tax_amount is distinct from old.tax_amount
      or new.discount_amount is distinct from old.discount_amount
      or new.total_amount is distinct from old.total_amount then
      raise exception 'Kitchen staff may only update status to preparing or ready';
    end if;
  end if;

  -- Void / refund / cancel after payment restricted to owner/manager
  if (
    (old.payment_status = 'paid' and new.status::text = 'cancelled')
    or new.payment_status::text in ('refunded', 'partial_refund')
    or coalesce(new.refunded_amount, 0) > coalesce(old.refunded_amount, 0)
  ) then
    if v_role not in ('owner', 'manager', 'admin', 'super_admin') then
      raise exception 'Only owner or manager can void or refund paid orders';
    end if;
    new.voided_by := coalesce(new.voided_by, auth.uid());
    new.voided_at := coalesce(new.voided_at, timezone('utc', now()));

    insert into public.auth_audit_logs (tenant_id, user_id, actor_profile_id, action, metadata)
    values (
      old.tenant_id,
      auth.uid(),
      new.voided_by,
      'void_order',
      jsonb_build_object(
        'order_id', old.id,
        'order_number', old.order_number,
        'previous_status', old.status,
        'new_status', new.status,
        'payment_status', new.payment_status
      )
    );
  end if;

  return new;
end;
$$;

drop trigger if exists orders_enforce_update_permissions on public.orders;
create trigger orders_enforce_update_permissions
before update on public.orders
for each row execute function public.enforce_order_update_permissions();

-- ============================================================================
-- 7. STORAGE BUCKET & POLICIES (menu-images)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('menu-images', 'menu-images', true)
on conflict (id) do update set public = true;

drop policy if exists "menu_images_public_select" on storage.objects;
drop policy if exists "menu_images_tenant_insert" on storage.objects;
drop policy if exists "menu_images_tenant_update" on storage.objects;
drop policy if exists "menu_images_tenant_delete" on storage.objects;

create policy "menu_images_public_select"
on storage.objects for select
using (bucket_id = 'menu-images');

create policy "menu_images_tenant_insert"
on storage.objects for insert
with check (
  bucket_id = 'menu-images'
  and public.is_staff_active()
  and public.jwt_role() in ('owner', 'manager', 'admin', 'super_admin')
  and (storage.foldername(name))[1] = public.jwt_tenant_id()::text
);

create policy "menu_images_tenant_update"
on storage.objects for update
using (
  bucket_id = 'menu-images'
  and public.is_staff_active()
  and public.jwt_role() in ('owner', 'manager', 'admin', 'super_admin')
  and (storage.foldername(name))[1] = public.jwt_tenant_id()::text
);

create policy "menu_images_tenant_delete"
on storage.objects for delete
using (
  bucket_id = 'menu-images'
  and public.is_staff_active()
  and public.jwt_role() in ('owner', 'manager', 'admin', 'super_admin')
  and (storage.foldername(name))[1] = public.jwt_tenant_id()::text
);
