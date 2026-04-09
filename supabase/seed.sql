-- Optional seed data for ShopRequest (South Africa / ZAR)
-- Run after `supabase/schema.sql` to populate starter catalog items.

insert into public.items (name, category, unit, unit_price)
values
  -- Parts sourcing
  ('Courier / delivery fee', 'Parts sourcing', 'pcs', 120.00),
  ('Supplier callout fee', 'Parts sourcing', 'pcs', 250.00),

  -- Tools & workshop
  ('Socket set (basic)', 'Tools & workshop', 'pcs', 799.00),
  ('Torque wrench', 'Tools & workshop', 'pcs', 1499.00),
  ('Multimeter', 'Tools & workshop', 'pcs', 399.00),

  -- Consumables & chemicals
  ('Brake cleaner (500ml)', 'Consumables & chemicals', 'pcs', 89.00),
  ('Degreaser (5L)', 'Consumables & chemicals', 'liters', 249.00),
  ('Rags / shop towels', 'Consumables & chemicals', 'pcs', 129.00),
  ('Nitrile gloves (box)', 'Consumables & chemicals', 'pcs', 199.00),

  -- Packaging & shipping
  ('Bubble wrap roll', 'Packaging & shipping', 'pcs', 169.00),
  ('Packing tape', 'Packaging & shipping', 'pcs', 39.00),

  -- Transport & fuel
  ('Fuel (petrol/diesel)', 'Transport & fuel', 'liters', 24.00),
  ('Taxi / ride share', 'Transport & fuel', 'pcs', 80.00),

  -- Cleaning & hygiene
  ('Hand soap', 'Cleaning & hygiene', 'pcs', 35.00),
  ('Toilet paper (pack)', 'Cleaning & hygiene', 'pcs', 89.00),

  -- Office & admin
  ('Printer paper (ream)', 'Office & admin', 'pcs', 79.00),
  ('Ink / toner', 'Office & admin', 'pcs', 499.00),

  -- Meals & staff welfare
  ('Tea / coffee', 'Meals & staff welfare', 'pcs', 120.00),
  ('Drinking water', 'Meals & staff welfare', 'pcs', 60.00),

  -- Utilities
  ('Airtime / data bundle', 'Utilities', 'pcs', 50.00)
on conflict do nothing;

