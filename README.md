# Cafyco — Food Truck POS, KDS & QR Ordering SaaS

Production-ready, offline-resilient, multi-tenant Point of Sale (POS), Kitchen Display System (KDS), Floor Plan, Delivery Aggregator Queue, Inventory, Expenses, and QR Self-Ordering PWA engineered for food trucks and mobile cafes.

## Tech Stack
- **Frontend:** React 19 (Vite + TypeScript), Tailwind CSS, Lucide React, Zustand, TanStack Query, `vite-plugin-pwa`, `qrcode.react`
- **Backend:** Supabase (PostgreSQL + RLS, Auth, Realtime, Edge Functions) managed via Supabase CLI

## Quick Start (Frontend Demo Mode)
Works immediately out-of-the-box with realistic food truck demo data and IndexedDB offline queueing:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`:
- **Demo Staff PINs:** Owner `1111` • Cashier `2222` • Kitchen `3333`
- **Public QR Menu:** `/menu/cafyco-truck-01`
- **Public Live Token TV Board:** `/board/cafyco-truck-01`

## Supabase CLI Local Setup
```bash
supabase start
supabase db reset
supabase functions serve create-order --no-verify-jwt
supabase gen types typescript --local > src/types/supabase.ts
```

Copy `.env.example` to `.env` and fill in your local or cloud Supabase credentials:
```bash
cp .env.example .env
```

For production deployments, set `ALLOWED_ORIGIN` in your Supabase Edge Function secrets to restrict CORS on `create-order`, and apply all migrations including `007_security_hardening.sql`.

## Scripts
- `npm run dev` — Start Vite dev server
- `npm test` — Run Vitest unit tests
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run build` — Typecheck + production PWA build (`dist/`)
