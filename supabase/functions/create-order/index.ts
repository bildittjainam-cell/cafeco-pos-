// Supabase Edge Function: create-order
// Validates prices server-side, calculates GST/taxes, assigns atomic daily token number, and inserts order + order_items.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface OrderItemInput {
  menu_item_id: string;
  quantity: number;
  modifier_option_ids?: string[];
  kitchen_notes?: string;
}

interface CreateOrderPayload {
  tenant_id: string;
  source: 'pos' | 'qr';
  order_type?: 'takeaway' | 'dine_in' | 'delivery';
  table_label?: string | null;
  payment_method: 'cash' | 'upi' | 'card' | 'split';
  payment_status?: 'unpaid' | 'paid';
  split_details?: Record<string, number> | null;
  discount_amount?: number;
  customer_phone?: string | null;
  notes?: string | null;
  synced_from_offline?: boolean;
  client_order_id?: string | null;
  created_by?: string | null;
  items: OrderItemInput[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body: CreateOrderPayload = await req.json();

    if (!body.tenant_id || !Array.isArray(body.items) || body.items.length === 0) {
      return new Response(
        JSON.stringify({ error: 'tenant_id and at least one item are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Idempotency check for offline-synced orders
    if (body.client_order_id) {
      const { data: existingOrder } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('tenant_id', body.tenant_id)
        .eq('client_order_id', body.client_order_id)
        .maybeSingle();

      if (existingOrder) {
        return new Response(
          JSON.stringify({ order: existingOrder, deduplicated: true }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 2. Fetch tenant tax config
    const { data: tenant, error: tenantErr } = await supabase
      .from('tenants')
      .select('id, tax_rate_percent, qr_ordering_enabled')
      .eq('id', body.tenant_id)
      .single();

    if (tenantErr || !tenant) {
      return new Response(
        JSON.stringify({ error: 'Tenant not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (body.source === 'qr' && !tenant.qr_ordering_enabled) {
      return new Response(
        JSON.stringify({ error: 'QR ordering is currently disabled for this truck' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Server-side price lookup for menu_items & modifier_options
    const menuItemIds = [...new Set(body.items.map((i) => i.menu_item_id))];
    const { data: dbItems, error: itemsErr } = await supabase
      .from('menu_items')
      .select('id, name, base_price, is_available')
      .eq('tenant_id', body.tenant_id)
      .in('id', menuItemIds);

    if (itemsErr || !dbItems) {
      throw itemsErr ?? new Error('Failed to load menu items');
    }

    const itemMap = new Map(dbItems.map((item) => [item.id, item]));

    const allModifierIds = [
      ...new Set(body.items.flatMap((i) => i.modifier_option_ids ?? [])),
    ];

    let modifierMap = new Map<string, { id: string; name: string; price_delta: number }>();
    if (allModifierIds.length > 0) {
      const { data: dbMods, error: modsErr } = await supabase
        .from('modifier_options')
        .select('id, name, price_delta')
        .eq('tenant_id', body.tenant_id)
        .in('id', allModifierIds);

      if (modsErr) throw modsErr;
      modifierMap = new Map((dbMods ?? []).map((m) => [m.id, m]));
    }

    // 4. Compute authoritative subtotal, tax, and total
    let subtotal = 0;
    const preparedItems = body.items.map((reqItem) => {
      const dbItem = itemMap.get(reqItem.menu_item_id);
      if (!dbItem) {
        throw new Error(`Menu item ${reqItem.menu_item_id} not found`);
      }
      if (!dbItem.is_available && !body.synced_from_offline) {
        throw new Error(`${dbItem.name} is currently sold out`);
      }

      const qty = Math.max(1, Math.floor(reqItem.quantity));
      const selectedMods = (reqItem.modifier_option_ids ?? [])
        .map((id) => modifierMap.get(id))
        .filter((m): m is { id: string; name: string; price_delta: number } => Boolean(m));

      const modDelta = selectedMods.reduce((sum, m) => sum + Number(m.price_delta), 0);
      const unitPrice = Number(dbItem.base_price) + modDelta;
      const lineTotal = Number((unitPrice * qty).toFixed(2));
      subtotal += lineTotal;

      return {
        menu_item_id: dbItem.id,
        item_name_snapshot: dbItem.name,
        unit_price: unitPrice,
        quantity: qty,
        selected_modifiers_json: selectedMods,
        line_total: lineTotal,
        kitchen_notes: reqItem.kitchen_notes ?? null,
      };
    });

    subtotal = Number(subtotal.toFixed(2));
    const discountAmount = Math.min(subtotal, Math.max(0, Number(body.discount_amount ?? 0)));
    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxRate = Number(tenant.tax_rate_percent ?? 5);
    const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
    const totalAmount = Number((taxableAmount + taxAmount).toFixed(2));

    // 5. Insert Order (DB trigger assigns atomic daily token_number + order_number)
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert({
        tenant_id: body.tenant_id,
        source: body.source,
        order_type: body.order_type ?? 'takeaway',
        table_label: body.table_label ?? null,
        status: 'pending',
        subtotal,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        total_amount: totalAmount,
        payment_method: body.payment_method,
        payment_status: body.payment_status ?? (body.source === 'pos' ? 'paid' : 'unpaid'),
        split_details: body.split_details ?? null,
        customer_phone: body.customer_phone ?? null,
        notes: body.notes ?? null,
        synced_from_offline: Boolean(body.synced_from_offline),
        client_order_id: body.client_order_id ?? null,
        created_by: body.created_by ?? null,
      })
      .select('*')
      .single();

    if (orderErr || !order) {
      throw orderErr ?? new Error('Failed to create order');
    }

    // 6. Insert Order Items
    const { data: insertedItems, error: insertItemsErr } = await supabase
      .from('order_items')
      .insert(preparedItems.map((item) => ({ ...item, order_id: order.id })))
      .select('*');

    if (insertItemsErr) {
      throw insertItemsErr;
    }

    return new Response(
      JSON.stringify({ order: { ...order, order_items: insertedItems } }),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
