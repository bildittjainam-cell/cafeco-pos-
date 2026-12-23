import type { OrderWithItems, Tenant } from '@/types/pos';

/**
 * Triggers browser @media print for the 80mm / 58mm thermal receipt container.
 */
export function triggerThermalPrint(): void {
  window.print();
}

/**
 * Builds raw ESC/POS byte buffer for 80mm thermal printers via Web Serial API.
 */
export function buildEscPosReceipt(order: OrderWithItems, tenant: Tenant): Uint8Array {
  const encoder = new TextEncoder();
  const lines: string[] = [
    tenant.name.toUpperCase(),
    tenant.address_note ?? '',
    tenant.gst_number ? `GSTIN: ${tenant.gst_number}` : '',
    '--------------------------------',
    `TOKEN: #${String(order.token_number).padStart(2, '0')}   (${order.source.toUpperCase()})`,
    `Order: ${order.order_number}`,
    `Date:  ${new Date(order.created_at).toLocaleString('en-IN')}`,
    '--------------------------------',
  ];

  for (const item of order.order_items) {
    const nameQty = `${item.quantity}x ${item.item_name_snapshot}`.slice(0, 22).padEnd(22, ' ');
    const price = `${tenant.currency_symbol}${item.line_total.toFixed(0)}`.padStart(10, ' ');
    lines.push(`${nameQty}${price}`);
    const mods = Array.isArray(item.selected_modifiers_json)
      ? (item.selected_modifiers_json as { name: string }[])
      : [];
    if (mods.length > 0) {
      lines.push(`   + ${mods.map((m) => m.name).join(', ')}`);
    }
    if (item.kitchen_notes) {
      lines.push(`   * ${item.kitchen_notes}`);
    }
  }

  lines.push('--------------------------------');
  lines.push(`Subtotal:${`${tenant.currency_symbol}${order.subtotal.toFixed(2)}`.padStart(23, ' ')}`);
  if (order.discount_amount > 0) {
    lines.push(`Discount:${`-${tenant.currency_symbol}${order.discount_amount.toFixed(2)}`.padStart(23, ' ')}`);
  }
  lines.push(`GST (${tenant.tax_rate_percent}%):${`${tenant.currency_symbol}${order.tax_amount.toFixed(2)}`.padStart(21, ' ')}`);
  lines.push(`TOTAL:   ${`${tenant.currency_symbol}${order.total_amount.toFixed(2)}`.padStart(23, ' ')}`);
  lines.push(`Paid via: ${order.payment_method.toUpperCase()}`);
  lines.push('--------------------------------');
  lines.push('   Thank you for rolling by!    ');
  lines.push('\n\n\n');

  const initCmd = new Uint8Array([0x1b, 0x40]); // ESC @
  const bodyBytes = encoder.encode(lines.filter(Boolean).join('\n'));
  const cutCmd = new Uint8Array([0x1d, 0x56, 0x41, 0x03]); // GS V A 3 (partial cut)

  const combined = new Uint8Array(initCmd.length + bodyBytes.length + cutCmd.length);
  combined.set(initCmd, 0);
  combined.set(bodyBytes, initCmd.length);
  combined.set(cutCmd, initCmd.length + bodyBytes.length);
  return combined;
}

/**
 * Connects to a USB/Serial thermal printer via Web Serial API and sends ESC/POS bytes.
 */
export async function printViaWebSerial(order: OrderWithItems, tenant: Tenant): Promise<boolean> {
  const nav = navigator as Navigator & {
    serial?: {
      requestPort: () => Promise<{
        open: (opts: { baudRate: number }) => Promise<void>;
        writable: WritableStream<Uint8Array> | null;
        close: () => Promise<void>;
      }>;
    };
  };

  if (!nav.serial) {
    triggerThermalPrint();
    return false;
  }

  const port = await nav.serial.requestPort();
  await port.open({ baudRate: 9600 });
  const writer = port.writable?.getWriter();
  if (writer) {
    await writer.write(buildEscPosReceipt(order, tenant));
    writer.releaseLock();
  }
  await port.close();
  return true;
}
