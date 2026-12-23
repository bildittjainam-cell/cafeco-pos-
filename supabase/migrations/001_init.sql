-- CafeCo Multi-Tenant Food Truck POS, KDS & QR Ordering Schema
-- Version: 001_init

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. ENUMS
-- ============================================================================
do $$
begin
  if not exists (select 1 from pg_type where typname = 'staff_role') then
    create type public.staff_role as enum ('owner', 'admin', 'cashier', 'kitchen');
  end if;
  if not exists (select 1 from pg_type where typname = 'order_source') then
    create type public.order_source as enum ('pos', 'qr');
  end if;
  if not exists (select 1 from pg_type where typname = 'order_status') then
    create type public.order_status as enum ('pending', 'preparing', 'ready', 'completed', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_method_type') then
    create type public.payment_method_type as enum ('cash', 'upi', 'card', 'split');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_status_type') then
    create type public.payment_status_type as enum ('unpaid', 'paid', 'refunded', 'partial_refund');
  end if;
  if not exists (select 1 from pg_type where typname = 'shift_status_type') then
    create type public.shift_status_type as enum ('open', 'closed');
  end if;
end
$$;

-- ============================================================================
-- 2. UTILITY FUNCTIONS
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 3. TABLES
-- ============================================================================

-- 3.1 Tenants (Food Truck Brands / Locations)
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  logo_url text,
  currency text not null default 'INR',
  currency_symbol text not null default '₹',
  gst_number text,
  tax_rate_percent numeric(5, 2) not null default 5.00 check (tax_rate_percent >= 0 and tax_rate_percent <= 50),
  upi_vpa text,
  address_note text,
  qr_ordering_enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger tenants_set_updated_at
before update on public.tenants
for each row execute function public.set_updated_at();

-- 3.2 Profiles (Staff & Owners linked to auth.users + tenant)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 1 and 120),
  role public.staff_role not null default 'cashier',
  pin_code_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists profiles_tenant_idx on public.profiles (tenant_id);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- 3.3 Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists categories_tenant_sort_idx on public.categories (tenant_id, sort_order);

-- 3.4 Menu Items
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text,
  base_price numeric(10, 2) not null check (base_price >= 0),
  image_url text,
  is_veg boolean not null default true,
  is_available boolean not null default true,
  sku text,
  kds_station text not null default 'Hot Kitchen',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists menu_items_tenant_cat_idx on public.menu_items (tenant_id, category_id, sort_order);

create trigger menu_items_set_updated_at
before update on public.menu_items
for each row execute function public.set_updated_at();

