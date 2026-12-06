# Revenue Management System (Hotel): Front End + Supabase Database

A hotel revenue app with room bookings, dining, services, expenses, profit and reports.
The **front end** (plain HTML, CSS and JavaScript, no build step) was built by a teammate.
This branch adds the **database**: [Supabase](https://supabase.com) (PostgreSQL) with real logins and role-based security, and connects the front end to it.

```
Browser (index.html + app.js)  ──►  Supabase Auth (login)  ──►  PostgreSQL (5 tables + security rules)
        supabase-js, over HTTPS            username → email         Row Level Security checks every request
```

## Contents
1. [Quick start](#1-quick-start)
2. [Set up the database step by step](#2-set-up-the-database-step-by-step)
3. [How the database is designed](#3-how-the-database-is-designed)
4. [How the front end connects](#4-how-the-front-end-connects)
5. [Check that it works](#5-check-that-it-works)
6. [Troubleshooting](#6-troubleshooting)
7. [Push your work to GitHub](#7-push-your-work-to-github)
8. [Features, roles and design](#8-features-roles-and-design)
9. [Files](#9-files)
10. [Known limits and next steps](#10-known-limits-and-next-steps)

---

## 1. Quick start
1. Create a free Supabase project (section 2, step 1).
2. Put its **Project URL** and **publishable key** into `app.js` (section 3 of that file, `SUPABASE_URL` and `SUPABASE_KEY`) and into `supabase-check.html`.
3. In the Supabase SQL Editor run, in order: `supabase/01_schema.sql`, then create the 3 users, then `02_seed_profiles.sql`, then `03_seed_demo_data.sql`.
4. Open `index.html`, choose **Admin**, sign in as `admin` / `admin123`.

## 2. Set up the database step by step

### Step 1: Create the Supabase project
1. Sign in at https://supabase.com/dashboard and click **New project**.
2. Name it (for example `hotel-rms`), set a database password (save it, you will not need it in the app), pick the region closest to you (Mumbai `ap-south-1` for India) and wait about 2 minutes.
3. Open **Project Settings, API Keys** and copy:
   - the **Project URL**, like `https://xxxx.supabase.co` (no `/rest/v1/` at the end), and
   - the **publishable** key (starts with `sb_publishable_`).
4. Paste both into `app.js`:
   ```js
   const SUPABASE_URL = 'https://xxxx.supabase.co';
   const SUPABASE_KEY = 'sb_publishable_...';
   ```
   and into the two constants (`URL_`, `KEY`) near the bottom of `supabase-check.html`.

> The publishable key is meant to be public: it can only do what the security rules (Row Level Security) allow.
> **Never** put the `service_role` / `secret` key or your database password in this repo.

### Step 2: Create the tables
Supabase Dashboard, **SQL Editor, New query**. Open `supabase/01_schema.sql`, copy everything, paste, **Run**. You should see "Success". The Table Editor now lists `profiles`, `room_bookings`, `food_orders`, `service_charges`, `expenses`.

### Step 3: Create the 3 demo logins
**Authentication, Users, Add user, Create new user**. Tick **Auto Confirm User** each time:

| Email | Password |
|---|---|
| `admin@rms.local` | `admin123` |
| `frontdesk@rms.local` | `front123` |
| `accounts@rms.local` | `accounts123` |

The login screen takes a username (`admin`); the app turns it into `admin@rms.local` for Supabase.

### Step 4: Link each login to a name and role
Run `supabase/02_seed_profiles.sql`. It should list 3 rows: `accounts`, `admin`, `frontdesk`.
If it lists none, the logins in step 3 do not exist yet or use different emails.

### Step 5: Add demo data
Run `supabase/03_seed_demo_data.sql`. It adds about 60 days of bookings, food orders, services and expenses so the charts are not empty, then shows the row counts. Running it twice adds a second set of rows. Run `supabase/00_reset.sql` first if you want a clean slate (it deletes the 5 tables, not your logins; then run 01, 02, 03 again).

## 3. How the database is designed

| Table | Used by | Main columns |
|---|---|---|
| `profiles` | Users page, login | `id` (= the Supabase login), `name`, `username`, `role` (`admin`, `frontdesk`, `accountant`) |
| `room_bookings` | Rooms | `entry_date`, `guest`, `room_no`, `room_type`, `nights`, `rate`, `amount` |
| `food_orders` | Dining | `entry_date`, `item`, `category`, `order_type`, `qty`, `price`, `amount` |
| `service_charges` | Services | `entry_date`, `service`, `guest`, `room_no`, `amount` |
| `expenses` | Expenses | `entry_date`, `category`, `description`, `paid_to`, `amount` |

All record tables also have `id` (uuid), `created_by`, `created_by_name`, `created_role`, `created_at`.

**Rules the database enforces (so the browser cannot cheat):**
- **Calculated amounts.** `amount` for rooms is `nights x rate` and for dining `qty x price`, computed by PostgreSQL itself (a generated column). The app never sends it.
- **"Added by" is stamped by the database.** A trigger fills `created_by_name` and `created_role` from the signed-in user.
- **Only valid choices.** CHECK constraints limit room types, food categories, service names and expense categories to the lists the app shows. Numbers must be positive.
- **Row Level Security (RLS)** on every table, matching the roles of the app:

| Role | Rooms, Dining, Services | Expenses | Users (profiles) |
|---|---|---|---|
| Admin | view, add, delete | view, add, delete | all rows |
| Front desk | view, add, delete | no access | own row |
| Accountant | **view only** (Profit and Reports need the totals) | view, add, delete | own row |

Signed-out visitors can read and write nothing. There are no UPDATE policies because the app has no edit button.

## 4. How the front end connects
Everything the app stores goes through the `api` object in `app.js` (section 3, "Data layer"). Your teammate designed it so only this part had to change; charts, forms, reports and layout are untouched.

- **Login:** `api.login` signs in with Supabase Auth, then reads the user's row from `profiles` for the name and role. If the account's role differs from the role chosen on the login screen, the user is signed out again with a clear message.
- **Loading data:** after login the app loads the tables that role may read. Front desk never asks for expenses. Supabase returns at most 1000 rows per request, so each table is read page by page.
- **Saving:** `api.create` inserts the row and returns the saved record. The Save button is disabled while saving, so a double click cannot create a duplicate.
- **Names:** the app uses camelCase (`roomNo`), the database snake_case (`room_no`); the maps `FIELD_MAP` and `INSERT_FIELDS` convert between them.
- **Errors:** sign-in errors say what went wrong (wrong password, not confirmed, cannot reach Supabase) and are also printed in the browser console (F12).

## 5. Check that it works
1. **Connection page.** Open `supabase-check.html` in the browser.
   - *Test 1* says whether your computer can reach Supabase.
   - *Test 2* signs in with the 3 demo accounts and counts the rows each can see.
   A healthy result: all three sign in; admin and accounts see rows in every table; frontdesk sees rows in Rooms, Dining and Services but **0** in Expenses.
2. **Database queries** (SQL Editor):
   ```sql
   select 'room_bookings' as t, count(*) from public.room_bookings
   union all select 'food_orders', count(*) from public.food_orders
   union all select 'service_charges', count(*) from public.service_charges
   union all select 'expenses', count(*) from public.expenses
   union all select 'profiles', count(*) from public.profiles;       -- profiles must be 3
   select count(*) from public.room_bookings where amount <> nights * rate;   -- must be 0
   select tablename, rowsecurity from pg_tables where schemaname = 'public'; -- all true
   ```
3. **The app itself.** Sign in as each role and try:

| Test | Expected |
|---|---|
| Admin signs in | Data on every floor |
| Front desk adds a room booking | Saved once; in Supabase the row shows `created_by_name` = Priya Nair and a calculated `amount` |
| Front desk menu | No Expenses, Profit, Reports or Users |
| Accountant signs in | Expenses, Profit and Reports; cannot add rooms |
| Admin deletes the test booking | Row disappears in the app and in Supabase |
| Wrong password | A readable error message |

Note: the Supabase Table Editor and SQL Editor bypass the security rules, so only the app (or `supabase-check.html`) proves the rules work.

## 6. Troubleshooting
| Problem | Cause and fix |
|---|---|
| "Could not sign in: Failed to fetch" | The browser cannot reach Supabase. Run `supabase-check.html` test 1. Try your phone hotspot, set DNS to `1.1.1.1` / `8.8.8.8`, use a VPN, turn off ad blockers. A paused free project also fails: click **Restore project** in the dashboard. |
| "Wrong username or password" | The login does not exist or has a different password. Check Authentication, Users, or reset the passwords with SQL: `update auth.users set encrypted_password = crypt('admin123', gen_salt('bf')), email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'admin@rms.local';` |
| "This account has no staff profile yet" | Run `02_seed_profiles.sql` after creating the logins. |
| Pages are empty | Run `03_seed_demo_data.sql`. |
| A new record is not visible in the Table Editor | It lists oldest rows first, 100 at a time. Sort by `created_at` (newest first) or filter by guest. |
| Duplicate rows | Fixed in the Save button. Delete old duplicates with the delete button in the app. |
| "The database did not allow this delete" | Your role may not delete that kind of record (for example accountant on rooms). |

## 7. Push your work to GitHub
Create your own branch from `frontend`, so the pull request only shows what you added. In PowerShell, inside the project folder (the one with `index.html`):

```powershell
git init -b database
git remote add origin https://github.com/Manasa9836/Hotel-Management-System.git
git fetch origin frontend
git reset origin/frontend
git add -A
git status
git commit -m "Add Supabase database and connect the front end to it"
git push -u origin database
```
- The first time, Git may ask for your name and email: `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`.
- A browser window may open to sign in to GitHub when you push.
- On GitHub, open the **Branches** page, find `database`, and click **New pull request** if you want to merge it into `frontend` or `main`.
- Before pushing, check that no secret key or database password is in any file.

## 8. Features, roles and design

### Features (in navigation order)
1. **Rooms** (Room Revenue): add bookings (guest, room, type, nights x rate), table, revenue by room type
2. **Services** (Additional Services): laundry, spa, room service, airport transfer, gym...
3. **Expenses** (Expense Management): salaries, electricity, maintenance, food supplies, etc.
4. **Dining** (Food Revenue): orders (item, category, qty x price), revenue by category
5. **Profit** (Profit Calculation): total revenue minus total expenses for any date range, with margin and breakdowns
6. **Reports** (Revenue Reports): daily / weekly / monthly / yearly reports with money, counts (bookings and activity), CSV export and Print
7. **Users** (admin only): staff list and a role-permissions table

### Who can log in (roles)
| Role | Who | Floors they can open | Can add / delete |
|---|---|---|---|
| Admin | Hotel owner | All, plus Users | Everything |
| Front desk | Reception and dining staff | Rooms, Services, Dining | Room bookings, service charges, food orders |
| Accountant | Finance staff | Expenses, Profit, Reports | Expenses |

Demo accounts (username / password): `admin / admin123`, `frontdesk / front123`, `accounts / accounts123`.
**Change these passwords before using the system for real.** The repository is public, so they are visible to everyone.

The login screen has two steps: choose your role, then sign in. The front end hides floors and buttons a role may not use, and the database enforces the same rules (section 3), so hiding a button is never the only protection.
The roles live in `ROLES` in `app.js` (section 2b).

### Design and interaction
Theme: an Art Deco grand hotel (emerald and brass), dark by default with a light theme toggle.
- **Elevator navigation:** each page is a floor (1 Rooms ... 7 Users); floors a role cannot open are hidden.
- **Slide-in entry form** (press **N** anywhere): option chips, +/- steppers, live amount preview, "Save & add another".
- **Interactive charts:** hover tooltips, click legend items to hide or show series.
- **Module pages:** click a category bar to filter, click column titles to sort, in-page delete confirmation.
- **Profit folio:** profit as a hotel bill with a PROFIT/LOSS stamp, plus a what-if simulator.
- **Revenue calendar** heatmap on Reports. Responsive: on phones the elevator panel becomes a bottom bar.

## 9. Files
| File | What it contains |
|---|---|
| `index.html` | Page layout: login screen, elevator navigation, module, profit, report and user pages; loads supabase-js |
| `styles.css` | All styling, light/dark themes, responsive layout, print styles |
| `app.js` | All logic: Supabase data layer, login and roles, forms, tables, calculations, charts, routing |
| `supabase-check.html` | Standalone page that tests the connection, logins and what each role can read |
| `supabase/00_reset.sql` | Optional: deletes the 5 tables so you can rebuild |
| `supabase/01_schema.sql` | Tables, calculated amounts, "added by" trigger, Row Level Security |
| `supabase/02_seed_profiles.sql` | Links the 3 demo logins to names and roles |
| `supabase/03_seed_demo_data.sql` | About 60 days of demo records |

## 10. Known limits and next steps
- **Users page:** the staff list works, but adding or removing accounts from the page does not yet. Creating a login needs the secret key, which must never be in browser code. Next step: a Supabase Edge Function that the admin page calls. Until then, add staff in the Supabase dashboard (Authentication, Users) and add a matching row in `profiles`.
- **Reset demo data** button was removed (it cannot run safely from the browser). Re-run `03_seed_demo_data.sql` instead.
- **Free Supabase projects pause** after about a week without use; click **Restore project** to wake it.
- **Room list:** a room number is free text on each booking. A table of physical rooms with availability would be a good next feature.
- **Hosting:** the site is static, so it can be published with GitHub Pages or any static host.
