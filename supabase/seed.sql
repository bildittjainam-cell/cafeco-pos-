-- CafeCo Food Truck Demo Seed Data
-- Run with: supabase db reset

do $$
declare
  v_tenant_id uuid := '11111111-1111-1111-1111-111111111111';
  v_owner_id uuid := '22222222-2222-2222-2222-222222222201';
  v_cashier_id uuid := '22222222-2222-2222-2222-222222222202';
  v_kitchen_id uuid := '22222222-2222-2222-2222-222222222203';

  v_cat_burgers uuid := '33333333-3333-3333-3333-333333333301';
  v_cat_coffee uuid := '33333333-3333-3333-3333-333333333302';
  v_cat_fries uuid := '33333333-3333-3333-3333-333333333303';
  v_cat_shakes uuid := '33333333-3333-3333-3333-333333333304';
  v_cat_combos uuid := '33333333-3333-3333-3333-333333333305';

  v_mg_size uuid := '44444444-4444-4444-4444-444444444401';
  v_mg_milk uuid := '44444444-4444-4444-4444-444444444402';
  v_mg_addons uuid := '44444444-4444-4444-4444-444444444403';
  v_mg_spice uuid := '44444444-4444-4444-4444-444444444404';

  v_item_smash uuid := '55555555-5555-5555-5555-555555555501';
  v_item_paneer uuid := '55555555-5555-5555-5555-555555555502';
  v_item_cold_coffee uuid := '55555555-5555-5555-5555-555555555503';
  v_item_oat_latte uuid := '55555555-5555-5555-5555-555555555504';
  v_item_loaded_fries uuid := '55555555-5555-5555-5555-555555555505';
  v_item_truffle_fries uuid := '55555555-5555-5555-5555-555555555506';
  v_item_brownie_shake uuid := '55555555-5555-5555-5555-555555555507';
  v_item_truck_combo uuid := '55555555-5555-5555-5555-555555555508';
