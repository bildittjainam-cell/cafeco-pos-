import type { Database, OrderSource, OrderStatus, PaymentMethod, StaffRole } from './database';

export type Tenant = Database['public']['Tables']['tenants']['Row'];
export type StaffProfile = Database['public']['Tables']['profiles']['Row'];
export type Category = Database['public']['Tables']['categories']['Row'];
export type MenuItemRow = Database['public']['Tables']['menu_items']['Row'];
export type ModifierGroupRow = Database['public']['Tables']['modifier_groups']['Row'];
export type ModifierOptionRow = Database['public']['Tables']['modifier_options']['Row'];
export type OrderRow = Database['public']['Tables']['orders']['Row'];
export type OrderItemRow = Database['public']['Tables']['order_items']['Row'];
export type ShiftRow = Database['public']['Tables']['shifts']['Row'];

export interface ModifierGroupWithOptions extends ModifierGroupRow {
  options: ModifierOptionRow[];
}

export interface MenuItemWithModifiers extends MenuItemRow {
  modifier_groups: ModifierGroupWithOptions[];
}

export interface SelectedModifier {
  id: string;
  name: string;
  price_delta: number;
}

export interface CartItem {
  cartItemId: string;
  menuItem: MenuItemWithModifiers;
  quantity: number;
  selectedModifiers: SelectedModifier[];
  kitchenNotes: string;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderWithItems extends OrderRow {
  order_items: OrderItemRow[];
}

export interface OfflineQueuedOrder {
  client_order_id: string;
  tenant_id: string;
  source: OrderSource;
  order_type: 'takeaway' | 'dine_in' | 'delivery';
  table_label: string | null;
  payment_method: PaymentMethod;
  payment_status: 'unpaid' | 'paid';
  split_details: { cash?: number; upi?: number; card?: number } | null;
  discount_amount: number;
  customer_phone: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  local_token_number: number;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  items: {
    menu_item_id: string;
    item_name_snapshot: string;
    unit_price: number;
    quantity: number;
    selected_modifiers_json: SelectedModifier[];
    modifier_option_ids: string[];
    line_total: number;
    kitchen_notes: string | null;
  }[];
}

export type ActiveRole = StaffRole;
export type { OrderSource, OrderStatus, PaymentMethod, StaffRole };
