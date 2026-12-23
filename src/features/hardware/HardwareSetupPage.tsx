import { useState } from 'react';
import { CheckCircle2, HardDrive, Printer, RefreshCw, Wifi } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DEMO_PRINTERS } from '@/lib/phase2DemoData';
import type { PrinterDevice } from '@/types/phase2';

export function HardwareSetupPage() {
  const { tenant } = useAuthStore();
  const [devices, setDevices] = useState<PrinterDevice[]>(DEMO_PRINTERS);
  const [scanning, setScanning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleScan = () => {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      notify('4 network & Bluetooth peripherals verified on 192.168.1.x');
    }, 900);
  };

  const toggleAutoCut = (id: string) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, autoCut: !d.autoCut } : d))
    );
  };

  const cycleCopies = (id: string) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, copies: d.copies >= 3 ? 1 : d.copies + 1 } : d))
    );
  };

  const statusBadge: Record<PrinterDevice['status'], string> = {
    online: 'bg-emerald-500/15 text-emerald-400',
    paired: 'bg-emerald-500/15 text-emerald-400',
    paper_low: 'bg-amber-500/15 text-amber-400',
    offline: 'bg-rose-500/15 text-rose-400',
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 space-y-5">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Printer className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Printers &amp; Hardware Setup</h2>
            <p className="text-xs text-ink-muted">{tenant.name} • Terminal 01 Peripherals</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleScan}
          className="touch-target flex items-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover"
        >
          <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
          {scanning ? 'Scanning LAN...' : 'Scan Network Devices'}
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {devices.map((dev) => (
          <div
            key={dev.id}
            className={`glass-panel rounded-2xl p-5 space-y-4 ${
              dev.status === 'paper_low' ? 'border-amber-500/50' : ''
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-elevated text-ink">
                  {dev.role === 'drawer' ? (
                    <HardDrive className="h-5 w-5" />
                  ) : (
                    <Printer className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">{dev.name}</h3>
                  <p className="text-xs text-ink-muted">{dev.model}</p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${statusBadge[dev.status]}`}
              >
                {dev.status.replace('_', ' ')}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/70 px-3.5 py-2.5 text-xs">
              <span className="text-ink-muted flex items-center gap-1.5">
                <Wifi className="h-3.5 w-3.5" />
                {dev.role === 'drawer' ? 'Connection' : 'LAN IP Address'}
              </span>
              <span className="font-mono font-bold text-ink">{dev.connectionAddress}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  notify(
                    dev.role === 'drawer'
                      ? 'Sent RJ11 pulse to open Cash Drawer'
                      : `Sent test slip to ${dev.name} (${dev.connectionAddress})`
                  )
                }
                className="touch-target rounded-xl border border-white/15 bg-elevated text-xs font-bold text-ink hover:border-accent"
              >
                {dev.role === 'drawer'
                  ? 'Kick Cash Drawer'
                  : dev.role === 'receipt'
                  ? 'Test Print'
                  : 'Test KOT'}
              </button>

              {dev.role === 'receipt' ? (
                <button
                  type="button"
                  onClick={() => toggleAutoCut(dev.id)}
                  className="touch-target rounded-xl border border-white/10 bg-elevated/70 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  Auto-Cut: {dev.autoCut ? 'On' : 'Off'}
                </button>
              ) : dev.role === 'drawer' ? (
                <button
                  type="button"
                  onClick={() => notify('Pine Labs Tap-to-Pay terminal ping OK (18ms)')}
                  className="touch-target rounded-xl border border-white/10 bg-elevated/70 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  Ping Terminal
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => cycleCopies(dev.id)}
                  className="touch-target rounded-xl border border-white/10 bg-elevated/70 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  Copies: {dev.copies}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
