# Revenue Management System (Hotel) — Front End

Plain HTML, CSS and JavaScript. No framework or build step.

## Run it
The app stores its data in **Supabase** (PostgreSQL). Open `index.html` in a browser (or serve the folder, e.g. `python -m http.server 5500`, then visit http://localhost:5500) and sign in with one of the demo accounts below.

### Database setup (once)
Run these in the Supabase SQL Editor, in order:
1. `supabase/01_schema.sql`: tables, calculated amounts, "added by" stamping and Row Level Security per role.
2. Create 3 users in Authentication -> Users (tick *Auto Confirm User*): `admin@rms.local`, `frontdesk@rms.local`, `accounts@rms.local`.
3. `supabase/02_seed_profiles.sql`: links each login to a name and role.
4. `supabase/03_seed_demo_data.sql` (optional): about 60 days of demo records.

The project URL and publishable key are at the top of the data layer in `app.js` (section 3). The publishable key is safe in front-end code because Row Level Security decides what each role can do. Never put the `service_role` / secret key in this repo.

Note: the old "Reset demo data" button is gone. Re-run `03_seed_demo_data.sql` for fresh sample data. Adding and removing staff from the Users page needs a server-side function and is the next stage; for now add staff in the Supabase dashboard.

## Files
| File | What it contains |
|---|---|
| `index.html` | Page layout: login screen, elevator navigation, module, profit, report and user pages |
| `styles.css` | All styling, light/dark themes, responsive layout, print styles for reports |
| `app.js` | All logic: Supabase data layer, login and roles, forms, tables, calculations, charts, routing |
| `supabase/` | SQL for the database: schema + security rules, demo profiles, demo data |

## Features (in navigation order)
1. **Rooms** (Room Revenue): add bookings (guest, room, type, nights × rate), table, revenue by room type
2. **Services** (Additional Services): laundry, spa, room service, airport transfer, gym…
3. **Expenses** (Expense Management): salaries, electricity, maintenance, food supplies, etc.
4. **Dining** (Food Revenue): orders (item, category, qty × price), revenue by category
5. **Profit** (Profit Calculation): Total revenue − Total expenses for any date range, with margin and breakdowns
6. **Reports** (Revenue Reports): daily / weekly / monthly / yearly reports with:
   - money: room, food and services revenue, expenses and profit per period
   - counts (Bookings & activity): rooms booked, room-nights, bookings per room type, food orders, food items sold, and how many times each service was used
   - Export CSV (one file with both the money and the counts, plus a Total row) and Print
7. **Users** (admin only): list, add and remove staff accounts, and a role-permissions table

## Who can log in (roles)
Every staff member has their own account. Their **role** decides which floors they can open and what they can change.

| Role | Who | Floors they can open | Can add / delete |
|---|---|---|---|
| Admin | Hotel owner | All, plus Users | Everything, manages accounts |
| Front desk | Reception & dining staff | Rooms, Services, Dining | Room bookings, service charges, food orders |
| Accountant | Finance staff | Expenses, Profit, Reports | Expenses |

Demo accounts (username / password):
`admin / admin123`, `frontdesk / front123`, `accounts / accounts123`

**Login screen (two steps)**
1. *Choose your role*: three buttons (Admin, Front desk, Accountant), each showing the floors that role can open.
2. *Sign in*: username and password for that role. "Change role" (or Esc) goes back. Each role shows its demo account with a "Fill in for me" link.
If the account belongs to a different role than the one chosen, sign-in is refused with a message saying which role the account has.

**How users are told apart**
1. The user picks their role, then signs in with their own username and password.
2. The backend checks the password (stored hashed, never as plain text) and returns the user's name and **role**.
3. The front end shows only the floors and buttons that role allows, and shows the user's name and role in the top bar.
4. Every record stores **who added it** (`createdBy`, `createdRole`), shown in the "Added by" column.
5. The backend must check the role on every request as well. Hiding a button does not stop someone from calling the API directly.

The roles live in `ROLES` in `app.js` (section 2b). Changing a role's `pages`, `add` or `del` list changes the whole interface.

> Sign-in uses Supabase Auth (passwords are hashed by Supabase, never stored in this code). The demo passwords above are for development only; change them before using the system for real.

## Design & interaction
Theme: an Art Deco grand hotel (emerald + brass), dark by default with a light theme toggle.
- **Elevator navigation**: each page is a floor (1 Rooms, 2 Services, 3 Expenses, 4 Dining, 5 Profit, 6 Reports, 7 Users); the floor display shows the current floor and direction. Floors a role can't open are hidden.
- **Slide-in entry form** (press **N** anywhere): option chips, +/− steppers, live amount preview, "Save & add another".
- **Interactive charts**: hover tooltips, click legend items to hide/show series.
- **Module pages**: click a category bar to filter records, click column titles to sort, in-page delete confirmation.
- **Profit folio**: profit shown as a hotel bill with a PROFIT/LOSS stamp, plus a what-if simulator (price/cost sliders).
- **Revenue calendar** heatmap on Reports: click a day to open that week's report.
- Responsive: on phones the elevator panel becomes a bottom bar.

## Connecting the backend
All storage goes through the `api` object in `app.js` (section 3). Replace its functions with calls to your server, for example:

```js
const BASE = 'http://localhost:8080/api';
let token = null; // returned by /login, sent with every request

const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` });

