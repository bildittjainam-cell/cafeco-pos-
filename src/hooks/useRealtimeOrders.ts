import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { DEMO_ORDERS } from '@/lib/demoData';
import type { OrderStatus, OrderWithItems } from '@/types/pos';
import { playNewOrderChime } from '@/lib/sound';

export function useRealtimeOrders(tenantId: string, soundEnabled = true) {
  const queryClient = useQueryClient();
  const queryKey = ['orders', tenantId];

  const query = useQuery<OrderWithItems[]>({
    queryKey,
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*, order_items(*)')
          .eq('tenant_id', tenantId)
          .order('created_at', { ascending: false })
          .limit(100);

        if (error || !data) throw error ?? new Error('No orders');
        return data as unknown as OrderWithItems[];
      } catch {
        return DEMO_ORDERS;
      }
    },
    staleTime: 10_000,
  });

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const channelId = `orders-${tenantId}-${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
          filter: `tenant_id=eq.${tenantId}`,
        },
        () => {
          if (soundEnabled) playNewOrderChime();
          void queryClient.invalidateQueries({ queryKey });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `tenant_id=eq.${tenantId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [tenantId, soundEnabled, queryClient]);

  const addLocalOrder = (order: OrderWithItems) => {
    queryClient.setQueryData<OrderWithItems[]>(queryKey, (old) => {
      const existing = old ?? DEMO_ORDERS;
      if (existing.some((o) => o.id === order.id)) return existing;
      return [order, ...existing];
    });
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    queryClient.setQueryData<OrderWithItems[]>(queryKey, (old) =>
      (old ?? []).map((o) =>
        o.id === orderId ? { ...o, status, updated_at: new Date().toISOString() } : o
      )
    );

    try {
      await supabase.from('orders').update({ status }).eq('id', orderId);
    } catch {
      // Demo/offline mode already updated optimistically
    }
  };

  const toggleItemBump = async (orderId: string, itemId: string, isBumped: boolean) => {
    queryClient.setQueryData<OrderWithItems[]>(queryKey, (old) =>
      (old ?? []).map((o) =>
        o.id === orderId
          ? {
              ...o,
              order_items: o.order_items.map((item) =>
                item.id === itemId ? { ...item, is_bumped: isBumped } : item
              ),
            }
          : o
      )
    );

    try {
      await supabase.from('order_items').update({ is_bumped: isBumped }).eq('id', itemId);
    } catch {
      // Demo/offline mode
    }
  };

  return {
    orders: query.data ?? DEMO_ORDERS,
    isLoading: query.isLoading,
    addLocalOrder,
    updateOrderStatus,
    toggleItemBump,
    refetch: query.refetch,
  };
}