-- 3.5 Modifier Groups & Options
create table if not exists public.modifier_groups (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  min_select integer not null default 0 check (min_select >= 0),
  max_select integer not null default 1 check (max_select >= 1),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists modifier_groups_tenant_idx on public.modifier_groups (tenant_id);

create table if not exists public.modifier_options (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  group_id uuid not null references public.modifier_groups (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  price_delta numeric(10, 2) not null default 0,
  is_available boolean not null default true,
  sort_order integer not null default 0
);

create index if not exists modifier_options_group_idx on public.modifier_options (group_id, sort_order);

create table if not exists public.menu_item_modifier_groups (
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  modifier_group_id uuid not null references public.modifier_groups (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (menu_item_id, modifier_group_id)
);

-- 3.6 Daily Token Counter (Atomic Daily #01 Reset per Tenant)
create table if not exists public.daily_token_counters (
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  token_date date not null default (timezone('Asia/Kolkata', now()))::date,
  last_token integer not null default 0,
  primary key (tenant_id, token_date)
);

create or replace function public.next_daily_token(p_tenant_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date date := (timezone('Asia/Kolkata', now()))::date;
  v_token integer;
begin
  insert into public.daily_token_counters (tenant_id, token_date, last_token)
  values (p_tenant_id, v_date, 1)
  on conflict (tenant_id, token_date)
  do update set last_token = daily_token_counters.last_token + 1
  returning last_token into v_token;

  return v_token;
end;
$$;

-- 3.7 Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  order_number text not null,
  token_number integer not null,
  source public.order_source not null default 'pos',
  order_type text not null default 'takeaway' check (order_type in ('takeaway', 'dine_in', 'delivery')),
  table_label text,
  status public.order_status not null default 'pending',
  subtotal numeric(10, 2) not null default 0,
  tax_amount numeric(10, 2) not null default 0,
  discount_amount numeric(10, 2) not null default 0,
  total_amount numeric(10, 2) not null default 0,
  payment_method public.payment_method_type not null default 'cash',
  payment_status public.payment_status_type not null default 'unpaid',
  split_details jsonb,
  customer_phone text,
  notes text,
  synced_from_offline boolean not null default false,
  client_order_id text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, client_order_id)
);

-- Required Indexes
create index if not exists orders_tenant_created_idx on public.orders (tenant_id, created_at desc);
create index if not exists orders_tenant_status_idx on public.orders (tenant_id, status);
create index if not exists orders_order_number_idx on public.orders (order_number);

create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.assign_order_numbers()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token integer;
  v_date_str text := to_char(timezone('Asia/Kolkata', now()), 'YYYYMMDD');
begin
  if new.token_number is null or new.token_number <= 0 then
    v_token := public.next_daily_token(new.tenant_id);
    new.token_number := v_token;
  end if;

  if new.order_number is null or char_length(trim(new.order_number)) = 0 then
    new.order_number := 'ORD-' || v_date_str || '-' || lpad(new.token_number::text, 3, '0');
  end if;

  return new;
end;
$$;

create trigger orders_assign_numbers
before insert on public.orders
for each row execute function public.assign_order_numbers();

-- 3.8 Order Items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  item_name_snapshot text not null,
  unit_price numeric(10, 2) not null,
  quantity integer not null check (quantity > 0),
  selected_modifiers_json jsonb not null default '[]'::jsonb,
  line_total numeric(10, 2) not null,
  kitchen_notes text,
  is_bumped boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists order_items_order_idx on public.order_items (order_id);

-- 3.9 Shifts (Cashier Reconciliation & Z-Report)
create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  opened_by uuid references public.profiles (id) on delete set null,
  closed_by uuid references public.profiles (id) on delete set null,
  opening_cash numeric(10, 2) not null default 0,
  expected_cash numeric(10, 2) not null default 0,
  actual_cash numeric(10, 2),
  total_sales numeric(10, 2) not null default 0,
  upi_sales numeric(10, 2) not null default 0,
  card_sales numeric(10, 2) not null default 0,
  cash_sales numeric(10, 2) not null default 0,
  handover_note text,
  opened_at timestamptz not null default timezone('utc', now()),
  closed_at timestamptz,
  status public.shift_status_type not null default 'open'
);

create index if not exists shifts_tenant_status_idx on public.shifts (tenant_id, status, opened_at desc);

-- ============================================================================
-- 4. RLS HELPER FUNCTIONS
-- ============================================================================
create or replace function public.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id from public.profiles where id = auth.uid() and is_active = true limit 1;
$$;

create or replace function public.current_staff_role()
returns public.staff_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true limit 1;
$$;

create or replace function public.is_tenant_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_staff_role() in ('owner', 'admin'), false);
$$;

-- ============================================================================
-- 5. ENABLE ROW LEVEL SECURITY & POLICIES
-- ============================================================================
alter table public.tenants enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.modifier_groups enable row level security;
alter table public.modifier_options enable row level security;
alter table public.menu_item_modifier_groups enable row level security;
alter table public.daily_token_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.shifts enable row level security;

-- Tenants: Public read for QR menu slug lookup; owners/admins can update their own tenant
create policy "tenants_public_read"
on public.tenants for select
using (true);

create policy "tenants_admin_update"
on public.tenants for update
using (id = public.current_tenant_id() and public.is_tenant_admin())
with check (id = public.current_tenant_id() and public.is_tenant_admin());

-- Profiles: Staff can read profiles in their own tenant (needed for PIN switcher)
create policy "profiles_tenant_select"
on public.profiles for select
using (tenant_id = public.current_tenant_id());

create policy "profiles_admin_manage"
on public.profiles for all
using (tenant_id = public.current_tenant_id() and public.is_tenant_admin())
with check (tenant_id = public.current_tenant_id() and public.is_tenant_admin());

-- Categories: Public read for active QR menu; tenant staff/admin write
create policy "categories_public_read"
on public.categories for select
using (is_active = true or tenant_id = public.current_tenant_id());

create policy "categories_admin_write"
on public.categories for all
using (tenant_id = public.current_tenant_id() and public.is_tenant_admin())
with check (tenant_id = public.current_tenant_id() and public.is_tenant_admin());

-- Menu Items: Public read for QR menu; tenant staff can toggle availability, admin full write
create policy "menu_items_public_read"
on public.menu_items for select
using (true);

create policy "menu_items_staff_update"
on public.menu_items for update
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "menu_items_admin_insert_delete"
on public.menu_items for insert
with check (tenant_id = public.current_tenant_id() and public.is_tenant_admin());

create policy "menu_items_admin_delete"
on public.menu_items for delete
using (tenant_id = public.current_tenant_id() and public.is_tenant_admin());

-- Modifiers: Public read; tenant admin write
create policy "modifier_groups_public_read"
on public.modifier_groups for select using (true);

create policy "modifier_groups_admin_write"
on public.modifier_groups for all
using (tenant_id = public.current_tenant_id() and public.is_tenant_admin())
with check (tenant_id = public.current_tenant_id() and public.is_tenant_admin());

create policy "modifier_options_public_read"
on public.modifier_options for select using (true);

create policy "modifier_options_admin_write"
on public.modifier_options for all
using (tenant_id = public.current_tenant_id() and public.is_tenant_admin())
with check (tenant_id = public.current_tenant_id() and public.is_tenant_admin());

create policy "menu_item_mod_groups_public_read"
on public.menu_item_modifier_groups for select using (true);

create policy "menu_item_mod_groups_admin_write"
on public.menu_item_modifier_groups for all
using (
  exists (
    select 1 from public.menu_items mi
    where mi.id = menu_item_id and mi.tenant_id = public.current_tenant_id()
  ) and public.is_tenant_admin()
);

-- Orders: Staff in tenant can read/insert/update; public can read QR orders for live token tracking
create policy "orders_tenant_select"
on public.orders for select
using (
  tenant_id = public.current_tenant_id()
  or (source = 'qr' and created_at > timezone('utc', now()) - interval '24 hours')
);

create policy "orders_tenant_insert"
on public.orders for insert
with check (
  tenant_id = public.current_tenant_id()
  or (
    source = 'qr'
    and exists (select 1 from public.tenants t where t.id = tenant_id and t.qr_ordering_enabled = true)
  )
);

create policy "orders_tenant_update"
on public.orders for update
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

-- Order Items: Linked to order visibility
create policy "order_items_select"
on public.order_items for select
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.tenant_id = public.current_tenant_id() or (o.source = 'qr' and o.created_at > timezone('utc', now()) - interval '24 hours'))
  )
);

create policy "order_items_insert"
on public.order_items for insert
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.tenant_id = public.current_tenant_id() or o.source = 'qr')
  )
);

create policy "order_items_update"
on public.order_items for update
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.tenant_id = public.current_tenant_id()
  )
);

-- Shifts: Tenant staff read/manage
create policy "shifts_tenant_all"
on public.shifts for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

-- ============================================================================
-- 6. REALTIME PUBLICATION
-- ============================================================================
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
alter publication supabase_realtime add table public.menu_items;
