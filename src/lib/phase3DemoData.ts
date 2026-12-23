import type { CustomerProfile } from '@/types/phase3';

export const DEMO_CUSTOMERS: CustomerProfile[] = [
  {
    id: 'cust-1',
    phone: '+91 98450 11223',
    fullName: 'Ananya Rao',
    pointsBalance: 240,
    totalVisits: 14,
    totalSpent: 6840,
    lastVisitAt: new Date(Date.now() - 45 * 60_000).toISOString(),
  },
  {
    id: 'cust-2',
    phone: '+91 99001 44556',
    fullName: 'Kabir Verma',
    pointsBalance: 115,
    totalVisits: 7,
    totalSpent: 3420,
    lastVisitAt: new Date(Date.now() - 24 * 3600_000).toISOString(),
  },
  {
    id: 'cust-3',
    phone: '+91 97412 88990',
    fullName: 'Meera Nair',
    pointsBalance: 410,
    totalVisits: 22,
    totalSpent: 11250,
    lastVisitAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
  },
];
