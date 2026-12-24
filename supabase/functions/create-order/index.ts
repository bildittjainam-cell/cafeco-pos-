// Supabase Edge Function: create-order
// Validates auth/tenant, computes prices & promo discounts server-side, assigns atomic daily token, and inserts order + order_items.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

function getCorsHeaders(req: Request): Record<string, string> {
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') ?? '*';
  const requestOrigin = req.headers.get('Origin') ?? '*';
  const origin =
    allowedOrigin === '*'
      ? '*'
      : allowedOrigin.split(',').map((s) => s.trim()).includes(requestOrigin)
      ? requestOrigin
      : allowedOrigin.split(',')[0].trim();

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  };
}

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
  promo_code?: string | null;
  discount_amount?: number;
  customer_phone?: string | null;
  notes?: string | null;
  synced_from_offline?: boolean;
  client_order_id?: string | null;
  items: OrderItemInput[];
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const jsonResponse = (payload: unknown, status: number) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? serviceRoleKey;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body: CreateOrderPayload = await req.json();

    if (!body.tenant_id || !Array.isArray(body.items) || body.items.length === 0) {
      return jsonResponse({ error: 'tenant_id and at least one item are required' }, 400);
    }

    if (body.source !== 'pos' && body.source !== 'qr') {
      return jsonResponse({ error: 'Invalid order source' }, 400);
    }

    // 1. Authenticate POS staff callers via Supabase JWT
    let verifiedActorId: string | null = null;
    if (body.source === 'pos') {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return jsonResponse({ error: 'Authentication required for POS orders' }, 401);
      }
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const {
        data: { user },
        error: authErr,
      } = await userClient.auth.getUser();
      if (authErr || !user) {
        return jsonResponse({ error: 'Invalid or expired session' }, 401);
      }

      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select('id, tenant_id, is_active')
        .eq('id', user.id)
        .single();

      if (profileErr || !profile || !profile.is_active || profile.tenant_id !== body.tenant_id) {
        return jsonResponse({ error: 'Forbidden for this tenant' }, 403);
      }
      verifiedActorId = profile.id;
    }

    // 2. Idempotency check for offline-synced orders
    if (body.client_order_id) {
      const { data: existingOrder } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('tenant_id', body.tenant_id)
        .eq('client_order_id', body.client_order_id)
        .maybeSingle();

      if (existingOrder) {
        return jsonResponse({ order: existingOrder, deduplicated: true }, 200);
      }
    }

    // 3. Fetch tenant tax config
    const { data: tenant, error: tenantErr } = await supabase
      .from('tenants')
      .select('id, tax_rate_percent, qr_ordering_enabled')
      .eq('id', body.tenant_id)
      .single();

    if (tenantErr || !tenant) {
      return jsonResponse({ error: 'Tenant not found' }, 404);
    }

    if (body.source === 'qr' && !tenant.qr_ordering_enabled) {
      return jsonResponse({ error: 'QR ordering is currently disabled for this truck' }, 403);
    }

    // 4. Server-side price lookup for menu_items & modifier_options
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

    // 5. Compute authoritative subtotal, discount, tax, and total
    let subtotal = 0;
    const preparedItems = body.items.map((reqItem) => {
      const dbItem = itemMap.get(reqItem.menu_item_id);
      if (!dbItem) {
        throw new HttpError(400, `Menu item ${reqItem.menu_item_id} not found`);
      }
      if (!dbItem.is_available && !body.synced_from_offline) {
        throw new HttpError(409, `${dbItem.name} is currently sold out`);
      }
      if (!Number.isFinite(reqItem.quantity) || reqItem.quantity < 1 || reqItem.quantity > 100) {
        throw new HttpError(400, 'Item quantity must be between 1 and 100');
      }

      const qty = Math.floor(reqItem.quantity);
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
        kitchen_notes: reqItem.kitchen_notes ? String(reqItem.kitchen_notes).slice(0, 200) : null,
      };
    });

    subtotal = Number(subtotal.toFixed(2));

    let discountAmount = 0;
    if (body.promo_code) {
      const normalizedCode = body.promo_code.trim().toUpperCase();
      const { data: promo } = await supabase
        .from('promo_codes')
        .select('discount_type, discount_value, min_order_amount')
        .eq('tenant_id', body.tenant_id)
        .eq('code', normalizedCode)
        .eq('is_active', true)
        .maybeSingle();

      if (promo && subtotal >= Number(promo.min_order_amount)) {
        discountAmount =
          promo.discount_type === 'percent'
            ? Number(((subtotal * Number(promo.discount_value)) / 100).toFixed(2))
            : Math.min(subtotal, Number(promo.discount_value));
      }
    } else if (body.source === 'pos' && body.discount_amount) {
      discountAmount = Math.min(subtotal, Math.max(0, Number(body.discount_amount)));
    }

    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxRate = Number(tenant.tax_rate_percent ?? 5);
    const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
    const totalAmount = Number((taxableAmount + taxAmount).toFixed(2));

    // QR orders must start as unpaid until verified at counter or payment webhook
    const paymentStatus =
      body.source === 'qr'
        ? 'unpaid'
        : body.payment_status === 'unpaid'
        ? 'unpaid'
        : 'paid';

    // 6. Insert Order (DB trigger assigns atomic daily token_number + order_number)
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert({
        tenant_id: body.tenant_id,
        source: body.source,
        order_type: body.order_type ?? 'takeaway',
        table_label: body.table_label ? String(body.table_label).slice(0, 60) : null,
        status: 'pending',
        subtotal,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        total_amount: totalAmount,
        payment_method: body.payment_method,
        payment_status: paymentStatus,
        split_details: body.split_details ?? null,
        customer_phone: body.customer_phone ? String(body.customer_phone).slice(0, 24) : null,
        notes: body.notes ? String(body.notes).slice(0, 300) : null,
        synced_from_offline: Boolean(body.synced_from_offline),
        client_order_id: body.client_order_id ?? null,
        created_by: verifiedActorId,
      })
      .select('*')
      .single();

    if (orderErr || !order) {
      throw orderErr ?? new Error('Failed to create order');
    }

    // 7. Insert Order Items
    const { data: insertedItems, error: insertItemsErr } = await supabase
      .from('order_items')
      .insert(preparedItems.map((item) => ({ ...item, order_id: order.id })))
      .select('*');

    if (insertItemsErr) {
      throw insertItemsErr;
    }

    return jsonResponse({ order: { ...order, order_items: insertedItems } }, 201);
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    console.error('create-order error:', err);
    return jsonResponse({ error: 'Unable to process order' }, 500);
  }
});