begin
  -- 1. Seed Tenant
  insert into public.tenants (id, name, slug, currency, currency_symbol, gst_number, tax_rate_percent, upi_vpa, address_note, qr_ordering_enabled)
  values (
    v_tenant_id,
    'CafeCo Street Truck #01',
    'cafeco-truck-01',
    'INR',
    '₹',
    '29AABCC1234D1Z5',
    5.00,
    'cafeco.truck@okaxis',
    'Indiranagar 100ft Rd, Food Truck Bay 4',
    true
  )
  on conflict (id) do nothing;

  -- 2. Seed Auth Users (password: cafeco123)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_owner_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@cafeco.app', crypt('cafeco123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Rohan Sharma"}', now(), now()),
    (v_cashier_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cashier@cafeco.app', crypt('cafeco123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Aarav Mehta"}', now(), now()),
    (v_kitchen_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kitchen@cafeco.app', crypt('cafeco123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Priya Kapoor"}', now(), now())
  on conflict (id) do nothing;

  -- 3. Seed Profiles (PINs: 1111, 2222, 3333 hashed with sha256 hex for demo or bcrypt)
  insert into public.profiles (id, tenant_id, full_name, role, pin_code_hash, is_active)
  values
    (v_owner_id, v_tenant_id, 'Rohan Sharma', 'owner', encode(digest('1111', 'sha256'), 'hex'), true),
    (v_cashier_id, v_tenant_id, 'Aarav Mehta', 'cashier', encode(digest('2222', 'sha256'), 'hex'), true),
    (v_kitchen_id, v_tenant_id, 'Priya Kapoor', 'kitchen', encode(digest('3333', 'sha256'), 'hex'), true)
  on conflict (id) do nothing;

  -- 4. Seed Categories
  insert into public.categories (id, tenant_id, name, sort_order, is_active)
  values
    (v_cat_burgers, v_tenant_id, 'Smash Burgers', 1, true),
    (v_cat_coffee, v_tenant_id, 'Cold Coffee', 2, true),
    (v_cat_fries, v_tenant_id, 'Loaded Fries', 3, true),
    (v_cat_shakes, v_tenant_id, 'Thick Shakes', 4, true),
    (v_cat_combos, v_tenant_id, 'Truck Combos', 5, true)
  on conflict (id) do nothing;

  -- 5. Seed Menu Items
  insert into public.menu_items (id, tenant_id, category_id, name, description, base_price, image_url, is_veg, is_available, sku, kds_station, sort_order)
  values
    (v_item_smash, v_tenant_id, v_cat_burgers, 'Double Smash Chicken Burger', 'Crispy double patty, aged cheddar, house chipotle glaze, brioche bun', 260.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&q=80', false, true, 'BRG-01', 'Hot Kitchen', 1),
    (v_item_paneer, v_tenant_id, v_cat_burgers, 'Peri-Peri Paneer Burger', 'Char-grilled spiced paneer slab, pickled jalapeños, garlic aioli', 220.00, 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=500&q=80', true, true, 'BRG-02', 'Hot Kitchen', 2),
    (v_item_cold_coffee, v_tenant_id, v_cat_coffee, 'Signature Truck Cold Coffee', 'Double espresso shaken with caramelized milk & dark cocoa dust', 180.00, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=500&q=80', true, true, 'COF-01', 'Barista Bar', 1),
    (v_item_oat_latte, v_tenant_id, v_cat_coffee, 'Iced Salted Caramel Oat Latte', 'Single-origin espresso over ice with silky oat milk', 240.00, 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=500&q=80', true, true, 'COF-02', 'Barista Bar', 2),
    (v_item_loaded_fries, v_tenant_id, v_cat_fries, 'Cheesy Chipotle Loaded Fries', 'Skin-on fries drenched in molten cheese sauce, jalapeños & scallions', 190.00, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500&q=80', true, true, 'FRI-01', 'Hot Kitchen', 1),
    (v_item_truffle_fries, v_tenant_id, v_cat_fries, 'Truffle Parmesan Fries', 'Hand-cut crispy fries tossed in truffle oil & aged parmesan', 210.00, 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=500&q=80', true, true, 'FRI-02', 'Hot Kitchen', 2),
    (v_item_brownie_shake, v_tenant_id, v_cat_shakes, 'Belgian Brownie Fudge Shake', 'Thick vanilla bean gelato blended with warm fudge brownie chunks', 250.00, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&q=80', true, true, 'SHK-01', 'Barista Bar', 1),
    (v_item_truck_combo, v_tenant_id, v_cat_combos, 'Street Hustle Combo', 'Any Classic Burger + Loaded Fries + Signature Cold Coffee', 490.00, 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?w=500&q=80', false, true, 'CMB-01', 'Hot Kitchen', 1)
  on conflict (id) do nothing;

  -- 6. Seed Modifier Groups & Options
  insert into public.modifier_groups (id, tenant_id, name, min_select, max_select, sort_order)
  values
    (v_mg_size, v_tenant_id, 'Cup Size', 1, 1, 1),
    (v_mg_milk, v_tenant_id, 'Milk Choice', 0, 1, 2),
    (v_mg_addons, v_tenant_id, 'Extra Toppings', 0, 3, 3),
    (v_mg_spice, v_tenant_id, 'Spice Level', 1, 1, 4)
  on conflict (id) do nothing;

  insert into public.modifier_options (tenant_id, group_id, name, price_delta, is_available, sort_order)
  values
    (v_tenant_id, v_mg_size, 'Regular (300ml)', 0, true, 1),
    (v_tenant_id, v_mg_size, 'Large (450ml)', 50, true, 2),
    (v_tenant_id, v_mg_milk, 'Whole Milk', 0, true, 1),
    (v_tenant_id, v_mg_milk, 'Oat Milk', 45, true, 2),
    (v_tenant_id, v_mg_milk, 'Almond Milk', 45, true, 3),
    (v_tenant_id, v_mg_addons, 'Extra Cheddar Slice', 35, true, 1),
    (v_tenant_id, v_mg_addons, 'Crispy Fried Egg', 40, true, 2),
    (v_tenant_id, v_mg_addons, 'Extra Espresso Shot', 50, true, 3),
    (v_tenant_id, v_mg_addons, 'Truffle Mayo Dip', 30, true, 4),
    (v_tenant_id, v_mg_spice, 'Mild', 0, true, 1),
    (v_tenant_id, v_mg_spice, 'Medium Street Heat', 0, true, 2),
    (v_tenant_id, v_mg_spice, 'Ghost Pepper Fire', 15, true, 3);

  -- 7. Link Modifier Groups to Menu Items
  insert into public.menu_item_modifier_groups (menu_item_id, modifier_group_id, sort_order)
  values
    (v_item_smash, v_mg_addons, 1),
    (v_item_smash, v_mg_spice, 2),
    (v_item_paneer, v_mg_addons, 1),
    (v_item_paneer, v_mg_spice, 2),
    (v_item_cold_coffee, v_mg_size, 1),
    (v_item_cold_coffee, v_mg_milk, 2),
    (v_item_cold_coffee, v_mg_addons, 3),
    (v_item_oat_latte, v_mg_size, 1),
    (v_item_oat_latte, v_mg_milk, 2),
    (v_item_loaded_fries, v_mg_spice, 1),
    (v_item_loaded_fries, v_mg_addons, 2),
    (v_item_brownie_shake, v_mg_size, 1)
  on conflict do nothing;

  -- 8. Seed Open Shift
  insert into public.shifts (tenant_id, opened_by, opening_cash, expected_cash, status)
  values (v_tenant_id, v_cashier_id, 2000.00, 2000.00, 'open');
end $$;
