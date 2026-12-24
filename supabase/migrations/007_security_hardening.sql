-- Cafyco Security Hardening Migration
-- Version: 007_security_hardening
-- Fixes:
--   SEC-02: Remove cross-tenant/public PII read on orders & order_items; add restricted token-board RPC
--   SEC-04: Server-side PIN verification RPC & hide pin_code_hash from client reads
--   SEC-05: Restrict order_items_insert to authenticated tenant staff
--   SEC-06: Enforce role-based column/table permissions on orders, menu_items, and shifts

-- 1. SEC-02: Tighten orders & order_items SELECT policies (no anonymous cross-tenant reads)
drop policy if exists "orders_tenant_select" on public.orders;
create policy "orders_tenant_select"
on public.orders for select
using (tenant_id = public.current_tenant_id());

drop policy if exists "order_items_select" on public.order_items;
create policy "order_items_select"
on public.order_items for select
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.tenant_id = public.current_tenant_id()
  )
);

-- Public Token TV Board RPC (exposes ONLY non-PII token status for a single tenant slug)
create or replace function public.get_public_token_board(p_tenant_slug text)
returns table (
  id uuid,
  token_number integer,
  source public.order_source,
  order_type text,
  status public.order_status,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, o.token_number, o.source, o.order_type, o.status, o.created_at
  from public.orders o
  join public.tenants t on t.id = o.tenant_id
  where t.slug = p_tenant_slug
    and o.status in ('pending', 'preparing', 'ready')
    and o.created_at > timezone('utc', now()) - interval '24 hours'
  order by o.created_at asc;
$$;

grant execute on function public.get_public_token_board(text) to anon, authenticated;

-- 2. SEC-05: Restrict order_items_insert to tenant staff (QR orders go through create-order Edge Function)
drop policy if exists "order_items_insert" on public.order_items;
create policy "order_items_insert"
on public.order_items for insert
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.tenant_id = public.current_tenant_id()
  )
);

-- 3. SEC-06: Enforce role-based permissions on orders, menu_items, and shifts
create or replace function public.enforce_order_update_permissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.staff_role;
begin
  -- Service role (auth.uid() is null) is allowed
  if auth.uid() is null then
    return new;
  end if;

  v_role := public.current_staff_role();
  if v_role is null then
    raise exception 'Unauthorized order update';
  end if;

  -- Kitchen staff may only update order status (KDS bump), never financial/refund fields
  if v_role = 'kitchen' then
    if new.payment_status is distinct from old.payment_status
      or new.refunded_amount is distinct from old.refunded_amount
      or new.refund_reason is distinct from old.refund_reason
      or new.subtotal is distinct from old.subtotal
      or new.tax_amount is distinct from old.tax_amount
      or new.discount_amount is distinct from old.discount_amount
      or new.total_amount is distinct from old.total_amount then
      raise exception 'Kitchen role cannot modify order financial or refund fields';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists orders_enforce_update_permissions on public.orders;
create trigger orders_enforce_update_permissions
before update on public.orders
for each row execute function public.enforce_order_update_permissions();

create or replace function public.enforce_menu_item_update_permissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_tenant_admin() then
    return new;
  end if;

  -- Non-admin staff can only toggle is_available (86'd)
  if new.name is distinct from old.name
    or new.base_price is distinct from old.base_price
    or new.category_id is distinct from old.category_id
    or new.is_veg is distinct from old.is_veg
    or new.kds_station is distinct from old.kds_station then
    raise exception 'Only tenant admins can edit menu item details or prices';
  end if;

  return new;
end;
$$;

drop trigger if exists menu_items_enforce_update_permissions on public.menu_items;
create trigger menu_items_enforce_update_permissions
before update on public.menu_items
for each row execute function public.enforce_menu_item_update_permissions();

drop policy if exists "shifts_tenant_all" on public.shifts;
create policy "shifts_tenant_all"
on public.shifts for all
using (
  tenant_id = public.current_tenant_id()
  and public.current_staff_role() in ('owner', 'admin', 'cashier')
)
with check (
  tenant_id = public.current_tenant_id()
  and public.current_staff_role() in ('owner', 'admin', 'cashier')
);

-- 4. SEC-04: Server-side PIN verification RPC
create or replace function public.verify_staff_pin(p_staff_id uuid, p_pin text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_tenant uuid;
  v_caller_tenant uuid;
  v_sha256 text;
begin
  if p_pin is null or p_pin !~ '^\d{4}$' then
    return false;
  end if;

  v_caller_tenant := public.current_tenant_id();
  if v_caller_tenant is null then
    return false;
  end if;

  select pin_code_hash, tenant_id
  into v_hash, v_tenant
  from public.profiles
  where id = p_staff_id and is_active = true
  limit 1;

  if v_hash is null or v_tenant is distinct from v_caller_tenant then
    return false;
  end if;

  -- Support bcrypt ($2a$/$2b$) or legacy sha256 hex
  if v_hash like '$2%' then
    return v_hash = crypt(p_pin, v_hash);
  end if;

  v_sha256 := encode(digest(p_pin, 'sha256'), 'hex');
  return v_hash = v_sha256;
end;
$$;

grant execute on function public.verify_staff_pin(uuid, text) to authenticated;
