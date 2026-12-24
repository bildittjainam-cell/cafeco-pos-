-- Cafyco Phase 6: Petty Cash & Food Truck Expense Ledger
-- Version: 005_phase6_expenses

create table if not exists public.truck_expenses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  category text not null check (category in ('Generator Fuel', 'Ice & Gas', 'Dairy & Produce', 'Packaging', 'Staff Meals', 'Other')),
  description text not null,
  amount numeric(10, 2) not null check (amount > 0),
  paid_from text not null default 'cash_drawer' check (paid_from in ('cash_drawer', 'upi', 'bank')),
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists truck_expenses_tenant_idx on public.truck_expenses (tenant_id, created_at desc);

alter table public.truck_expenses enable row level security;

create policy "truck_expenses_tenant_all"
on public.truck_expenses for all
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());
