import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, RotateCw, Sparkles } from 'lucide-react';
import type { OrderWithItems, Tenant } from '@/types/pos';

interface OrderTokenFlipCardProps {
  order: OrderWithItems;
  tenant: Tenant;
  onOrderMore: () => void;
}

export function OrderTokenFlipCard({ order, tenant, onOrderMore }: OrderTokenFlipCardProps) {
  const [flipped, setFlipped] = useState(false);
  const steps = ['pending', 'preparing', 'ready', 'completed'] as const;
  const currentIdx = Math.max(0, steps.indexOf(order.status as (typeof steps)[number]));

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="mb-3 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 font-mono text-[11px] font-semibold text-accent">
          <Sparkles className="h-3.5 w-3.5" />
          3D LIVE TOKEN CARD
        </span>
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent transition"
        >
          <RotateCw className="h-3.5 w-3.5 text-accent" />
          {flipped ? 'Show Live Token' : 'Flip to Receipt'}
        </button>
      </div>

      {/* 3D Perspective Container */}
      <div style={{ perspective: 1200 }} className="w-full">
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.55, type: 'spring', stiffness: 160, damping: 20 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative w-full"
        >
          {/* FRONT: Live Pickup Status & Token Number */}
          <div
            style={{ backfaceVisibility: 'hidden' }}
            className="rounded-2xl border border-border bg-surface p-6 text-center shadow-sm"
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {tenant.name} · Pickup Token
            </p>
            <h2 className="mt-3 font-mono text-6xl font-extrabold tracking-tight text-accent">
              #{String(order.token_number).padStart(2, '0')}
            </h2>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold capitalize text-accent">
              Status: {order.status}
            </div>
            <p className="mt-1.5 font-mono text-xs text-ink-muted">{order.order_number}</p>

            {/* Progress Steps */}
            <div className="mt-6 grid grid-cols-4 gap-2 text-[11px] font-semibold">
              {steps.map((st, idx) => (
                <div key={st} className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                      idx <= currentIdx
                        ? 'border-success bg-success text-white'
                        : 'border-border bg-elevated text-ink-muted'
                    }`}
                  >
                    {idx <= currentIdx ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                  </div>
                  <span className={idx <= currentIdx ? 'text-ink capitalize' : 'text-ink-muted capitalize'}>
                    {st}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onOrderMore}
              className="touch-target mt-6 w-full rounded-xl border border-border bg-elevated py-3 text-xs font-bold text-ink hover:border-accent transition"
            >
              Order More Items
            </button>
          </div>

          {/* BACK: Itemized Receipt */}
          <div
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
            className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <p className="text-sm font-bold text-ink">{tenant.name}</p>
                  <p className="font-mono text-[11px] text-ink-muted">{order.order_number}</p>
                </div>
                <span className="rounded-lg bg-accent-soft px-2.5 py-1 font-mono text-xs font-bold text-accent">
                  #{String(order.token_number).padStart(2, '0')}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-left max-h-48 overflow-y-auto">
                {order.order_items.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs">
                    <span className="font-medium text-ink">
                      {item.quantity}× {item.item_name_snapshot}
                    </span>
                    <span className="font-mono text-ink-muted">
                      {tenant.currency_symbol}
                      {Number(item.line_total).toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="border-t border-border pt-3 flex justify-between text-sm font-bold text-ink">
                <span>
                  {order.payment_status === 'paid' ? 'Total Paid' : 'Total (Pay at Counter / UPI)'}
                </span>
                <span className="font-mono text-accent">
                  {tenant.currency_symbol}
                  {Number(order.total_amount).toFixed(2)}
                </span>
              </div>
              <button
                type="button"
                onClick={onOrderMore}
                className="touch-target mt-4 w-full rounded-xl bg-accent py-3 text-xs font-bold text-white hover:bg-accent-hover transition"
              >
                Order More Items
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
