import { useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, MessageCircle, Printer, QrCode, Split, Usb, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { OrderWithItems, PaymentMethod, Tenant } from '@/types/pos';
import { printViaWebSerial, triggerThermalPrint } from '@/lib/printer';

interface CheckoutModalProps {
  tenant: Tenant;
  totalAmount: number;
  initialMethod: PaymentMethod;
  completedOrder: OrderWithItems | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirmPayment: (
    method: PaymentMethod,
    splitDetails: { cash?: number; upi?: number; card?: number } | null,
    customerPhone: string
  ) => Promise<void>;
}

export function CheckoutModal({
  tenant,
  totalAmount,
  initialMethod,
  completedOrder,
  isSubmitting,
  onClose,
  onConfirmPayment,
}: CheckoutModalProps) {
  const [method, setMethod] = useState<PaymentMethod>(initialMethod);
  const [cashTendered, setCashTendered] = useState<number>(Math.ceil(totalAmount));
  const [splitCash, setSplitCash] = useState<number>(Math.floor(totalAmount / 2));
  const [splitUpi, setSplitUpi] = useState<number>(Number((totalAmount - Math.floor(totalAmount / 2)).toFixed(2)));
  const [customerPhone, setCustomerPhone] = useState('');

  const upiUri = tenant.upi_vpa
    ? `upi://pay?pa=${encodeURIComponent(tenant.upi_vpa)}&pn=${encodeURIComponent(
        tenant.name
      )}&am=${totalAmount.toFixed(2)}&cu=${tenant.currency}`
    : '';

  const cashChange = Math.max(0, cashTendered - totalAmount);

  if (completedOrder) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="glass-panel w-full max-w-md rounded-3xl p-6 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
            Payment Settled • Sent to Kitchen
          </p>
          <h3 className="mt-1 text-4xl font-black tracking-tight text-ink">
            Token #{String(completedOrder.token_number).padStart(2, '0')}
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            {completedOrder.order_number} • {tenant.currency_symbol}
            {Number(completedOrder.total_amount).toFixed(2)} via {completedOrder.payment_method.toUpperCase()}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={triggerThermalPrint}
              className="touch-target flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-elevated px-4 py-3 text-xs font-semibold text-ink hover:border-accent"
            >
              <Printer className="h-4 w-4" />
              Print 80mm Receipt
            </button>
            <button
              type="button"
              onClick={() => void printViaWebSerial(completedOrder, tenant)}
              className="touch-target flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-elevated px-4 py-3 text-xs font-semibold text-ink hover:border-accent"
            >
              <Usb className="h-4 w-4" />
              ESC/POS USB
            </button>
          </div>

          <a
            href={`https://wa.me/${(completedOrder.customer_phone ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(
              `${tenant.name}\nToken #${String(completedOrder.token_number).padStart(2, '0')} (${completedOrder.order_number})\nTotal Paid: ${tenant.currency_symbol}${Number(completedOrder.total_amount).toFixed(2)} via ${completedOrder.payment_method.toUpperCase()}\nThank you for rolling by!`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 py-3 text-xs font-bold text-emerald-400 hover:bg-emerald-500/25 transition"
          >
            <MessageCircle className="h-4 w-4" />
            Send WhatsApp Receipt
          </a>

          <button
            type="button"
            onClick={onClose}
            className="touch-target mt-4 w-full rounded-xl bg-accent py-3.5 text-sm font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover"
          >
            New Order
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-lg rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div>
            <h3 className="text-lg font-bold text-ink">Settle Bill</h3>
            <p className="text-xs text-ink-muted">
              Total Payable:{' '}
              <span className="font-bold text-ink">
                {tenant.currency_symbol}
                {totalAmount.toFixed(2)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target flex items-center justify-center rounded-xl bg-elevated text-ink-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Method Tabs */}
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { id: 'upi', label: 'UPI QR', icon: QrCode },
                { id: 'cash', label: 'Cash', icon: Banknote },
                { id: 'card', label: 'Card', icon: CreditCard },
                { id: 'split', label: 'Split', icon: Split },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMethod(id)}
                className={`touch-target flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  method === id
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-white/10 bg-elevated/60 text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          {/* UPI Dynamic QR */}
          {method === 'upi' && (
            <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-elevated/50 p-5 text-center">
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-400">
                Instant UPI Checkout • Amount Locked
              </span>
              <h4 className="mt-2 text-2xl font-black text-ink">
                Scan to Pay {tenant.currency_symbol}
                {totalAmount.toFixed(0)}
              </h4>
              <div className="my-4 rounded-2xl bg-white p-3.5 shadow-xl">
                {upiUri ? (
                  <QRCodeSVG value={upiUri} size={172} level="M" />
                ) : (
                  <div className="h-40 w-40 flex items-center justify-center text-xs text-black">
                    Configure UPI VPA
                  </div>
                )}
              </div>
              <p className="text-xs font-mono text-ink-muted">
                UPI ID: {tenant.upi_vpa ?? 'Not configured'}
              </p>
            </div>
          )}

          {/* Cash Change Calculator */}
          {method === 'cash' && (
            <div className="rounded-2xl border border-white/10 bg-elevated/50 p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-2">
                  Cash Tendered ({tenant.currency_symbol})
                </label>
                <input
                  type="number"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/15 bg-surface px-4 py-3 text-xl font-bold text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Exact', val: Math.ceil(totalAmount) },
                  { label: `${tenant.currency_symbol}200`, val: 200 },
                  { label: `${tenant.currency_symbol}500`, val: 500 },
                  { label: `${tenant.currency_symbol}1000`, val: 1000 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setCashTendered(preset.val)}
                    className="touch-target rounded-xl border border-white/10 bg-surface text-xs font-semibold text-ink hover:border-accent"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-4 py-3">
                <span className="text-xs font-semibold text-emerald-300">Return Change</span>
                <span className="text-xl font-black text-emerald-400">
                  {tenant.currency_symbol}
                  {cashChange.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {/* Card */}
          {method === 'card' && (
            <div className="rounded-2xl border border-white/10 bg-elevated/50 p-5 text-center">
              <CreditCard className="mx-auto h-10 w-10 text-accent mb-2" />
              <p className="text-sm font-semibold text-ink">
                Tap or Insert Card on Terminal ({tenant.currency_symbol}
                {totalAmount.toFixed(2)})
              </p>
              <p className="text-xs text-ink-muted mt-1">
                Confirm below once EDC terminal shows Approved.
              </p>
            </div>
          )}

          {/* Split Payment */}
          {method === 'split' && (
            <div className="rounded-2xl border border-white/10 bg-elevated/50 p-4 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Cash ({tenant.currency_symbol})</label>
                <input
                  type="number"
                  value={splitCash}
                  onChange={(e) => {
                    const c = Math.max(0, Number(e.target.value));
                    setSplitCash(c);
                    setSplitUpi(Math.max(0, Number((totalAmount - c).toFixed(2))));
                  }}
                  className="w-full rounded-xl border border-white/15 bg-surface px-3 py-2.5 text-sm font-bold text-ink"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">UPI ({tenant.currency_symbol})</label>
                <input
                  type="number"
                  value={splitUpi}
                  onChange={(e) => setSplitUpi(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-white/15 bg-surface px-3 py-2.5 text-sm font-bold text-ink"
                />
              </div>
            </div>
          )}

          {/* Optional WhatsApp Phone */}
          <div>
            <label className="block text-xs text-ink-muted mb-1.5">
              WhatsApp / SMS Number (Optional for digital receipt)
            </label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+91 98XXX XXXXX"
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-white/10 p-5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() =>
              void onConfirmPayment(
                method,
                method === 'split' ? { cash: splitCash, upi: splitUpi } : null,
                customerPhone
              )
            }
            className="touch-target w-full rounded-xl bg-accent py-3.5 text-sm font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover disabled:opacity-50 transition"
          >
            {isSubmitting
              ? 'Processing Order...'
              : `Confirm & Print Token • ${tenant.currency_symbol}${totalAmount.toFixed(2)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
