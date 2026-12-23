import type { Tenant } from '@/types/pos';
import { DEMO_TENANT } from './demoData';

export const DEMO_FLEET: Tenant[] = [
  DEMO_TENANT,
  {
    ...DEMO_TENANT,
    id: '11111111-1111-1111-1111-111111111102',
    name: 'CafeCo Espresso Van #02',
    slug: 'cafeco-van-02',
    upi_vpa: 'cafeco.van02@okaxis',
    address_note: 'Koramangala 4th Block, BDA Complex',
  },
  {
    ...DEMO_TENANT,
    id: '11111111-1111-1111-1111-111111111103',
    name: 'CafeCo Night Cart #03',
    slug: 'cafeco-cart-03',
    upi_vpa: 'cafeco.cart03@okaxis',
    address_note: 'Church Street Pop-Up Bay',
  },
];
