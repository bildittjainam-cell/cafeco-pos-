export interface InventoryItem {
  id: string;
  name: string;
  category: 'Coffee & Dairy' | 'Bakery & Buns' | 'Proteins & Cheese' | 'Packaging';
  unit: string;
  currentStock: number;
  reorderLevel: number;
  costPerUnit: number;
  supplierName: string;
}

export const DEMO_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-1',
    name: 'Single-Origin Espresso Beans',
    category: 'Coffee & Dairy',
    unit: 'kg',
    currentStock: 6.5,
    reorderLevel: 3,
    costPerUnit: 1250,
    supplierName: 'Blue Tokai Roasters',
  },
  {
    id: 'inv-2',
    name: 'Barista Oat Milk',
    category: 'Coffee & Dairy',
    unit: 'L',
    currentStock: 4,
    reorderLevel: 6,
    costPerUnit: 210,
    supplierName: 'Alt Co. Dairy',
  },
  {
    id: 'inv-3',
    name: 'Brioche Burger Buns',
    category: 'Bakery & Buns',
    unit: 'pcs',
    currentStock: 48,
    reorderLevel: 24,
    costPerUnit: 22,
    supplierName: 'Artisan Bakehouse',
  },
  {
    id: 'inv-4',
    name: 'Aged Cheddar Slices',
    category: 'Proteins & Cheese',
    unit: 'pcs',
    currentStock: 18,
    reorderLevel: 25,
    costPerUnit: 18,
    supplierName: 'DairyCraft',
  },
  {
    id: 'inv-5',
    name: 'Skin-On Fries',
    category: 'Proteins & Cheese',
    unit: 'kg',
    currentStock: 14,
    reorderLevel: 5,
    costPerUnit: 165,
    supplierName: 'McCain Foodservice',
  },
  {
    id: 'inv-6',
    name: '300ml Compostable Cold Cups',
    category: 'Packaging',
    unit: 'pcs',
    currentStock: 180,
    reorderLevel: 100,
    costPerUnit: 6,
    supplierName: 'EcoPack India',
  },
];
