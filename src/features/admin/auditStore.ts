import { create } from 'zustand';

export interface AuditEntry {
  id: string;
  actorName: string;
  action: string;
  detail: string;
  createdAt: string;
}

interface AuditState {
  entries: AuditEntry[];
  logAction: (actorName: string, action: string, detail: string) => void;
}

const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

export const useAuditStore = create<AuditState>((set) => ({
  entries: [
    {
      id: 'aud-1',
      actorName: 'Rohan Sharma',
      action: 'PIN_SWITCH',
      detail: 'Unlocked Terminal 01 (Owner)',
      createdAt: minsAgo(45),
    },
    {
      id: 'aud-2',
      actorName: 'Aarav Mehta',
      action: 'SHIFT_OPEN',
      detail: 'Opened drawer with ₹2,000 float',
      createdAt: minsAgo(180),
    },
    {
      id: 'aud-3',
      actorName: 'Priya Kapoor',
      action: 'KDS_BUMP',
      detail: 'Marked Token #10 Ready at Window',
      createdAt: minsAgo(28),
    },
  ],

  logAction: (actorName, action, detail) =>
    set((state) => ({
      entries: [
        {
          id: `aud-${Date.now()}`,
          actorName,
          action,
          detail,
          createdAt: new Date().toISOString(),
        },
        ...state.entries.slice(0, 49),
      ],
    })),
}));
