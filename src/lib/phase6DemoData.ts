export type ExpenseCategory =
  | 'Generator Fuel'
  | 'Ice & Gas'
  | 'Dairy & Produce'
  | 'Packaging'
  | 'Staff Meals'
  | 'Other';

export interface TruckExpense {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  paidFrom: 'cash_drawer' | 'upi' | 'bank';
  recordedBy: string;
  createdAt: string;
}

export const DEMO_EXPENSES: TruckExpense[] = [
  {
    id: 'exp-1',
    category: 'Generator Fuel',
    description: '10L Diesel for truck inverter generator',
    amount: 920,
    paidFrom: 'cash_drawer',
    recordedBy: 'Aarav Mehta',
    createdAt: new Date(Date.now() - 140 * 60_000).toISOString(),
  },
  {
    id: 'exp-2',
    category: 'Ice & Gas',
    description: '2x Crushed ice bags for cold coffee bar',
    amount: 240,
    paidFrom: 'cash_drawer',
    recordedBy: 'Priya Kapoor',
    createdAt: new Date(Date.now() - 80 * 60_000).toISOString(),
  },
  {
    id: 'exp-3',
    category: 'Dairy & Produce',
    description: 'Fresh jalapeños, lemons & mint',
    amount: 380,
    paidFrom: 'upi',
    recordedBy: 'Rohan Sharma',
    createdAt: new Date(Date.now() - 35 * 60_000).toISOString(),
  },
];
