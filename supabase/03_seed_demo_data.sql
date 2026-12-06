-- =====================================================================
-- Demo data: ~60 days of rooms, dining, services and expenses
-- (same idea as seedData() in app.js, so the charts are not empty)
-- Run ONCE after 01_schema.sql. Running it again adds another 60 days of
-- rows on top. To start fresh first, uncomment the next line:
-- truncate public.room_bookings, public.food_orders, public.service_charges, public.expenses;
-- =====================================================================

-- ---- Rooms: 9-15 bookings per day ----
insert into public.room_bookings (entry_date, guest, room_no, room_type, nights, rate, created_by_name, created_role)
select s.d,
       (array['Aarav Shah','Priya Nair','Rahul Verma','Ananya Iyer','Vikram Rao','Sneha Kulkarni',
              'Arjun Mehta','Kavya Reddy','Rohan Das','Meera Pillai','John Mathew','Fatima Khan'])[s.gi],
       ((1 + s.fl) * 100 + 1 + s.rm)::text,
       (array['Standard','Deluxe','Suite','Family'])[s.ti],
       s.nights,
       (array[2500, 4000, 7500, 5500])[s.ti],
       'Priya Nair', 'frontdesk'
from (
  select d::date as d,
         1 + floor(random() * 12)::int as gi,
         floor(random() * 4)::int      as fl,
         floor(random() * 20)::int     as rm,
         1 + floor(random() * 4)::int  as ti,
         1 + floor(random() * 4)::int  as nights
  from generate_series(current_date - 59, current_date, interval '1 day') d
  cross join lateral generate_series(1, 9 + floor(random() * 7)::int) g
) s;

-- ---- Dining: 25-45 orders per day ----
insert into public.food_orders (entry_date, item, category, order_type, qty, price, created_by_name, created_role)
select s.d,
       (array['Masala Dosa','Idli Vada','Veg Thali','Paneer Butter Masala','Chicken Biryani',
              'Filter Coffee','Fresh Lime Soda','Samosa Plate','Club Sandwich'])[s.i],
       (array['Breakfast','Breakfast','Lunch','Dinner','Dinner','Beverages','Beverages','Snacks','Snacks'])[s.i],
       (array['Dine-in','Room delivery','Takeaway'])[s.ot],
       s.qty,
       (array[120, 90, 280, 320, 380, 60, 90, 80, 220])[s.i],
       'Priya Nair', 'frontdesk'
from (
  select d::date as d,
         1 + floor(random() * 9)::int as i,
         1 + floor(random() * 3)::int as ot,
         1 + floor(random() * 4)::int as qty
  from generate_series(current_date - 59, current_date, interval '1 day') d
  cross join lateral generate_series(1, 25 + floor(random() * 21)::int) g
) s;

-- ---- Services: 4-9 charges per day ----
insert into public.service_charges (entry_date, service, guest, room_no, amount, created_by_name, created_role)
select s.d,
       (array['Laundry','Spa','Room Service','Airport Transfer','Gym'])[s.si],
       (array['Aarav Shah','Priya Nair','Rahul Verma','Ananya Iyer','Vikram Rao','Sneha Kulkarni',
              'Arjun Mehta','Kavya Reddy','Rohan Das','Meera Pillai','John Mathew','Fatima Khan'])[s.gi],
       ((1 + s.fl) * 100 + 1 + s.rm)::text,
       round(((array[300, 1500, 200, 800, 200])[s.si]
              + s.r * ((array[900, 4000, 900, 1500, 400])[s.si] - (array[300, 1500, 200, 800, 200])[s.si])) / 10) * 10,
       'Priya Nair', 'frontdesk'
from (
  select d::date as d,
         1 + floor(random() * 5)::int  as si,
         1 + floor(random() * 12)::int as gi,
         floor(random() * 4)::int      as fl,
         floor(random() * 20)::int     as rm,
         random()                      as r
  from generate_series(current_date - 59, current_date, interval '1 day') d
  cross join lateral generate_series(1, 4 + floor(random() * 6)::int) g
) s;

-- ---- Expenses: monthly bills + daily supplies ----
insert into public.expenses (entry_date, category, description, paid_to, amount, created_by_name, created_role)
select d, category, description, paid_to, amount, 'Meera Iyer', 'accountant'
from (
  select d::date as d, i,
         extract(day from d)::int as dom
  from generate_series(current_date - 59, current_date, interval '1 day') with ordinality as x(d, i)
) days
cross join lateral (
  -- monthly salaries
  select 'Salaries'::text as category, 'Monthly staff salaries'::text as description, 'Staff payroll'::text as paid_to, 1800000::numeric as amount
   where dom = 1
  union all
  select 'Electricity', 'Monthly electricity bill', 'BESCOM', 220000 + floor(random() * 60000)
   where dom = 5
  union all
  select 'Water', 'Monthly water bill', 'BWSSB', 40000 + floor(random() * 20000)
   where dom = 7
  union all
  select 'Marketing', 'Online travel agency ads', 'OTA partner', 100000 + floor(random() * 50000)
   where dom = 15
  union all
  -- every day
  select 'Food Supplies', 'Vegetables, dairy & groceries', 'Local supplier', 6000 + floor(random() * 4000)
  union all
  -- every 3rd day
  select 'Maintenance',
         (array['AC servicing','Plumbing repair','Lift maintenance','Painting'])[1 + floor(random() * 4)::int],
         'Vendor', 8000 + floor(random() * 22000)
   where i % 3 = 0
  union all
  -- every 2nd day
  select 'Housekeeping', 'Linen & cleaning supplies', 'Supplier', 6000 + floor(random() * 6000)
   where i % 2 = 0
) e;

-- Quick check: row counts and totals
select 'room_bookings' as tbl, count(*) as rows, sum(amount) as total from public.room_bookings
union all select 'food_orders',     count(*), sum(amount) from public.food_orders
union all select 'service_charges', count(*), sum(amount) from public.service_charges
union all select 'expenses',        count(*), sum(amount) from public.expenses;
