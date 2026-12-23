-- CafeCo Phase 7: Promo Codes Engine & Staff Audit Logs
-- Version: 006_phase7_promos

create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  code text not null check (char_length(trim(code)) between 2 and 24),
  discount_type text not null check (discount_type in ('percent', 'flat')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  min_order_amount numeric(10, 2) not null default 0,
  is_active boolean not null default true,
  usage_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, code)
);

create index if not exists promo_codes_tenant_idx on public.promo_codes (tenant_id, is_active);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists audit_logs_tenant_idx on public.audit_logs (tenant_id, created_at desc);

alter table public.promo_codes enable row level security;
alter table public.audit_logs enable row level security;

create policy "promo_codes_public_read"
on public.promo_codes for select
using (is_active = true or tenant_id = public.current_tenant_id());

create policy "promo_codes_admin_write"
on public.promo_codes for all
using (tenant_id = public.current_tenant_id() and public.is_tenant_admin())
with check (tenant_id = public.current_tenant_id() and public.is_tenant_admin());

create policy "audit_logs_tenant_insert"
on public.audit_logs for insert
with check (tenant_id = public.current_tenant_id());

create policy "audit_logs_admin_select"
on public.audit_logs for select
using (tenant_id = public.current_tenant_id() and public.is_tenant_admin());
