-- CafeCo Phase 2 Extensions: Dining Tables, Delivery Aggregators, Hardware Printers, and Order Refunds
-- Version: 002_phase2_extensions

-- 1. Extend orders for refunds
alter table public.orders
  add column if not exists refunded_amount numeric(10, 2) not null default 0,
  add column if not exists refund_reason text;

-- 2. Dining Tables / Patio Spots
create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  code text not null,
  zone text not null default 'Outdoor Patio & Window',
  seats integer not null default 2,
  status text not null default 'available' check (status in ('available', 'occupied', 'bill_requested', 'cleaning')),
  active_order_id uuid references public.orders (id) on delete set null,
  occupied_since timestamptz,
  sort_order integer not null default 0,
  unique (tenant_id, code)
);

create index if not exists dining_tables_tenant_idx on public.dining_tables (tenant_id, sort_order);

-- 3. Delivery Aggregator Queue (Swiggy / Zomato)
create table if not exists public.aggregator_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  provider text not null check (provider in ('swiggy', 'zomato')),
  external_order_code text not null,
  status text not null default 'incoming' check (status in ('incoming', 'preparing', 'ready', 'handed_over', 'rejected')),
  prep_minutes integer not null default 15,
  total_amount numeric(10, 2) not null,
  items_json jsonb not null default '[]'::jsonb,
  rider_name text,
  rider_pin text,
  eta_minutes integer,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists aggregator_orders_tenant_idx on public.aggregator_orders (tenant_id, status, created_at desc);

-- 4. Printers & Peripherals
create table if not exists public.printer_devices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null,
  model text not null,
  role text not null check (role in ('receipt', 'kot_bar', 'kot_kitchen', 'drawer')),
  connection_address text not null,
  status text not null default 'online' check (status in ('online', 'paper_low', 'offline', 'paired')),
  copies integer not null default 1,
  auto_cut boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

-- RLS Policies
alter table public.dining_tables enable row level security;
alter table public.aggregator_orders enable row level security;
alter table public.printer_devices enable row level security;

create policy "dining_tables_tenant_all"
on public.dining_tables for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "aggregator_orders_tenant_all"
on public.aggregator_orders for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "printer_devices_tenant_all"
on public.printer_devices for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

alter publication supabase_realtime add table public.dining_tables;
alter publication supabase_realtime add table public.aggregator_orders;