const api = {
  async login(username, password) {
    const res = await fetch(`${BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) throw new Error('Wrong username or password.');
    const data = await res.json();   // { token, user: { id, name, username, role } }
    token = data.token;
    return data.user;
  },
  async fetchAll() {
    const types = ['rooms', 'food', 'services', 'expenses'];
    const lists = await Promise.all(types.map(t => fetch(`${BASE}/${t}`, { headers: authHeaders() }).then(r => r.json())));
    return Object.fromEntries(types.map((t, i) => [t, lists[i]]));
  },
  async create(type, record) {
    const res = await fetch(`${BASE}/${type}`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(record) });
    if (!res.ok) throw new Error(await res.text()); // 403 if the role may not add this
    return res.json(); // the saved record including its `id`
  },
  async remove(type, id) {
    const res = await fetch(`${BASE}/${type}/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (!res.ok) throw new Error(await res.text());
  },
  async fetchUsers() { return fetch(`${BASE}/users`, { headers: authHeaders() }).then(r => r.json()); }, // admin only
  async addUser(user) {
    const res = await fetch(`${BASE}/users`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(user) });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async removeUser(id) { await fetch(`${BASE}/users/${id}`, { method: 'DELETE', headers: authHeaders() }); },
  async resetDemo() { return this.fetchAll(); },
};
```

### Endpoints the backend needs
| Method & path | Who may call it | Purpose |
|---|---|---|
| `POST /api/login` | anyone | Body `{ username, password, role }`. Check the password and that the account has that role; return `{ token, user }` |
| `GET /api/{type}` | roles that can open that floor | List records |
| `POST /api/{type}` | roles in that module's `add` list | Create a record; set `createdBy` from the token's user |
| `DELETE /api/{type}/{id}` | roles in that module's `del` list | Delete a record |
| `GET / POST / DELETE /api/users` | admin | Manage staff accounts |

`{type}` is `rooms`, `food`, `services` or `expenses`. Return **403 Forbidden** when the role isn't allowed.

### Data shapes the front end sends / expects
All records have `id`, `date` (`YYYY-MM-DD`), `amount` (number), `createdBy` (name) and `createdRole`.

- **rooms**: `guest, roomNo, roomType, nights, rate, amount` (amount = nights × rate)
- **food**: `item, category, orderType, qty, price, amount` (amount = qty × price)
- **services**: `service, guest, roomNo, amount`
- **expenses**: `category, description, paidTo, amount`
- **users**: `id, name, username, role` (`role` is one of `admin`, `frontdesk`, `accountant`; never send passwords back)
