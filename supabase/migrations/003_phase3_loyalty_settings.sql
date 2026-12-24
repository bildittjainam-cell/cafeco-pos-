-- Cafyco Phase 3: Customer Loyalty (Brew Rewards) & Points Ledger
-- Version: 003_phase3_loyalty_settings

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  phone text not null,
  full_name text,
  points_balance integer not null default 0 check (points_balance >= 0),
  total_visits integer not null default 0,
  total_spent numeric(10, 2) not null default 0,
  last_visit_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, phone)
);

create index if not exists customers_tenant_phone_idx on public.customers (tenant_id, phone);

create table if not exists public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  points_delta integer not null,
  description text not null,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.customers enable row level security;
alter table public.loyalty_transactions enable row level security;

create policy "customers_tenant_all"
on public.customers for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "loyalty_tx_tenant_all"
on public.loyalty_transactions for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());
