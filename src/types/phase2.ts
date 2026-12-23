import type { OrderWithItems } from './pos';

export type TableStatus = 'available' | 'occupied' | 'bill_requested' | 'cleaning';

export interface DiningTable {
  id: string;
  code: string;
  zone: string;
  seats: number;
  status: TableStatus;
  occupiedSince: string | null;
  activeOrder: OrderWithItems | null;
}

export type AggregatorProvider = 'swiggy' | 'zomato';
export type AggregatorStatus = 'incoming' | 'preparing' | 'ready' | 'handed_over' | 'rejected';

export interface AggregatorOrder {
  id: string;
  provider: AggregatorProvider;
  externalOrderCode: string;
  status: AggregatorStatus;
  prepMinutes: number;
  totalAmount: number;
  items: { name: string; quantity: number; notes?: string }[];
  riderName: string | null;
  riderPin: string | null;
  etaMinutes: number | null;
  createdAt: string;
}

export interface PrinterDevice {
  id: string;
  name: string;
  model: string;
  role: 'receipt' | 'kot_bar' | 'kot_kitchen' | 'drawer';
  connectionAddress: string;
  status: 'online' | 'paper_low' | 'offline' | 'paired';
  copies: number;
  autoCut: boolean;
}
