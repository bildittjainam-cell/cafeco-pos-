import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChefHat,
  Coffee,
  Monitor,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  WifiOff,
} from 'lucide-react';
import { FoodTruckHero3D } from './FoodTruckHero3D';

const PRICING_TIERS = [
  {
    id: 'starter',
    name: 'Starter',
    price: '₹999',
    cadence: '/month',
    tagline: 'Single food truck or coffee van.',
    features: [
      '1 Truck Location',
      'Offline-First POS Terminal',
      '80mm & 58mm Thermal Receipt',
      'Dynamic UPI QR Checkout',
      'Shift Cash & Z-Reports',
    ],
    highlighted: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '₹2,499',
    cadence: '/month',
    tagline: 'High-volume trucks with live kitchen sync.',
    features: [
      'Up to 3 Trucks',
      'Real-Time KDS + Audio Chime',
      'Customer QR Self-Ordering',
      'Live Token TV Board (/board)',
      'Owner Analytics & Sold-Out Sync',
    ],
    highlighted: true,
  },
  {
    id: 'fleet',
    name: 'Fleet',
    price: '₹5,999',
    cadence: '/month',
    tagline: 'Multi-city fleets & central kitchens.',
    features: [
      'Unlimited Trucks & Zones',
      'Consolidated Fleet Reporting',
      'Custom QR Menu Domain',
      'Role-Based PINs & Audit Log',
      'Priority WhatsApp & Hardware SLA',
    ],
    highlighted: false,
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Editorial Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-white">
              <Coffee className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-ink">Cafyco</span>
              <span className="ml-2 hidden rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted sm:inline">
                POS · KDS · QR
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-ink-muted md:flex">
            <a href="#modules" className="hover:text-ink transition">
              Modules
            </a>
            <a href="#pricing" className="hover:text-ink transition">
              Pricing
            </a>
            <Link to="/menu/streetbrew-blr" className="hover:text-ink transition">
              Live QR Menu
            </Link>
            <Link to="/pos" className="hover:text-ink transition">
              Demo POS
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/pos"
              className="rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-ink/30 transition"
            >
              Staff Login
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition"
            >
              Launch Truck
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink-muted">
              <Truck className="h-3.5 w-3.5 text-accent" />
              Built for Food Trucks, Coffee Vans & Street-Food Fleets
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-5xl sm:leading-[1.1]">
              Zero-lag counter billing.{' '}
              <span className="text-accent">Live kitchen tokens.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-muted">
              Cafyco unifies an offline-resilient POS terminal, real-time Kitchen Display System, and
              mobile QR self-ordering in one multi-tenant platform—engineered for tight counters
              and peak street rushes.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/signup"
                className="touch-target inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-hover active:scale-[0.98] transition"
              >
                Create Your Truck Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/pos"
                className="touch-target inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-ink hover:border-accent/50 transition"
              >
                Open Interactive POS Demo
              </Link>
            </div>

            {/* Key Operational Metrics */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-xl border border-border bg-elevated p-3">
                <p className="font-mono text-lg font-bold text-ink">100%</p>
                <p className="text-[11px] text-ink-muted">Offline Queue Sync</p>
              </div>
              <div className="rounded-xl border border-border bg-accent-soft p-3">
                <p className="font-mono text-lg font-bold text-accent">#01–#99</p>
                <p className="text-[11px] text-ink-muted">Atomic Daily Tokens</p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="font-mono text-lg font-bold text-success">&lt;50ms</p>
                <p className="text-[11px] text-ink-muted">Tap-to-Cart Speed</p>
              </div>
            </div>

            {/* Live Status & Dietary Palette Strip (uses all 8 editorial tokens) */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-2.5 text-[11px] font-mono font-semibold">
              <span className="rounded-md bg-elevated px-2.5 py-1 text-ink-muted">
                LIVE STATUS:
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-success/10 px-2.5 py-1 text-success">
                <span className="h-2 w-2 rounded-full bg-success" />
                #42 READY · VEG
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-accent-soft px-2.5 py-1 text-accent">
                <span className="h-2 w-2 rounded-full bg-accent" />
                #43 PREPARING · 6M
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-danger/10 px-2.5 py-1 text-danger">
                <span className="h-2 w-2 rounded-full bg-danger" />
                SOLD OUT · &gt;10M ALERT
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <FoodTruckHero3D />
          </motion.div>
        </div>
      </section>

      {/* Interactive Demo Modules Strip */}
      <section id="modules" className="border-y border-border bg-surface py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                Interactive Sandbox
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink">
                Explore every terminal in live demo mode
              </h2>
            </div>
            <p className="text-xs font-mono text-ink-muted">
              Demo PINs: Owner 1111 · Cashier 2222 · Kitchen 3333
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                to: '/pos',
                icon: ShoppingBag,
                title: 'POS Terminal',
                desc: 'Flat, ultra-fast split-pane billing, dynamic UPI QR, 80mm receipt, and IndexedDB offline queue.',
                badge: '2D Ultra-Fast',
              },
              {
                to: '/kds',
                icon: ChefHat,
                title: 'Kitchen Display (KDS)',
                desc: 'Color-coded wait timers (<5m green, >10m red), modifier chips, audio chime, and 1-tap bump.',
                badge: 'Realtime',
              },
              {
                to: '/menu/streetbrew-blr',
                icon: QrCode,
                title: 'Customer QR Menu',
                desc: 'Mobile-first ordering with Veg/Non-Veg filters, cart drawer, and 3D flipping Token Tracker.',
                badge: '3D Token Card',
              },
              {
                to: '/board/streetbrew-blr',
                icon: Monitor,
                title: 'Live Token TV Board',
                desc: 'Countertop display showing Preparing vs. Ready to Collect order tokens in real time.',
                badge: 'Counter Display',
              },
            ].map((mod) => (
              <Link
                key={mod.to}
                to={mod.to}
                className="group flex flex-col justify-between rounded-xl border border-border bg-canvas p-5 hover:border-accent transition"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                      <mod.icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-md bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent">
                      {mod.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-ink group-hover:text-accent transition">
                    {mod.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{mod.desc}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent">
                  Launch module <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface p-5">
            <WifiOff className="h-5 w-5 text-accent" />
            <h3 className="mt-3 text-sm font-bold text-ink">Offline-First Resilience</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              Park-side dead zones won&apos;t stop billing. Orders queue in IndexedDB with local
              tokens and auto-reconcile when connectivity returns.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            <ShieldCheck className="h-5 w-5 text-success" />
            <h3 className="mt-3 text-sm font-bold text-ink">Strict Multi-Tenant RLS</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              Every table enforces <span className="font-mono">tenant_id</span> isolation via
              PostgreSQL Row Level Security and atomic server-side price &amp; GST validation.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            <Sparkles className="h-5 w-5 text-accent" />
            <h3 className="mt-3 text-sm font-bold text-ink">Tactile Editorial Precision</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              High-contrast outdoor readability on warm alabaster surfaces, 48px+ touch targets,
              and zero visual clutter during rush hours.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing Tiers */}
      <section id="pricing" className="border-t border-border bg-surface py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-10 max-w-xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
              SaaS Plans
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink">
              Simple per-truck pricing that scales with your fleet
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 ${
                  tier.highlighted
                    ? 'border-accent bg-canvas'
                    : 'border-border bg-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-ink">{tier.name}</h3>
                    {tier.highlighted && (
                      <span className="rounded-md bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-accent">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">{tier.tagline}</p>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-extrabold text-ink">{tier.price}</span>
                    <span className="text-xs text-ink-muted">{tier.cadence}</span>
                  </div>

                  <ul className="mt-5 space-y-2.5 border-t border-border pt-5">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2 text-xs text-ink">
                        <Check className="h-4 w-4 shrink-0 text-success" />
                        {feat}
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={`/signup?plan=${tier.id}`}
                  className={`mt-6 touch-target flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                    tier.highlighted
                      ? 'bg-accent text-white hover:bg-accent-hover'
                      : 'border border-border bg-elevated text-ink hover:border-accent/50'
                  }`}
                >
                  Start with {tier.name}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-canvas py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-ink-muted sm:flex-row sm:px-6">
          <span className="font-mono">Cafyco Multi-Tenant POS · Built for Street-Food Fleets</span>
          <div className="flex items-center gap-4">
            <Link to="/signup" className="hover:text-ink">
              Onboarding
            </Link>
            <Link to="/pos" className="hover:text-ink">
              POS Terminal
            </Link>
            <Link to="/admin" className="hover:text-ink">
              Owner Console
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
