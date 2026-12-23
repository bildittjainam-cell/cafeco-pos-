import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { DEMO_CATEGORIES, DEMO_MENU_ITEMS, DEMO_TENANT } from '@/lib/demoData';
import type {
  Category,
  MenuItemWithModifiers,
  ModifierGroupRow,
  ModifierOptionRow,
  Tenant,
} from '@/types/pos';
import { useAuthStore } from '@/features/auth/store/authStore';

interface TenantBundle {
  tenant: Tenant;
  categories: Category[];
  menuItems: MenuItemWithModifiers[];
  fromSupabase: boolean;
}

export function useTenant(tenantSlug?: string) {
  const queryClient = useQueryClient();
  const { setTenant, setDemoMode } = useAuthStore();

  const query = useQuery<TenantBundle>({
    queryKey: ['tenant-bundle', tenantSlug ?? 'default'],
    queryFn: async () => {
      try {
        const tenantQuery = tenantSlug
          ? supabase.from('tenants').select('*').eq('slug', tenantSlug).maybeSingle()
          : supabase.from('tenants').select('*').limit(1).maybeSingle();

        const { data: tenantData, error: tenantErr } = await tenantQuery;
        if (tenantErr || !tenantData) {
          throw tenantErr ?? new Error('No tenant found');
        }

        const [catsRes, itemsRes, mgRes, moRes, linkRes] = await Promise.all([
          supabase
            .from('categories')
            .select('*')
            .eq('tenant_id', tenantData.id)
            .eq('is_active', true)
            .order('sort_order'),
          supabase
            .from('menu_items')
            .select('*')
            .eq('tenant_id', tenantData.id)
            .order('sort_order'),
          supabase
            .from('modifier_groups')
            .select('*')
            .eq('tenant_id', tenantData.id)
            .order('sort_order'),
          supabase
            .from('modifier_options')
            .select('*')
            .eq('tenant_id', tenantData.id)
            .order('sort_order'),
          supabase.from('menu_item_modifier_groups').select('*').order('sort_order'),
        ]);

        if (catsRes.error || itemsRes.error) {
          throw catsRes.error ?? itemsRes.error;
        }

        const groupsById = new Map<string, ModifierGroupRow & { options: ModifierOptionRow[] }>();
        for (const g of mgRes.data ?? []) {
          groupsById.set(g.id, { ...g, options: [] });
        }
        for (const opt of moRes.data ?? []) {
          const group = groupsById.get(opt.group_id);
          if (group) group.options.push(opt);
        }

        const itemToGroupIds = new Map<string, string[]>();
        for (const link of linkRes.data ?? []) {
          const list = itemToGroupIds.get(link.menu_item_id) ?? [];
          list.push(link.modifier_group_id);
          itemToGroupIds.set(link.menu_item_id, list);
        }

        const menuItems: MenuItemWithModifiers[] = (itemsRes.data ?? []).map((item) => ({
          ...item,
          modifier_groups: (itemToGroupIds.get(item.id) ?? [])
            .map((gid) => groupsById.get(gid))
            .filter((g): g is NonNullable<typeof g> => Boolean(g)),
        }));

        setTenant(tenantData);
        setDemoMode(false);

        return {
          tenant: tenantData,
          categories: catsRes.data ?? [],
          menuItems,
          fromSupabase: true,
        };
      } catch {
        setTenant(DEMO_TENANT);
        setDemoMode(true);
        return {
          tenant: DEMO_TENANT,
          categories: DEMO_CATEGORIES,
          menuItems: DEMO_MENU_ITEMS,
          fromSupabase: false,
        };
      }
    },
    staleTime: 60_000,
  });

  const toggleItemAvailability = async (itemId: string, nextAvailable: boolean) => {
    // Optimistically update cache
    queryClient.setQueryData<TenantBundle>(
      ['tenant-bundle', tenantSlug ?? 'default'],
      (old) => {
        if (!old) return old;
        return {
          ...old,
          menuItems: old.menuItems.map((m) =>
            m.id === itemId ? { ...m, is_available: nextAvailable } : m
          ),
        };
      }
    );

    if (query.data?.fromSupabase) {
      await supabase
        .from('menu_items')
        .update({ is_available: nextAvailable })
        .eq('id', itemId);
    }
  };

  const addMenuItem = async (item: Omit<MenuItemWithModifiers, 'id' | 'created_at' | 'updated_at'>) => {
    const tempId = `item-${Date.now()}`;
    const newItem: MenuItemWithModifiers = {
      ...item,
      id: tempId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    queryClient.setQueryData<TenantBundle>(
      ['tenant-bundle', tenantSlug ?? 'default'],
      (old) => {
        if (!old) return old;
        return {
          ...old,
          menuItems: [...old.menuItems, newItem],
        };
      }
    );

    if (query.data?.fromSupabase) {
      await supabase.from('menu_items').insert({
        tenant_id: item.tenant_id,
        category_id: item.category_id,
        name: item.name,
        description: item.description,
        base_price: item.base_price,
        image_url: item.image_url,
        is_veg: item.is_veg,
        is_available: item.is_available,
        sku: item.sku,
        kds_station: item.kds_station,
        sort_order: item.sort_order,
      });
      void query.refetch();
    }
  };

  return {
    tenant: query.data?.tenant ?? DEMO_TENANT,
    categories: query.data?.categories ?? DEMO_CATEGORIES,
    menuItems: query.data?.menuItems ?? DEMO_MENU_ITEMS,
    fromSupabase: query.data?.fromSupabase ?? false,
    isLoading: query.isLoading,
    toggleItemAvailability,
    addMenuItem,
    refetch: query.refetch,
  };
}
