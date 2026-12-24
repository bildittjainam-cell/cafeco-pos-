-- Cafyco Phase 4: Raw Material Inventory & Multi-Truck Locations
-- Version: 004_phase4_inventory_locations

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null,
  category text not null default 'Ingredients',
  unit text not null default 'kg',
  current_stock numeric(10, 2) not null default 0,
  reorder_level numeric(10, 2) not null default 5,
  cost_per_unit numeric(10, 2) not null default 0,
  supplier_name text,
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists inventory_items_tenant_idx on public.inventory_items (tenant_id);

create trigger inventory_items_set_updated_at
before update on public.inventory_items
for each row execute function public.set_updated_at();

alter table public.inventory_items enable row level security;

create policy "inventory_items_tenant_all"
on public.inventory_items for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());
