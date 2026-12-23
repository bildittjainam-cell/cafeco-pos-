import type { AggregatorOrder, DiningTable, PrinterDevice } from '@/types/phase2';
import { DEMO_ORDERS } from './demoData';

const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

export const DEMO_TABLES: DiningTable[] = [
  { id: 't-1', code: 'T-01', zone: 'Main Counter', seats: 2, status: 'available', occupiedSince: null, activeOrder: null },
  { id: 't-2', code: 'T-02', zone: 'Main Counter', seats: 2, status: 'bill_requested', occupiedSince: minsAgo(42), activeOrder: DEMO_ORDERS[0] },
  { id: 't-3', code: 'T-03', zone: 'Main Counter', seats: 4, status: 'cleaning', occupiedSince: minsAgo(3), activeOrder: null },
  { id: 't-4', code: 'T-04', zone: 'Main Counter', seats: 4, status: 'available', occupiedSince: null, activeOrder: null },
  { id: 't-5', code: 'T-05', zone: 'Outdoor Patio & Window', seats: 4, status: 'occupied', occupiedSince: minsAgo(18), activeOrder: DEMO_ORDERS[1] },
  { id: 't-6', code: 'T-06', zone: 'Outdoor Patio & Window', seats: 2, status: 'available', occupiedSince: null, activeOrder: null },
  { id: 't-7', code: 'T-07', zone: 'Outdoor Patio & Window', seats: 2, status: 'occupied', occupiedSince: minsAgo(11), activeOrder: DEMO_ORDERS[2] },
  { id: 't-8', code: 'T-08', zone: 'Outdoor Patio & Window', seats: 4, status: 'occupied', occupiedSince: minsAgo(4), activeOrder: DEMO_ORDERS[3] },
];

export const DEMO_AGGREGATOR_ORDERS: AggregatorOrder[] = [
  {
    id: 'agg-1',
    provider: 'swiggy',
    externalOrderCode: '#SW-8821',
    status: 'incoming',
    prepMinutes: 15,
    totalAmount: 560,
    items: [
      { name: 'Iced Salted Caramel Oat Latte', quantity: 2, notes: 'Less Ice' },
      { name: 'Cheesy Chipotle Loaded Fries', quantity: 1 },
    ],
    riderName: null,
    riderPin: null,
    etaMinutes: null,
    createdAt: minsAgo(1),
  },
  {
    id: 'agg-2',
    provider: 'zomato',
    externalOrderCode: '#ZM-4190',
    status: 'preparing',
    prepMinutes: 15,
    totalAmount: 610,
    items: [
      { name: 'Double Smash Chicken Burger', quantity: 1 },
      { name: 'Truffle Parmesan Fries', quantity: 1 },
    ],
    riderName: 'Vikram R.',
    riderPin: '4829',
    etaMinutes: 4,
    createdAt: minsAgo(9),
  },
  {
    id: 'agg-3',
    provider: 'swiggy',
    externalOrderCode: '#SW-8814',
    status: 'ready',
    prepMinutes: 10,
    totalAmount: 490,
    items: [{ name: 'Street Hustle Combo', quantity: 1 }],
    riderName: 'Suresh K.',
    riderPin: '7310',
    etaMinutes: 0,
    createdAt: minsAgo(16),
  },
];

export const DEMO_PRINTERS: PrinterDevice[] = [
  {
    id: 'prt-1',
    name: 'Counter Receipt Printer',
    model: 'Epson TM-T88VI • 80mm Thermal',
    role: 'receipt',
    connectionAddress: '192.168.1.41:9100',
    status: 'online',
    copies: 1,
    autoCut: true,
  },
  {
    id: 'prt-2',
    name: 'Barista Bar KOT',
    model: 'Star TSP143 • Espresso Station',
    role: 'kot_bar',
    connectionAddress: '192.168.1.42:9100',
    status: 'online',
    copies: 1,
    autoCut: true,
  },
  {
    id: 'prt-3',
    name: 'Hot Kitchen KOT',
    model: 'Star TSP143 • Grill & Fryers',
    role: 'kot_kitchen',
    connectionAddress: '192.168.1.43:9100',
    status: 'paper_low',
    copies: 2,
    autoCut: true,
  },
  {
    id: 'prt-4',
    name: 'Cash Drawer & Card Terminal',
    model: 'RJ11 Kick + Pine Labs Tap-to-Pay',
    role: 'drawer',
    connectionAddress: 'Bluetooth + Printer RJ11',
    status: 'paired',
    copies: 1,
    autoCut: false,
  },
];
