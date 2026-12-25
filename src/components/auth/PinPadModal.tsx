import { useState } from 'react';
import { Delete, Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import { useAuth, type AppRole } from '@/context/AuthContext';

export interface PinStaffOption {
  id: string;
  full_name: string;
  role: AppRole;
  is_active: boolean;
}

interface PinPadModalProps {
  isOpen: boolean;
  staffList: PinStaffOption[];
  initialStaffId?: string;
  onClose?: () => void;
  onVerified?: () => void;
}

export function PinPadModal({
  isOpen,
  staffList,
  initialStaffId,
  onClose,
  onVerified,
}: PinPadModalProps) {
  const { switchOperatorWithPin, activeOperator } = useAuth();
  const activeStaff = staffList.filter((s) => s.is_active);
  const [selectedId, setSelectedId] = useState<string>(
    initialStaffId ?? activeOperator?.id ?? activeStaff[0]?.id ?? ''
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const selectedStaff = activeStaff.find((s) => s.id === selectedId) ?? activeStaff[0];

  const handleDigit = (digit: string) => {
    if (pin.length >= 6 || isSubmitting) return;
    setError('');
    setPin((prev) => prev + digit);
  };

  const handleBackspace = () => {
    if (isSubmitting) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (isSubmitting) return;
    setError('');
    setPin('');
  };

  const handleSubmit = async () => {
    if (!selectedStaff || pin.length < 4 || isSubmitting) return;
    setIsSubmitting(true);
    setError('');

    const result = await switchOperatorWithPin(selectedStaff.id, pin);
    setIsSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Invalid PIN. Please try again.');
      setPin('');
      return;
    }

    setPin('');
    onVerified?.();
    onClose?.();
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF9F6]/95 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E1E6] bg-[#FFFFFF] p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4E1E6] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D96B27] text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C1B1E]">Switch POS Operator</h2>
              <p className="text-xs text-[#5F5E61]">Enter 4–6 digit staff PIN</p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PIN modal"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E1E6] bg-[#FAF9F6] text-[#5F5E61] hover:border-[#D96B27] hover:text-[#1C1B1E]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Staff Selector */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#5F5E61]">
            Staff Member
          </label>
          <div className="grid max-h-36 grid-cols-2 gap-2 overflow-y-auto pr-1">
            {activeStaff.map((staff) => {
              const selected = staff.id === selectedStaff?.id;
              return (
                <button
                  key={staff.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(staff.id);
                    setPin('');
                    setError('');
                  }}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                    selected
                      ? 'border-[#D96B27] bg-[#FFEDE6] text-[#1C1B1E]'
                      : 'border-[#E4E1E6] bg-[#FAF9F6] text-[#1C1B1E] hover:border-[#D96B27]/60'
                  }`}
                >
                  <UserCheck
                    className={`h-4 w-4 shrink-0 ${
                      selected ? 'text-[#D96B27]' : 'text-[#5F5E61]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{staff.full_name}</div>
                    <div className="text-[11px] capitalize text-[#5F5E61]">{staff.role}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* PIN Indicator Dots (4 to 6 digits) */}
        <div className="mt-5 flex justify-center gap-2.5">
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const filled = idx < pin.length;
            const optional = idx >= 4 && !filled;
            return (
              <div
                key={idx}
                className={`flex h-11 w-10 items-center justify-center rounded-xl border text-lg font-bold transition ${
                  error
                    ? 'border-[#C62828] bg-[#C62828]/5 text-[#C62828]'
                    : filled
                    ? 'border-[#D96B27] bg-[#FFEDE6] text-[#D96B27]'
                    : optional
                    ? 'border-dashed border-[#E4E1E6] bg-[#FAF9F6]'
                    : 'border-[#E4E1E6] bg-[#FAF9F6]'
                }`}
              >
                {filled ? '•' : ''}
              </div>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-3 py-2 text-center text-xs font-semibold text-[#C62828]"
          >
            {error}
          </div>
        )}

        {/* Touch Keypad */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {digits.map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-14 rounded-xl border border-[#E4E1E6] bg-[#FAF9F6] text-lg font-bold text-[#1C1B1E] transition active:scale-95 active:border-[#D96B27] active:bg-[#FFEDE6]"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="h-14 rounded-xl border border-[#E4E1E6] bg-[#FAF9F6] text-xs font-semibold uppercase tracking-wide text-[#5F5E61] transition active:scale-95"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 rounded-xl border border-[#E4E1E6] bg-[#FAF9F6] text-lg font-bold text-[#1C1B1E] transition active:scale-95 active:border-[#D96B27] active:bg-[#FFEDE6]"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="flex h-14 items-center justify-center rounded-xl border border-[#E4E1E6] bg-[#FAF9F6] text-[#5F5E61] transition active:scale-95"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={pin.length < 4 || !selectedStaff || isSubmitting}
          onClick={() => void handleSubmit()}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D96B27] text-sm font-bold text-white transition hover:bg-[#c55e1f] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          {isSubmitting ? 'Verifying...' : 'Unlock Terminal'}
        </button>
      </div>
    </div>
  );
}
