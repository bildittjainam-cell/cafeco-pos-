import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  enqueueOfflineOrder,
  getNextLocalToken,
  getPendingOfflineOrders,
  removeOfflineOrder,
} from '@/lib/offlineQueue';
import type { OfflineQueuedOrder, OrderWithItems } from '@/types/pos';
import { useRealtimeOrders } from './useRealtimeOrders';

export function useOfflineSync(tenantId: string) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingOrders, setPendingOrders] = useState<OfflineQueuedOrder[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncLockRef = useRef(false);
  const { addLocalOrder } = useRealtimeOrders(tenantId);

  const refreshQueue = useCallback(async () => {
    try {
      const list = await getPendingOfflineOrders();
      setPendingOrders(list);
    } catch {
      // IndexedDB unavailable
    }
  }, []);

  const syncPendingOrders = useCallback(async () => {
    if (!navigator.onLine || syncLockRef.current) return;
    const queued = await getPendingOfflineOrders();
    if (queued.length === 0) return;

    syncLockRef.current = true;
    setIsSyncing(true);
    try {
      for (const order of queued) {
        const { error } = await supabase.functions.invoke('create-order', {
          body: {
            tenant_id: order.tenant_id,
            source: order.source,
            order_type: order.order_type,
            table_label: order.table_label,
            payment_method: order.payment_method,
            payment_status: order.payment_status,
            split_details: order.split_details,
            discount_amount: order.discount_amount,
            customer_phone: order.customer_phone,
            notes: order.notes,
            synced_from_offline: true,
            client_order_id: order.client_order_id,
            items: order.items.map((i) => ({
              menu_item_id: i.menu_item_id,
              quantity: i.quantity,
              modifier_option_ids: i.modifier_option_ids,
              kitchen_notes: i.kitchen_notes ?? undefined,
            })),
          },
        });

        if (!error) {
          await removeOfflineOrder(order.client_order_id);
        }
      }
      await refreshQueue();
    } finally {
      syncLockRef.current = false;
      setIsSyncing(false);
    }
  }, [refreshQueue]);

  useEffect(() => {
    refreshQueue();

    const handleOnline = () => {
      setIsOnline(true);
      void syncPendingOrders();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshQueue, syncPendingOrders]);

  const submitOrder = async (
    payload: Omit<OfflineQueuedOrder, 'client_order_id' | 'created_at' | 'local_token_number'>,
    fromSupabase: boolean
  ): Promise<{ order: OrderWithItems; offlineQueued: boolean }> => {
    const clientOrderId = crypto.randomUUID();
    const localToken = await getNextLocalToken(payload.tenant_id);
    const nowIso = new Date().toISOString();
    const dateCode = nowIso.slice(0, 10).replace(/-/g, '');

    // If online & Supabase is connected, call Edge Function atomically
    let shouldQueueOffline = !isOnline;
    if (isOnline && fromSupabase) {
      try {
        const { data, error } = await supabase.functions.invoke('create-order', {
          body: {
            tenant_id: payload.tenant_id,
            source: payload.source,
            order_type: payload.order_type,
            table_label: payload.table_label,
            payment_method: payload.payment_method,
            payment_status: payload.payment_status,
            split_details: payload.split_details,
            discount_amount: payload.discount_amount,
            customer_phone: payload.customer_phone,
            notes: payload.notes,
            synced_from_offline: false,
            client_order_id: clientOrderId,
            items: payload.items.map((i) => ({
              menu_item_id: i.menu_item_id,
              quantity: i.quantity,
              modifier_option_ids: i.modifier_option_ids,
              kitchen_notes: i.kitchen_notes ?? undefined,
            })),
          },
        });

        if (!error && data?.order) {
          addLocalOrder(data.order as OrderWithItems);
          return { order: data.order as OrderWithItems, offlineQueued: false };
        }
        if (error) {
          const isNetworkErr =
            error.name === 'FunctionsFetchError' ||
            /fetch|network|failed to send/i.test(error.message ?? '');
          if (!isNetworkErr) {
            throw new Error(data?.error || error.message || 'Order rejected by server');
          }
          shouldQueueOffline = true;
        }
      } catch (err) {
        if (err instanceof Error && !/fetch|network|failed to send/i.test(err.message)) {
          throw err;
        }
        shouldQueueOffline = true;
      }
    }

    // Queue in IndexedDB when offline or network is unreachable
    const queuedOrder: OfflineQueuedOrder = {
      ...payload,
      client_order_id: clientOrderId,
      created_at: nowIso,
      local_token_number: localToken,
    };

    if (shouldQueueOffline) {
      await enqueueOfflineOrder(queuedOrder);
      await refreshQueue();
    }

    const localOrder: OrderWithItems = {
      id: clientOrderId,
      tenant_id: payload.tenant_id,
      order_number: `ORD-${dateCode}-${String(localToken).padStart(3, '0')}`,
      token_number: localToken,
      source: payload.source,
      order_type: payload.order_type,
      table_label: payload.table_label,
      status: 'pending',
      subtotal: payload.subtotal,
      tax_amount: payload.tax_amount,
      discount_amount: payload.discount_amount,
      total_amount: payload.total_amount,
      payment_method: payload.payment_method,
      payment_status: payload.payment_status,
      split_details: payload.split_details,
      customer_phone: payload.customer_phone,
      notes: payload.notes,
      synced_from_offline: shouldQueueOffline,
      client_order_id: clientOrderId,
      created_by: payload.created_by,
      created_at: nowIso,
      updated_at: nowIso,
      order_items: payload.items.map((item, idx) => ({
        id: `${clientOrderId}-item-${idx}`,
        order_id: clientOrderId,
        menu_item_id: item.menu_item_id,
        item_name_snapshot: item.item_name_snapshot,
        unit_price: item.unit_price,
        quantity: item.quantity,
        selected_modifiers_json: item.selected_modifiers_json as unknown as OrderWithItems['order_items'][number]['selected_modifiers_json'],
        line_total: item.line_total,
        kitchen_notes: item.kitchen_notes,
        is_bumped: false,
        created_at: nowIso,
      })),
    };

    addLocalOrder(localOrder);
    return { order: localOrder, offlineQueued: shouldQueueOffline };
  };

  return {
    isOnline,
    pendingCount: pendingOrders.length,
    pendingOrders,
    isSyncing,
    syncPendingOrders,
    submitOrder,
  };
}
