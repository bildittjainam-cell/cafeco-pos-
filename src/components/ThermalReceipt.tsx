import type { OrderWithItems, Tenant } from '@/types/pos';

interface ThermalReceiptProps {
  order: OrderWithItems | null;
  tenant: Tenant;
}

export function ThermalReceipt({ order, tenant }: ThermalReceiptProps) {
  if (!order) return null;

  return (
    <div id="thermal-receipt-root" className="hidden print:block">
      <div className="text-center">
        <div className="text-base font-bold uppercase">{tenant.name}</div>
        {tenant.address_note && <div className="text-[10px]">{tenant.address_note}</div>}
        {tenant.gst_number && <div className="text-[10px]">GSTIN: {tenant.gst_number}</div>}
      </div>

      <div className="my-2 border-y border-dashed border-black py-1.5 text-center">
        <div className="text-xl font-black">TOKEN #{String(order.token_number).padStart(2, '0')}</div>
        <div className="text-[10px]">
          {order.order_number} • {order.order_type.toUpperCase()}
        </div>
        <div className="text-[10px]">{new Date(order.created_at).toLocaleString('en-IN')}</div>
      </div>

      <div className="space-y-1.5">
        {order.order_items.map((item) => {
          const mods = Array.isArray(item.selected_modifiers_json)
            ? (item.selected_modifiers_json as { name: string }[])
            : [];
          return (
            <div key={item.id}>
              <div className="flex justify-between font-bold">
                <span>
                  {item.quantity}x {item.item_name_snapshot}
                </span>
                <span>
                  {tenant.currency_symbol}
                  {Number(item.line_total).toFixed(2)}
                </span>
              </div>
              {mods.length > 0 && (
                <div className="pl-3 text-[10px]">+ {mods.map((m) => m.name).join(', ')}</div>
              )}
              {item.kitchen_notes && (
                <div className="pl-3 text-[10px] italic">Note: {item.kitchen_notes}</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="my-2 border-t border-dashed border-black pt-1.5 space-y-0.5">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>
            {tenant.currency_symbol}
            {Number(order.subtotal).toFixed(2)}
          </span>
        </div>
        {Number(order.discount_amount) > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span>
              -{tenant.currency_symbol}
              {Number(order.discount_amount).toFixed(2)}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span>GST ({tenant.tax_rate_percent}%)</span>
          <span>
            {tenant.currency_symbol}
            {Number(order.tax_amount).toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between border-t border-black pt-1 text-sm font-black">
          <span>TOTAL</span>
          <span>
            {tenant.currency_symbol}
            {Number(order.total_amount).toFixed(2)}
          </span>
        </div>
        <div className="text-[10px] pt-1">
          Paid via: {order.payment_method.toUpperCase()} ({order.payment_status.toUpperCase()})
        </div>
      </div>

      <div className="mt-3 text-center text-[10px]">
        <div>Thank you for rolling by!</div>
        <div>Powered by CafeCo POS</div>
      </div>
    </div>
  );
}
