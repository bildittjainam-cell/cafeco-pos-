export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type StaffRole = 'owner' | 'admin' | 'cashier' | 'kitchen';
export type OrderSource = 'pos' | 'qr';
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'split';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded' | 'partial_refund';
export type ShiftStatus = 'open' | 'closed';

export interface Database {
  public: {
    Tables: {
      tenants: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          currency: string;
          currency_symbol: string;
          gst_number: string | null;
          tax_rate_percent: number;
          upi_vpa: string | null;
          address_note: string | null;
          qr_ordering_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['tenants']['Row']> & {
          name: string;
          slug: string;
        };
        Update: Partial<Database['public']['Tables']['tenants']['Row']>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          tenant_id: string;
          full_name: string;
          role: StaffRole;
          pin_code_hash: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & {
          id: string;
          tenant_id: string;
          full_name: string;
          pin_code_hash: string;
        };
        Update: Partial<Database['public']['Tables']['profiles']['Row']>;
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          tenant_id: string;
          name: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['categories']['Row']> & {
          tenant_id: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['categories']['Row']>;
        Relationships: [];
      };
      menu_items: {
        Row: {
          id: string;
          tenant_id: string;
          category_id: string;
          name: string;
          description: string | null;
          base_price: number;
          image_url: string | null;
          is_veg: boolean;
          is_available: boolean;
          sku: string | null;
          kds_station: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['menu_items']['Row']> & {
          tenant_id: string;
          category_id: string;
          name: string;
          base_price: number;
        };
        Update: Partial<Database['public']['Tables']['menu_items']['Row']>;
        Relationships: [];
      };
      modifier_groups: {
        Row: {
          id: string;
          tenant_id: string;
          name: string;
          min_select: number;
          max_select: number;
          sort_order: number;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['modifier_groups']['Row']> & {
          tenant_id: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['modifier_groups']['Row']>;
        Relationships: [];
      };
      modifier_options: {
        Row: {
          id: string;
          tenant_id: string;
          group_id: string;
          name: string;
          price_delta: number;
          is_available: boolean;
          sort_order: number;
        };
        Insert: Partial<Database['public']['Tables']['modifier_options']['Row']> & {
          tenant_id: string;
          group_id: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['modifier_options']['Row']>;
        Relationships: [];
      };
      menu_item_modifier_groups: {
        Row: {
          menu_item_id: string;
          modifier_group_id: string;
          sort_order: number;
        };
        Insert: {
          menu_item_id: string;
          modifier_group_id: string;
          sort_order?: number;
        };
        Update: Partial<Database['public']['Tables']['menu_item_modifier_groups']['Row']>;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          tenant_id: string;
          order_number: string;
          token_number: number;
          source: OrderSource;
          order_type: 'takeaway' | 'dine_in' | 'delivery';
          table_label: string | null;
          status: OrderStatus;
          subtotal: number;
          tax_amount: number;
          discount_amount: number;
          total_amount: number;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          refunded_amount?: number;
          refund_reason?: string | null;
          split_details: Json | null;
          customer_phone: string | null;
          notes: string | null;
          synced_from_offline: boolean;
          client_order_id: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['orders']['Row']> & {
          tenant_id: string;
        };
        Update: Partial<Database['public']['Tables']['orders']['Row']>;
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          menu_item_id: string | null;
          item_name_snapshot: string;
          unit_price: number;
          quantity: number;
          selected_modifiers_json: Json;
          line_total: number;
          kitchen_notes: string | null;
          is_bumped: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['order_items']['Row']> & {
          order_id: string;
          item_name_snapshot: string;
          unit_price: number;
          quantity: number;
          line_total: number;
        };
        Update: Partial<Database['public']['Tables']['order_items']['Row']>;
        Relationships: [];
      };
      shifts: {
        Row: {
          id: string;
          tenant_id: string;
          opened_by: string | null;
          closed_by: string | null;
          opening_cash: number;
          expected_cash: number;
          actual_cash: number | null;
          total_sales: number;
          upi_sales: number;
          card_sales: number;
          cash_sales: number;
          handover_note: string | null;
          opened_at: string;
          closed_at: string | null;
          status: ShiftStatus;
        };
        Insert: Partial<Database['public']['Tables']['shifts']['Row']> & {
          tenant_id: string;
        };
        Update: Partial<Database['public']['Tables']['shifts']['Row']>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      next_daily_token: {
        Args: { p_tenant_id: string };
        Returns: number;
      };
      verify_staff_pin: {
        Args: { p_staff_id: string; p_pin: string };
        Returns: boolean;
      };
    };
    Enums: {
      staff_role: StaffRole;
      order_source: OrderSource;
      order_status: OrderStatus;
      payment_method_type: PaymentMethod;
      payment_status_type: PaymentStatus;
      shift_status_type: ShiftStatus;
    };
  };
}
