'use strict';
/* =====================================================================
   Revenue Management System (hotel) — front end
   Vanilla JS, no build step.
     1. Helpers                   5. UI kit (tooltip, count-up, charts, drawer, dialog)
     2. Config (MODULES, floors)  6. Pages: Modules, Profit, Reports, Users
     2b. Users, roles & login     7. Router + init
     3. Data layer (api)
     4. Calculations
   ===================================================================== */

/* ===================== 1. Helpers ===================== */
const money = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const int = n => Math.round(n || 0).toLocaleString('en-IN');
const compact = n => {
  const a = Math.abs(n);
  if (a >= 1e7) return '₹' + (n / 1e7).toFixed(1) + 'Cr';
  if (a >= 1e5) return '₹' + (n / 1e5).toFixed(1) + 'L';
  if (a >= 1e3) return '₹' + (n / 1e3).toFixed(0) + 'K';
  return '₹' + Math.round(n);
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayISO = () => toISO(new Date());
const startOfWeek = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }; // Monday
const startOfMonth = d => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const fmtDate = s => parseISO(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const shortDate = s => parseISO(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
const monthLabel = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }); };
const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const initials = name => String(name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function toast(msg, isError = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = 'toast'), 2600);
}

/* ===================== 2. Config ===================== */
// Each revenue/expense module is described once here; the forms, tables,
// charts and breakdowns are all generated from this config.
const MODULES = {
  rooms: {
    title: 'Room Revenue', label: 'room booking', cta: 'New booking', kind: 'revenue', color: 'var(--jade)',
    blurb: 'Check a guest in: pick the room type, nights and rate.',
    fields: [
      { name: 'date', label: 'Check-in date', type: 'date', required: true },
      { name: 'guest', label: 'Guest name', type: 'text', required: true, placeholder: 'e.g. Priya Nair' },
      { name: 'roomNo', label: 'Room no.', type: 'text', required: true, placeholder: 'e.g. 214' },
      { name: 'roomType', label: 'Room type', type: 'select', options: ['Standard', 'Deluxe', 'Suite', 'Family'] },
      { name: 'nights', label: 'Nights', type: 'number', min: 1, step: 1, required: true, value: 1, stepper: true },
      { name: 'rate', label: 'Rate / night (₹)', type: 'number', min: 0, step: 1, required: true },
    ],
    rates: { Standard: 2500, Deluxe: 4000, Suite: 7500, Family: 5500 },
    amount: r => r.nights * r.rate,
    formula: r => `${r.nights || 0} night${r.nights == 1 ? '' : 's'} × ${money(r.rate)}`,
    breakdownBy: 'roomType', breakdownTitle: 'Revenue by room type',
    columns: [['date', 'Date', fmtDate], ['guest', 'Guest'], ['roomNo', 'Room'], ['roomType', 'Type', 'tag'],
      ['nights', 'Nights', null, true], ['rate', 'Rate', money, true], ['amount', 'Amount', money, true], ['createdBy', 'Added by', 'by']],
  },
  food: {
    title: 'Food Revenue', label: 'food order', cta: 'New order', kind: 'revenue', color: 'var(--amber)',
    blurb: 'Record a restaurant, room-delivery or takeaway order.',
    fields: [
      { name: 'date', label: 'Order date', type: 'date', required: true },
      { name: 'item', label: 'Item', type: 'text', required: true, placeholder: 'e.g. Masala Dosa' },
      { name: 'category', label: 'Category', type: 'select', options: ['Breakfast', 'Lunch', 'Dinner', 'Beverages', 'Snacks'] },
      { name: 'orderType', label: 'Order type', type: 'select', options: ['Dine-in', 'Room delivery', 'Takeaway'] },
      { name: 'qty', label: 'Quantity', type: 'number', min: 1, step: 1, required: true, value: 1, stepper: true },
      { name: 'price', label: 'Unit price (₹)', type: 'number', min: 0, step: 1, required: true },
    ],
    amount: r => r.qty * r.price,
    formula: r => `${r.qty || 0} × ${money(r.price)}`,
    breakdownBy: 'category', breakdownTitle: 'Revenue by category',
    columns: [['date', 'Date', fmtDate], ['item', 'Item'], ['category', 'Category', 'tag'], ['orderType', 'Order type'],
      ['qty', 'Qty', null, true], ['price', 'Price', money, true], ['amount', 'Amount', money, true], ['createdBy', 'Added by', 'by']],
  },
  services: {
    title: 'Additional Services', label: 'service charge', cta: 'New service', kind: 'revenue', color: 'var(--violet)',
    blurb: 'Laundry, spa, room service and other extras.',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'service', label: 'Service', type: 'select', options: ['Laundry', 'Spa', 'Room Service', 'Airport Transfer', 'Gym', 'Other'] },
      { name: 'guest', label: 'Guest name', type: 'text', required: true, placeholder: 'e.g. Rahul Verma' },
      { name: 'roomNo', label: 'Room no.', type: 'text', placeholder: 'Optional' },
      { name: 'amount', label: 'Amount (₹)', type: 'number', min: 0, step: 1, required: true },
    ],
    amount: r => r.amount,
    breakdownBy: 'service', breakdownTitle: 'Revenue by service',
    columns: [['date', 'Date', fmtDate], ['service', 'Service', 'tag'], ['guest', 'Guest'], ['roomNo', 'Room'],
      ['amount', 'Amount', money, true], ['createdBy', 'Added by', 'by']],
  },
  expenses: {
    title: 'Expense Management', label: 'expense', cta: 'New expense', kind: 'expense', color: 'var(--coral)',
    blurb: 'Salaries, bills, maintenance and supplies.',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'category', label: 'Category', type: 'select',
        options: ['Salaries', 'Electricity', 'Maintenance', 'Food Supplies', 'Water', 'Housekeeping', 'Marketing', 'Other'] },
      { name: 'description', label: 'Description', type: 'text', required: true, placeholder: 'e.g. AC servicing' },
      { name: 'paidTo', label: 'Paid to', type: 'text', placeholder: 'Optional' },
      { name: 'amount', label: 'Amount (₹)', type: 'number', min: 0, step: 1, required: true },
    ],
    amount: r => r.amount,
    breakdownBy: 'category', breakdownTitle: 'Expenses by category',
    columns: [['date', 'Date', fmtDate], ['category', 'Category', 'tag'], ['description', 'Description'], ['paidTo', 'Paid to'],
      ['amount', 'Amount', money, true], ['createdBy', 'Added by', 'by']],
  },
};
const REVENUE_TYPES = ['rooms', 'food', 'services'];

// Elevator floors, in the order shown in the panel. level decides whether the arrow points up or down.
const FLOORS = {
  rooms: { code: '1', level: 1, name: 'Rooms', eyebrow: 'Floor 1 · Rooms' },
  services: { code: '2', level: 2, name: 'Services', eyebrow: 'Floor 2 · Spa & services' },
  expenses: { code: '3', level: 3, name: 'Expenses', eyebrow: 'Floor 3 · Back office' },
  food: { code: '4', level: 4, name: 'Dining', eyebrow: 'Floor 4 · Dining' },
  profit: { code: '5', level: 5, name: 'Profit', eyebrow: 'Floor 5 · Profit' },
  reports: { code: '6', level: 6, name: 'Reports', eyebrow: 'Floor 6 · Reports' },
  users: { code: '7', level: 7, name: 'Users', eyebrow: 'Floor 7 · Staff accounts' },
};
const FLOOR_ORDER = Object.keys(FLOORS);

const ROOM_COLORS = { Standard: 'var(--sky)', Deluxe: 'var(--jade)', Suite: 'var(--brass)', Family: 'var(--violet)' };
const PALETTE = ['var(--jade)', 'var(--brass)', 'var(--sky)', 'var(--violet)', 'var(--amber)', 'var(--coral)', 'var(--rose)', 'var(--muted)'];
const ROOM_TYPES = MODULES.rooms.fields.find(f => f.name === 'roomType').options;
const SERVICE_TYPES = MODULES.services.fields.find(f => f.name === 'service').options;

function catColor(type, name) {
  if (type === 'rooms' && ROOM_COLORS[name]) return ROOM_COLORS[name];
  const m = MODULES[type];
  const f = m.fields.find(x => x.name === m.breakdownBy);
  const i = f && f.options ? f.options.indexOf(name) : -1;
  return PALETTE[(i < 0 ? PALETTE.length - 1 : i) % PALETTE.length];
}

/* ===================== 2b. Users, roles & login ===================== */
// Who can do what. pages = floors the role can open; add / del = modules it can add to / delete from.
// The backend must enforce the same rules: hiding a button does not stop a direct API request.
const ALL_TYPES = Object.keys(MODULES);
const ROLES = {
  admin: { label: 'Admin', who: 'Hotel owner', color: 'var(--brass)',
    pages: ['rooms', 'services', 'expenses', 'food', 'profit', 'reports', 'users'], add: ALL_TYPES, del: ALL_TYPES },
  frontdesk: { label: 'Front desk', who: 'Reception & dining staff', color: 'var(--jade)',
    pages: ['rooms', 'services', 'food'], add: ['rooms', 'services', 'food'], del: ['rooms', 'services', 'food'] },
  accountant: { label: 'Accountant', who: 'Finance staff', color: 'var(--violet)',
    pages: ['expenses', 'profit', 'reports'], add: ['expenses'], del: ['expenses'] },
};
// Demo accounts. In the real system these live in the backend database with hashed passwords.
const DEMO_USERS = [
  { id: 'u1', name: 'Anita Rao', username: 'admin', password: 'admin123', role: 'admin' },
  { id: 'u3', name: 'Priya Nair', username: 'frontdesk', password: 'front123', role: 'frontdesk' },
  { id: 'u5', name: 'Meera Iyer', username: 'accounts', password: 'accounts123', role: 'accountant' },
];

let currentUser = null;
const myRole = () => (currentUser && ROLES[currentUser.role]) || { pages: [], add: [], del: [] };
const canView = page => myRole().pages.includes(page);
const canAdd = type => myRole().add.includes(type);
const canDelete = type => myRole().del.includes(type);
const addableTypes = () => FLOOR_ORDER.filter(t => MODULES[t] && canAdd(t));

/* ===================== 3. Data layer (Supabase) ===================== */
// The UI keeps an in-memory cache `db`. ALL reads/writes go through `api`,
// which talks to Supabase. The publishable key below is safe to keep in
// front-end code: the database rules (Row Level Security) decide what each
// signed-in role may read or change. NEVER put the service_role / secret key here.
const SUPABASE_URL = 'https://tiwmwxguizsjhfwwbzxc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_HIFsYwILqfdJCNbuP-eT0A_npdRc4h-';
// Supabase signs in with an email, so the username "admin" becomes admin@rms.local.
const EMAIL_DOMAIN = 'rms.local';

const sb = (typeof supabase !== 'undefined' && supabase.createClient)
  ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const emptyDb = () => ({ rooms: [], food: [], services: [], expenses: [] });
let db = emptyDb();

// App record names (camelCase) <-> database column names (snake_case).
const TABLES = { rooms: 'room_bookings', food: 'food_orders', services: 'service_charges', expenses: 'expenses' };
const FIELD_MAP = { date: 'entry_date', roomNo: 'room_no', roomType: 'room_type', orderType: 'order_type', paidTo: 'paid_to' };
const PLAIN_FIELDS = ['guest', 'item', 'category', 'service', 'description', 'nights', 'rate', 'qty', 'price', 'amount'];
const NUMBER_FIELDS = ['nights', 'rate', 'qty', 'price', 'amount'];
// Columns the browser may send. "amount" for rooms and food is calculated by the
// database (nights x rate, qty x price), and "Added by" is stamped by the database.
const INSERT_FIELDS = {
  rooms: ['date', 'guest', 'roomNo', 'roomType', 'nights', 'rate'],
  food: ['date', 'item', 'category', 'orderType', 'qty', 'price'],
  services: ['date', 'service', 'guest', 'roomNo', 'amount'],
  expenses: ['date', 'category', 'description', 'paidTo', 'amount'],
};

function fromDb(row) {
  const r = {
    id: row.id,
    createdBy: row.created_by_name || '',
    createdRole: row.created_role ? (ROLES[row.created_role]?.label || row.created_role) : '',
  };
  Object.entries(FIELD_MAP).forEach(([camel, snake]) => { if (snake in row) r[camel] = row[snake]; });
  PLAIN_FIELDS.forEach(k => { if (k in row) r[k] = row[k]; });
  NUMBER_FIELDS.forEach(k => { if (k in r) r[k] = Number(r[k]); });
  return r;
}
function toDb(type, rec) {
  const row = {};
  INSERT_FIELDS[type].forEach(k => { row[FIELD_MAP[k] || k] = rec[k] === '' ? null : rec[k]; });
  return row;
}

function needSupabase() {
  if (!sb) throw new Error('Could not load Supabase. Check your internet connection and reload the page.');
}

// Supabase returns at most 1000 rows per request, so read big tables page by page.
async function fetchTable(table) {
  const size = 1000, rows = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await sb.from(table).select('*')
      .order('entry_date', { ascending: false }).order('id').range(from, from + size - 1);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

async function profileFor(userId) {
  const { data, error } = await sb.from('profiles').select('id, name, username, role').eq('id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('This login has no staff profile yet. Ask the admin to set it up.');
  return data;
}

const api = {
  async fetchAll(role) {
    needSupabase();
    // Front desk cannot read expenses (the database refuses), so don't ask for them.
    const types = Object.keys(TABLES).filter(t => t !== 'expenses' || ['admin', 'accountant'].includes(role));
    const lists = await Promise.all(types.map(t => fetchTable(TABLES[t])));
    const d = emptyDb();
    types.forEach((t, i) => { d[t] = lists[i].map(fromDb); });
    return d;
  },
  async create(type, record) {
    needSupabase();
    const { data, error } = await sb.from(TABLES[type]).insert(toDb(type, record)).select().single();
    if (error) throw new Error(error.message);
    return fromDb(data);
  },
  async remove(type, id) {
    needSupabase();
    const { data, error } = await sb.from(TABLES[type]).delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('The database did not allow this delete.');
  },

  /* ---- login & staff ---- */
  async login(username, password) {
    needSupabase();
    const name = String(username).trim().toLowerCase();
    const email = name.includes('@') ? name : `${name}@${EMAIL_DOMAIN}`;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      console.error('Supabase sign-in error:', error);
      if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) {
        throw new Error('Wrong username or password. Check both and try again.');
      }
      if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) {
        throw new Error('This account is not confirmed yet. In Supabase open Authentication → Users and confirm it.');
      }
      throw new Error('Could not sign in: ' + error.message);
    }
    try { return await profileFor(data.user.id); }
    catch (err) { await sb.auth.signOut(); throw err; }
  },
  async logout() { if (sb) await sb.auth.signOut(); },
  // Returns the staff member who is still signed in from an earlier visit (or null).
  async restoreSession() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    if (!data || !data.session) return null;
    try { return await profileFor(data.session.user.id); }
    catch (err) { await sb.auth.signOut(); return null; }
  },
  async fetchUsers() {
    needSupabase();
    const { data, error } = await sb.from('profiles').select('id, name, username, role').order('name');
    if (error) throw new Error(error.message);
    return data;
  },
  // Creating and removing logins needs the secret key, which must never be in the browser.
  // This comes in the next stage as a Supabase Edge Function.
  async addUser() {
    throw new Error('Adding staff from this page comes in the next stage. For now, add them in Supabase: Authentication → Users, then add a row in the profiles table.');
  },
  async removeUser() {
    throw new Error('Removing staff from this page comes in the next stage. For now, remove them in Supabase: Authentication → Users.');
  },
};

/* ===================== 4. Calculations ===================== */
const inRange = (r, from, to) => (!from || r.date >= from) && (!to || r.date <= to);
const sumAmount = list => list.reduce((s, r) => s + Number(r.amount || 0), 0);

function totals(from, to) {
  const s = t => sumAmount(db[t].filter(r => inRange(r, from, to)));
  const room = s('rooms'), food = s('food'), services = s('services'), expenses = s('expenses');
  const revenue = room + food + services;
  return { room, food, services, revenue, expenses, profit: revenue - expenses };
}

function groupBy(list, key) {
  const m = {};
  list.forEach(r => { const k = r[key] || 'Other'; m[k] = (m[k] || 0) + Number(r.amount || 0); });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

function bucketKey(date, type) {
  if (type === 'daily') return date;
  if (type === 'weekly') return toISO(startOfWeek(parseISO(date)));
  if (type === 'yearly') return date.slice(0, 4);
  return date.slice(0, 7);
}
function bucketLabel(key, type, short = false) {
  if (type === 'daily') return short ? shortDate(key) : fmtDate(key);
  if (type === 'weekly') return (short ? 'Wk ' : 'Week of ') + (short ? shortDate(key) : fmtDate(key));
  if (type === 'yearly') return key;
  return monthLabel(key);
}

function emptyReportRow(key) {
  return {
    key, room: 0, food: 0, services: 0, expenses: 0,
    bookings: 0, nights: 0, foodOrders: 0, foodItems: 0, serviceCount: 0,
    roomTypes: Object.fromEntries(ROOM_TYPES.map(t => [t, 0])),
    serviceTypes: Object.fromEntries(SERVICE_TYPES.map(t => [t, 0])),
  };
}

// One row per day/week/month/year in the range (including empty periods),
// with both money totals and booking/order/service counts.
function buildReport(type, from, to) {
  const keys = [];
  for (let d = parseISO(from), end = parseISO(to); d <= end; d = addDays(d, 1)) {
    const k = bucketKey(toISO(d), type);
    if (keys[keys.length - 1] !== k) keys.push(k);
  }
  const rows = new Map(keys.map(k => [k, emptyReportRow(k)]));
  const map = { rooms: 'room', food: 'food', services: 'services', expenses: 'expenses' };
  Object.entries(map).forEach(([t, field]) => {
    db[t].forEach(r => {
      if (!inRange(r, from, to)) return;
      const row = rows.get(bucketKey(r.date, type));
      if (!row) return;
      row[field] += Number(r.amount || 0);
      if (t === 'rooms') {
        row.bookings += 1;
        row.nights += Number(r.nights || 0);
        if (r.roomType in row.roomTypes) row.roomTypes[r.roomType] += 1;
      } else if (t === 'food') {
        row.foodOrders += 1;
        row.foodItems += Number(r.qty || 0);
      } else if (t === 'services') {
        row.serviceCount += 1;
        const s = r.service in row.serviceTypes ? r.service : 'Other';
        if (s in row.serviceTypes) row.serviceTypes[s] += 1;
      }
    });
  });
  return [...rows.values()].map(r => {
    const revenue = r.room + r.food + r.services;
    return { ...r, revenue, profit: revenue - r.expenses };
  });
}

function sumCounts(rows) {
  const t = emptyReportRow('Total');
  rows.forEach(r => {
    ['bookings', 'nights', 'foodOrders', 'foodItems', 'serviceCount'].forEach(k => (t[k] += r[k]));
    ROOM_TYPES.forEach(k => (t.roomTypes[k] += r.roomTypes[k]));
    SERVICE_TYPES.forEach(k => (t.serviceTypes[k] += r.serviceTypes[k]));
  });
  return t;
}

/* ===================== 5. UI kit ===================== */
/* --- Tooltip: any element with data-tip="<html>" gets a hover tooltip --- */
function showTip(html, e) { const t = $('#tooltip'); t.innerHTML = html; t.hidden = false; moveTip(e); }
function moveTip(e) {
  const t = $('#tooltip'); if (t.hidden) return;
  const r = t.getBoundingClientRect(), gap = 14;
  let x = e.clientX + gap, y = e.clientY + gap;
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - gap;
  if (y + r.height > innerHeight - 8) y = e.clientY - r.height - gap;
  t.style.left = Math.max(8, x) + 'px'; t.style.top = Math.max(8, y) + 'px';
}
function hideTip() { $('#tooltip').hidden = true; }
function setupTooltips() {
  document.addEventListener('pointerover', e => { const el = e.target.closest('[data-tip]'); if (el) showTip(el.dataset.tip, e); });
  document.addEventListener('pointermove', moveTip);
  document.addEventListener('pointerout', e => { const el = e.target.closest('[data-tip]'); if (el && !el.contains(e.relatedTarget)) hideTip(); });
  document.addEventListener('scroll', hideTip, true);
}
const tipRows = rows => rows.map(([color, name, val]) => `<div class="tip-row"><i style="background:${color}"></i>${esc(name)}<span>${val}</span></div>`).join('');

/* --- Count-up numbers: <span data-count="1234" data-fmt="money"> --- */
const FMT = { money, int, pct: n => n.toFixed(1) + '%' };
function animateCounts(root) {
  $$('[data-count]', root).forEach(el => {
    const to = Number(el.dataset.count), fmt = FMT[el.dataset.fmt || 'money'];
    el.textContent = fmt(to);
    if (reducedMotion() || !isFinite(to) || to === 0) return;
    const start = performance.now(), dur = 750;
    const step = now => {
      const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(to * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function statHTML(label, value, fmt, sub = '', color = 'var(--brass)', cls = '') {
  const v = fmt ? `<span data-count="${value}" data-fmt="${fmt}">${FMT[fmt](value)}</span>` : value;
  return `<div class="stat" style="--c:${color}"><div class="label">${label}</div>
    <div class="value ${cls}">${v}</div><div class="sub">${sub}</div></div>`;
}

/* --- Interactive grouped bar chart --- */
function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
// series: [{name, color, values}] · opts: { axis, tip, fullLabels }
function barChart(el, labels, series, opts = {}) {
  const axisFmt = opts.axis || compact, tipFmt = opts.tip || money, full = opts.fullLabels || labels;
  if (!labels.length || !series.length) { el.innerHTML = '<p class="empty">Nothing to show here. Turn a series back on or pick another period.</p>'; return; }
  const cw = el.clientWidth || 640;
  const W = Math.max(cw, 480, labels.length * 26), H = 290, P = { t: 16, r: 12, b: 40, l: 64 };
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const all = series.flatMap(s => s.values);
  const max = niceMax(Math.max(0, ...all));
  const min = Math.min(0, ...all) < 0 ? -niceMax(-Math.min(...all)) : 0;
  const y = v => P.t + ih - ((v - min) / (max - min)) * ih;
  const gw = iw / labels.length;
  const bw = Math.min(18, (gw * 0.74) / series.length);
  const every = Math.ceil(labels.length / Math.max(4, Math.floor(W / 64)));

  let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bar chart">`;
  for (let i = 0; i <= 4; i++) {
    const v = min + ((max - min) * i) / 4, yy = y(v);
    svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" stroke="var(--grid)" ${v === 0 ? '' : 'stroke-dasharray="3 4"'}/>`;
    svg += `<text x="${P.l - 10}" y="${yy + 4}" text-anchor="end">${axisFmt(v)}</text>`;
  }
  labels.forEach((lab, i) => {
    const x0 = P.l + i * gw, gx = x0 + (gw - bw * series.length) / 2;
    const tip = `<b>${esc(full[i])}</b>` + tipRows(series.map(s => [s.color, s.name, tipFmt(s.values[i] || 0)]));
    svg += `<g class="col">`;
    svg += `<rect class="hit" x="${x0}" y="${P.t}" width="${gw}" height="${ih}" rx="6" fill="transparent" data-tip="${esc(tip)}"/>`;
    series.forEach((s, j) => {
      const v = s.values[i] || 0, top = y(Math.max(v, 0)), h = Math.abs(y(v) - y(0));
      svg += `<rect class="bar ${v < 0 ? 'neg' : ''}" x="${gx + j * bw}" y="${top}" width="${Math.max(bw - 2, 1)}" height="${Math.max(h, 0.5)}"
        rx="3" fill="${s.color}" pointer-events="none" style="animation-delay:${Math.min(i * 18, 420)}ms"/>`;
    });
    svg += `</g>`;
    if (i % every === 0) svg += `<text x="${x0 + gw / 2}" y="${H - P.b + 20}" text-anchor="middle">${esc(lab)}</text>`;
  });
  el.innerHTML = svg + '</svg>';
}

// Clickable legend that hides/shows series. hidden is a Set of series names.
function legendToggles(el, series, hidden, onChange) {
  el.innerHTML = series.map(s =>
    `<button type="button" data-name="${esc(s.name)}" aria-pressed="${!hidden.has(s.name)}"><i style="background:${s.color}"></i>${esc(s.name)}</button>`).join('');
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const n = b.dataset.name;
    hidden.has(n) ? hidden.delete(n) : hidden.add(n);
    onChange();
  };
}

/* --- Drawer --- */
function openDrawer(eyebrow, title, html) {
  $('#drawerEyebrow').textContent = eyebrow;
  $('#drawerTitle').textContent = title;
  $('#drawerBody').innerHTML = html;
  const bg = $('#drawerBg');
  bg.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => bg.classList.add('open')));
  return $('#drawerBody');
}
function closeDrawer() {
  const bg = $('#drawerBg');
  if (bg.hidden) return;
  bg.classList.remove('open');
  setTimeout(() => { if (!bg.classList.contains('open')) bg.hidden = true; }, 300);
}
const drawerOpen = () => !$('#drawerBg').hidden;

/* --- Confirm dialog (the browser's confirm() is replaced by this) --- */
function askConfirm(title, message, okLabel = 'Delete') {
  return new Promise(resolve => {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(message)}</p>
      <div class="row"><button class="btn ghost" data-no type="button">Cancel</button><button class="btn danger" data-yes type="button">${esc(okLabel)}</button></div></div>`;
    const done = v => { bg.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    bg.addEventListener('click', e => {
      if (e.target === bg || e.target.closest('[data-no]')) done(false);
      else if (e.target.closest('[data-yes]')) done(true);
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(bg);
    $('[data-yes]', bg).focus();
  });
}

/* --- Theme toggle --- */
const ICON_SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_MOON = '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
function effectiveTheme() {
  const t = document.documentElement.dataset.theme;
  if (t === 'light' || t === 'dark') return t;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
function paintThemeButton() {
  const b = $('#themeToggle'), light = effectiveTheme() === 'light';
  b.innerHTML = light ? ICON_MOON : ICON_SUN;
  b.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  b.title = b.getAttribute('aria-label');
}
function setupTheme() {
  try { const t = localStorage.getItem('hrms-theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* ignore */ }
  paintThemeButton();
  $('#themeToggle').addEventListener('click', () => {
    const next = effectiveTheme() === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('hrms-theme', next); } catch (e) { /* ignore */ }
    paintThemeButton();
  });
}

/* ===================== 6a. Module pages ===================== */
const modState = {}; // { type: { month, search, filter, sortKey, sortDir, fresh } }

function buildModulePage(type) {
  const m = MODULES[type], sec = $('#page-' + type);
  modState[type] = { month: todayISO().slice(0, 7), search: '', filter: null, sortKey: 'date', sortDir: -1, fresh: null };
  sec.innerHTML = `
    <div class="mod-top">
      <div class="stats" data-kpis></div>
      <div class="mod-cta" style="--c:${m.color}">
        <p>${m.blurb}</p>
        <button class="btn primary" type="button" data-new>+ ${m.cta}</button>
      </div>
    </div>
    <div class="grid-2">
      <div class="card">
        <div class="card-head"><div><h2>${m.kind === 'expense' ? 'Spending' : 'Earnings'} over time</h2><p class="muted" data-period></p></div></div>
        <div class="chart" data-chart></div>
      </div>
      <div class="card">
        <div class="card-head"><div><h2>${m.breakdownTitle}</h2><p class="muted">Click a bar to filter the records</p></div></div>
        <div class="breakdown" data-breakdown></div>
      </div>
    </div>
    <div class="card">
      <div class="card-head">
        <div><h2>Records</h2><p class="muted">Click a column title to sort</p></div>
        <div class="toolbar">
          <input type="search" placeholder="Search records…" data-search aria-label="Search records" id="search-${type}">
          <input type="month" data-month aria-label="Filter by month" value="${modState[type].month}" id="month-${type}">
          <button class="btn ghost small" data-allmonths type="button">All time</button>
        </div>
      </div>
      <div data-active-filter></div>
      <div class="table-wrap"><table data-table></table></div>
    </div>`;

  const st = modState[type];
  $('[data-new]', sec).addEventListener('click', () => { if (canAdd(type)) openEntryForm(type); });
  $('[data-search]', sec).addEventListener('input', e => { st.search = e.target.value.toLowerCase(); renderModulePage(type, { table: true }); });
  $('[data-month]', sec).addEventListener('change', e => { st.month = e.target.value; renderModulePage(type); });
  $('[data-allmonths]', sec).addEventListener('click', () => { st.month = ''; $('[data-month]', sec).value = ''; renderModulePage(type); });
  $('[data-breakdown]', sec).addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    st.filter = st.filter === b.dataset.cat ? null : b.dataset.cat;
    renderModulePage(type);
  });
  $('[data-active-filter]', sec).addEventListener('click', e => { if (e.target.closest('button')) { st.filter = null; renderModulePage(type); } });
  $('[data-table]', sec).addEventListener('click', async e => {
    const s = e.target.closest('[data-sort]');
    if (s) {
      const k = s.dataset.sort;
      if (st.sortKey === k) st.sortDir *= -1; else { st.sortKey = k; st.sortDir = k === 'date' || k === 'amount' ? -1 : 1; }
      renderModulePage(type, { table: true });
      return;
    }
    const d = e.target.closest('[data-del]');
    if (!d || !canDelete(type)) return;
    const rec = db[type].find(r => r.id === d.dataset.del);
    if (!(await askConfirm(`Delete this ${m.label}?`, `${rec ? fmtDate(rec.date) + ' · ' + money(rec.amount) + '. ' : ''}This can't be undone.`))) return;
    try {
      await api.remove(type, d.dataset.del);
      db[type] = db[type].filter(r => r.id !== d.dataset.del);
      toast(`${m.label[0].toUpperCase() + m.label.slice(1)} deleted`);
      renderModulePage(type);
    } catch (err) { toast('Could not delete. ' + err.message, true); }
  });
}

function renderModulePage(type, only = {}) {
  const m = MODULES[type], sec = $('#page-' + type), st = modState[type];
  const periodText = st.month ? monthLabel(st.month) : 'All time';
  const inPeriod = db[type].filter(r => !st.month || r.date.startsWith(st.month));
  const filtered = st.filter ? inPeriod.filter(r => (r[m.breakdownBy] || 'Other') === st.filter) : inPeriod;

  const del = canDelete(type);
  $('.mod-cta', sec).hidden = !canAdd(type);
  if (!only.table) {
    const total = sumAmount(filtered), isExp = m.kind === 'expense';
    const groups = groupBy(inPeriod, m.breakdownBy);
    const top = groups[0];
    const scope = st.filter ? `${periodText} · ${st.filter}` : periodText;
    $('[data-kpis]', sec).innerHTML =
      statHTML(`Total ${isExp ? 'expenses' : 'revenue'}`, total, 'money', scope, m.color) +
      statHTML('Records', filtered.length, 'int', scope, m.color) +
      statHTML('Average per record', filtered.length ? total / filtered.length : 0, 'money', scope, m.color) +
      statHTML(isExp ? 'Largest category' : 'Top earner', top ? esc(top[0]) : '—', null, top ? money(top[1]) : '', m.color);

    // over-time chart: days of the selected month, or months for "All time"
    let keys, kind;
    if (st.month) {
      kind = 'daily';
      const first = parseISO(st.month + '-01'), last = endOfMonth(first), today = parseISO(todayISO());
      keys = [];
      for (let d = first; d <= (last < today ? last : today); d = addDays(d, 1)) keys.push(toISO(d));
      if (!keys.length) keys = [toISO(first)];
    } else {
      kind = 'monthly';
      const dates = filtered.map(r => r.date).sort();
      keys = [];
      if (dates.length) for (let d = parseISO(dates[0].slice(0, 7) + '-01'); toISO(d) <= todayISO(); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) keys.push(toISO(d).slice(0, 7));
    }
    const sums = {};
    filtered.forEach(r => { const k = kind === 'daily' ? r.date : r.date.slice(0, 7); sums[k] = (sums[k] || 0) + Number(r.amount || 0); });
    $('[data-period]', sec).textContent = `${kind === 'daily' ? 'Per day' : 'Per month'} · ${scope}`;
    barChart($('[data-chart]', sec), keys.map(k => kind === 'daily' ? shortDate(k) : monthLabel(k)),
      [{ name: st.filter || (isExp ? 'Expenses' : 'Revenue'), color: st.filter ? catColor(type, st.filter) : m.color, values: keys.map(k => sums[k] || 0) }],
      { fullLabels: keys.map(k => kind === 'daily' ? fmtDate(k) : monthLabel(k)) });

    const gTotal = groups.reduce((s, [, v]) => s + v, 0);
    $('[data-breakdown]', sec).innerHTML = gTotal ? groups.map(([name, v]) => {
      const pct = (v / gTotal) * 100, c = catColor(type, name);
      return `<button type="button" class="bar-row ${st.filter === name ? 'active' : ''}" data-cat="${esc(name)}" style="--c:${c}">
        <div class="top"><span>${esc(name)} <span class="muted">· ${pct.toFixed(1)}%</span></span><b>${money(v)}</b></div>
        <div class="track"><div style="width:${pct}%"></div></div></button>`;
    }).join('') : '<p class="empty">No records in this period.</p>';

    $('[data-active-filter]', sec).innerHTML = st.filter
      ? `<span class="filter-chip" style="--c:${catColor(type, st.filter)}">Showing only <b>${esc(st.filter)}</b><button type="button" aria-label="Clear filter">✕</button></span>` : '';
    animateCounts($('[data-kpis]', sec));
  }

  // table
  let list = filtered;
  if (st.search) list = list.filter(r => m.columns.some(([k]) => String(r[k] ?? '').toLowerCase().includes(st.search)));
  const k = st.sortKey, dir = st.sortDir;
  list = [...list].sort((a, b) => {
    const x = a[k], y = b[k];
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'en', { numeric: true });
    return c * dir || byDateDesc(a, b);
  });
  const head = m.columns.map(([key, label, , num]) => `<th class="${num ? 'num' : ''}"><button type="button" class="sort ${k === key ? 'on' : ''}" data-sort="${key}">
      ${label}<i>${k === key ? (dir > 0 ? '▲' : '▼') : ''}</i></button></th>`).join('') + (del ? '<th aria-label="Delete"></th>' : '');
  const cell = (r, [key, , fmt, num]) => {
    if (fmt === 'tag') return `<td><span class="tag" style="--c:${catColor(type, r[key])}">${esc(r[key] ?? '—')}</span></td>`;
    if (fmt === 'by') return `<td class="by">${r.createdBy ? `${esc(r.createdBy)}<small>${esc(r.createdRole || '')}</small>` : '—'}</td>`;
    return `<td class="${num ? 'num' : ''}">${fmt ? fmt(r[key]) : esc(r[key] || '—')}</td>`;
  };
  const shown = list.slice(0, 300);
  const ncol = m.columns.length + (del ? 1 : 0);
  const body = shown.length ? shown.map(r => `<tr class="${st.fresh === r.id ? 'fresh' : ''}">${m.columns.map(c => cell(r, c)).join('')}
      ${del ? `<td><button class="del" type="button" data-del="${r.id}" title="Delete" aria-label="Delete record">✕</button></td>` : ''}</tr>`).join('')
    : `<tr><td colspan="${ncol}" class="empty">No records match. Try another month or clear the search.</td></tr>`;
  const more = list.length > 300 ? `<tr><td colspan="${ncol}" class="more">Showing 300 of ${list.length} records. Narrow the filter to see more.</td></tr>` : '';
  const ai = m.columns.findIndex(c => c[0] === 'amount'), rest = ncol - ai - 1;
  const foot = list.length ? `<tfoot><tr><td colspan="${ai}">Total · ${int(list.length)} records</td>
      <td class="num">${money(sumAmount(list))}</td>${rest > 0 ? `<td colspan="${rest}"></td>` : ''}</tr></tfoot>` : '';
  $('[data-table]', sec).innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}${more}</tbody>${foot}`;
  st.fresh = null;
}

/* --- Entry form in the drawer --- */
function fieldHTML(type, f) {
  const m = MODULES[type], id = `f-${type}-${f.name}`;
  if (f.type === 'select') {
    return `<fieldset class="chips"><legend>${f.label}</legend>${f.options.map((o, i) => {
      const sub = type === 'rooms' && f.name === 'roomType' ? `<small>${money(m.rates[o])} / night</small>` : '';
      return `<label class="chip-opt"><input type="radio" name="${f.name}" value="${esc(o)}" ${i === 0 ? 'checked' : ''}><span>${esc(o)}${sub}</span></label>`;
    }).join('')}</fieldset>`;
  }
  const attrs = [f.min != null ? `min="${f.min}"` : '', f.step ? `step="${f.step}"` : '', f.value != null ? `value="${f.value}"` : '',
    f.placeholder ? `placeholder="${esc(f.placeholder)}"` : '', f.required ? 'required' : '', f.type === 'number' ? 'inputmode="numeric"' : ''].join(' ');
  const input = `<input id="${id}" type="${f.type}" name="${f.name}" ${attrs}>`;
  if (f.stepper) return `<label for="${id}">${f.label}<div class="stepper"><button type="button" data-step="-1" aria-label="Decrease">−</button>${input}<button type="button" data-step="1" aria-label="Increase">+</button></div></label>`;
  return `<label for="${id}">${f.label}${input}</label>`;
}

function openEntryForm(type) {
  if (!canAdd(type)) return;
  const m = MODULES[type];
  const chips = m.fields.filter(f => f.type === 'select'), others = m.fields.filter(f => f.type !== 'select');
  // pair short inputs two per row
  const rows = [];
  for (let i = 0; i < others.length; i += 2) rows.push(`<div class="field-row">${others.slice(i, i + 2).map(f => fieldHTML(type, f)).join('')}</div>`);
  const body = openDrawer(`Floor ${FLOORS[type].code} · ${FLOORS[type].name}`, m.cta, `
    <form class="entry-form" novalidate>
      ${chips.map(f => fieldHTML(type, f)).join('')}
      ${rows.join('')}
      <div class="amount-preview"><div>Amount<small data-formula>${m.formula ? '' : 'Entered amount'}</small></div><strong data-preview>₹0</strong></div>
      <div class="form-actions">
        <button class="btn ghost" type="submit" data-again="1">Save &amp; add another</button>
        <button class="btn primary" type="submit">Save ${m.label}</button>
      </div>
    </form>`);
  const form = $('form', body);
  form.elements.date.value = todayISO();
  if (type === 'rooms') form.elements.rate.value = m.rates[form.elements.roomType.value];

  const read = () => {
    const rec = {};
    m.fields.forEach(f => {
      const v = String(form.elements.namedItem(f.name).value ?? '').trim();
      rec[f.name] = f.type === 'number' ? (v === '' ? NaN : Number(v)) : v;
    });
    return rec;
  };
  const refresh = () => {
    const r = read(), amt = m.amount(r);
    $('[data-preview]', form).textContent = money(isFinite(amt) ? amt : 0);
    if (m.formula) $('[data-formula]', form).textContent = m.formula({ ...r, rate: r.rate || 0, price: r.price || 0 });
  };
  form.addEventListener('change', e => {
    if (type === 'rooms' && e.target.name === 'roomType') form.elements.rate.value = m.rates[e.target.value];
    refresh();
  });
  form.addEventListener('input', refresh);
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-step]'); if (!b) return;
    const inp = $('input', b.parentElement);
    inp.value = Math.max(Number(inp.min || 0), (Number(inp.value) || 0) + Number(b.dataset.step));
    refresh();
  });
  // Saving to Supabase takes a moment; ignore extra clicks / Enter presses until it finishes,
  // otherwise the same entry is saved twice.
  let saving = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (saving) return;
    const again = e.submitter && e.submitter.dataset.again;
    const rec = read();
    for (const f of m.fields) {
      const v = rec[f.name];
      if (f.required && (v === '' || (f.type === 'number' && !isFinite(v)))) {
        toast(`Fill in "${f.label}" to save.`, true); form.elements.namedItem(f.name).focus(); return;
      }
      if (f.type === 'number' && isFinite(v) && f.min != null && v < f.min) {
        toast(`"${f.label}" must be at least ${f.min}.`, true); form.elements.namedItem(f.name).focus(); return;
      }
    }
    rec.amount = m.amount(rec);
    rec.createdBy = currentUser.name;
    rec.createdRole = ROLES[currentUser.role].label;
    const submitButtons = form.querySelectorAll('button[type=submit]');
    saving = true;
    submitButtons.forEach(b => (b.disabled = true));
    try {
      const saved = await api.create(type, rec);
      db[type].push(saved);
      if (modState[type]) modState[type].fresh = saved.id;
      toast(`${m.label[0].toUpperCase() + m.label.slice(1)} saved · ${money(saved.amount)}`);
      rerenderCurrent();
      if (again) {
        m.fields.filter(f => f.type === 'text').forEach(f => (form.elements.namedItem(f.name).value = ''));
        if (type !== 'rooms') m.fields.filter(f => f.name === 'amount' || f.name === 'price').forEach(f => (form.elements.namedItem(f.name).value = ''));
        refresh();
        form.querySelector('input[type=text]')?.focus();
      } else closeDrawer();
    } catch (err) { toast('Could not save. ' + err.message, true); }
    finally { saving = false; submitButtons.forEach(b => (b.disabled = false)); }
  });
  refresh();
  setTimeout(() => form.querySelector('input[type=text]')?.focus(), 320);
}

// "+ New …" — on a module page it opens that form; elsewhere a chooser of what this role may add.
function quickAdd() {
  const page = currentPage(), allowed = addableTypes();
  if (!allowed.length) return;
  if (MODULES[page] && canAdd(page)) { openEntryForm(page); return; }
  if (allowed.length === 1) { openEntryForm(allowed[0]); return; }
  const body = openDrawer('Front desk', 'What would you like to record?', `<div class="chooser">${allowed.map(t => { const m = MODULES[t]; return `
      <button type="button" class="choice" data-type="${t}" style="--c:${m.color}"><span class="code">${FLOORS[t].code}</span>
        <span><b>${m.cta}</b><small>${m.blurb}</small></span></button>`; }).join('')}</div>`);
  body.onclick = e => { const b = e.target.closest('[data-type]'); if (b) openEntryForm(b.dataset.type); };
}

/* ===================== 6b. Profit (Floor 5) ===================== */
const sim = { room: 0, food: 0, services: 0, expenses: 0 };
let profitTotals = null;

function profitPreset(name) {
  const now = new Date();
  if (name === 'thisMonth') return [startOfMonth(now), now];
  if (name === 'lastMonth') { const p = new Date(now.getFullYear(), now.getMonth() - 1, 1); return [p, endOfMonth(p)]; }
  if (name === 'last30') return [addDays(now, -29), now];
  return [new Date(now.getFullYear(), 0, 1), now];
}

function setupProfitPage() {
  const apply = preset => {
    const [a, b] = profitPreset(preset);
    $('#profitFrom').value = toISO(a); $('#profitTo').value = toISO(b);
    $$('#profitPresets button').forEach(x => x.classList.toggle('active', x.dataset.preset === preset));
    renderProfit();
  };
  $('#profitPresets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) apply(b.dataset.preset); });
  ['#profitFrom', '#profitTo'].forEach(s => $(s).addEventListener('change', () => {
    $$('#profitPresets button').forEach(x => x.classList.remove('active'));
    renderProfit();
  }));

  const rows = [['room', 'Room prices', 'var(--jade)'], ['food', 'Food prices', 'var(--amber)'],
    ['services', 'Service prices', 'var(--violet)'], ['expenses', 'Expenses', 'var(--coral)']];
  $('#simSliders').innerHTML = rows.map(([k, label]) => `<div class="sim-row">
      <label for="sim-${k}">${label}</label>
      <input type="range" id="sim-${k}" data-sim="${k}" min="-30" max="30" step="1" value="0">
      <output id="simv-${k}">0%</output></div>`).join('');
  $('#simSliders').addEventListener('input', e => {
    const k = e.target.dataset.sim; if (!k) return;
    sim[k] = Number(e.target.value);
    renderSim();
  });
  $('#simReset').addEventListener('click', () => {
    Object.keys(sim).forEach(k => { sim[k] = 0; $(`#sim-${k}`).value = 0; });
    renderSim();
  });
  apply('thisMonth');
}

function renderProfit() {
  const from = $('#profitFrom').value, to = $('#profitTo').value;
  if (from && to && from > to) { toast('"From" must be on or before "To".', true); return; }
  const t = profitTotals = totals(from, to);
  const margin = t.revenue ? (t.profit / t.revenue) * 100 : 0;
  const expRows = groupBy(db.expenses.filter(r => inRange(r, from, to)), 'category');
  const line = (name, v) => `<div class="f-line"><span>${esc(name)}</span><span class="dots"></span><span class="amt">${money(v)}</span></div>`;

  $('#folio').innerHTML = `
    <header>
      <div class="f-hotel">Revenue Management System</div>
      <div class="f-title">Profit folio</div>
      <div class="f-meta"><span>Period: ${from ? fmtDate(from) : '—'} – ${to ? fmtDate(to) : '—'}</span><span>Folio RMS-${(to || todayISO()).replace(/-/g, '').slice(0, 6)}</span></div>
    </header>
    <h4>Revenue</h4>
    ${line('Room revenue', t.room)}${line('Food revenue', t.food)}${line('Additional services', t.services)}
    <div class="f-line sub"><span>Total revenue</span><span class="dots"></span><span class="amt">${money(t.revenue)}</span></div>
    <h4>Less: expenses</h4>
    ${expRows.length ? expRows.map(([n, v]) => line(n, v)).join('') : '<div class="f-line"><span>No expenses in this period</span></div>'}
    <div class="f-line sub"><span>Total expenses</span><span class="dots"></span><span class="amt">−${money(t.expenses)}</span></div>
    <div class="f-total"><span>Net ${t.profit >= 0 ? 'profit' : 'loss'}</span><span class="amt">${money(t.profit)}</span></div>
    <div class="f-foot">Total revenue − Total expenses = Net profit · Margin ${margin.toFixed(1)}%</div>
    <div class="stamp ${t.profit >= 0 ? 'profit' : 'loss'}">${t.profit >= 0 ? 'PROFIT' : 'LOSS'}</div>`;

  $('#profitKpis').innerHTML =
    statHTML('Total revenue', t.revenue, 'money', 'Rooms + food + services', 'var(--jade)') +
    statHTML('Total expenses', t.expenses, 'money', `${expRows.length} categories`, 'var(--coral)') +
    statHTML('Profit margin', margin, 'pct', 'Net profit ÷ revenue', 'var(--sky)', margin >= 0 ? 'pos' : 'neg');
  animateCounts($('#profitKpis'));
  renderSim();
}

function renderSim() {
  const t = profitTotals; if (!t) return;
  Object.keys(sim).forEach(k => { $(`#simv-${k}`).textContent = (sim[k] > 0 ? '+' : '') + sim[k] + '%'; });
  const rev = t.room * (1 + sim.room / 100) + t.food * (1 + sim.food / 100) + t.services * (1 + sim.services / 100);
  const exp = t.expenses * (1 + sim.expenses / 100);
  const proj = rev - exp, diff = proj - t.profit;
  const scale = Math.max(Math.abs(t.profit), Math.abs(proj), 1);
  const bar = (label, v, c) => `<div class="sim-bar"><span class="muted">${label}</span>
    <div class="track"><div style="width:${(Math.abs(v) / scale) * 100}%;background:${v >= 0 ? c : 'var(--coral)'}"></div></div><b class="${v >= 0 ? '' : 'neg'}">${money(v)}</b></div>`;
  $('#simResult').innerHTML = `<div class="sim-out">
    <div class="sim-compare">${bar('Actual', t.profit, 'var(--muted)')}${bar('Projected', proj, 'var(--brass)')}</div>
    <p class="sim-delta">Projected profit would change by <strong class="${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : '−'}${money(Math.abs(diff))}</strong>
      ${t.profit ? `(${diff >= 0 ? '+' : ''}${((diff / Math.abs(t.profit)) * 100).toFixed(1)}%)` : ''}.
      <span class="muted">Projected revenue ${money(rev)} · expenses ${money(exp)}</span></p></div>`;
}

/* ===================== 6c. Reports (Floor 6) ===================== */
let reportType = 'daily';
let lastReport = [];
const hiddenRev = new Set(), hiddenCnt = new Set();

function setReportDefaults(type) {
  const now = new Date();
  const from = type === 'daily' ? addDays(now, -6)
    : type === 'weekly' ? startOfWeek(addDays(now, -7 * 7))
    : type === 'yearly' ? new Date(now.getFullYear() - 1, 0, 1)
    : new Date(now.getFullYear(), now.getMonth() - 5, 1);
  $('#repFrom').value = toISO(from);
  $('#repTo').value = toISO(now);
}
function setReportType(type) {
  reportType = type;
  $$('#reportType button').forEach(x => x.classList.toggle('active', x.dataset.type === type));
}

function setupReportsPage() {
  $('#reportType').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    setReportType(b.dataset.type);
    setReportDefaults(reportType);
    renderReports();
  });
  ['#repFrom', '#repTo'].forEach(s => $(s).addEventListener('change', renderReports));
  $('#exportCsv').addEventListener('click', exportCsv);
  $('#printReport').addEventListener('click', () => window.print());
  $('#heatmap').addEventListener('click', e => {
    const c = e.target.closest('[data-day]'); if (!c) return;
    const wk = startOfWeek(parseISO(c.dataset.day)), end = addDays(wk, 6), today = parseISO(todayISO());
    setReportType('daily');
    $('#repFrom').value = toISO(wk);
    $('#repTo').value = toISO(end > today ? today : end);
    renderReports();
    hideTip();
    $('#reportChart').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
    toast(`Showing the week of ${fmtDate(toISO(wk))}`);
  });
  setReportDefaults(reportType);
}

function renderHeatmap() {
  const today = parseISO(todayISO()), start = startOfWeek(addDays(today, -15 * 7));
  const rev = {}, prof = {};
  REVENUE_TYPES.forEach(t => db[t].forEach(r => { rev[r.date] = (rev[r.date] || 0) + Number(r.amount || 0); }));
  db.expenses.forEach(r => { prof[r.date] = (prof[r.date] || 0) - Number(r.amount || 0); });
  let max = 0, cells = '', months = '', lastMonth = -1, col = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) max = Math.max(max, rev[toISO(d)] || 0);
  for (let d = new Date(start), i = 0; i < 16 * 7; d = addDays(d, 1), i++) {
    const iso = toISO(d);
    if (i % 7 === 0) {
      if (d.getMonth() !== lastMonth) { months += `<span style="grid-column:${col + 1} / span 4">${d.toLocaleDateString('en-IN', { month: 'short' })}</span>`; lastMonth = d.getMonth(); }
      col++;
    }
    if (d > today) { cells += '<span class="heat-cell future"></span>'; continue; }
    const v = rev[iso] || 0, lvl = v && max ? Math.max(1, Math.ceil((v / max) * 4)) : 0;
    const tip = `<b>${fmtDate(iso)}</b>` + tipRows([['var(--jade)', 'Revenue', money(v)], ['var(--sky)', 'Profit', money(v + (prof[iso] || 0))]]);
    cells += `<button type="button" class="heat-cell l${lvl}" data-day="${iso}" data-tip="${esc(tip)}" aria-label="${fmtDate(iso)}: ${money(v)}"></button>`;
  }
  $('#heatmap').innerHTML = `<div class="heat">
      <div></div><div class="heat-months">${months}</div>
      <div class="heat-days"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span>Sun</span></div>
      <div class="heat-grid">${cells}</div></div>
    <div class="heat-scale">Less <span class="heat-cell"></span><span class="heat-cell l1"></span><span class="heat-cell l2"></span><span class="heat-cell l3"></span><span class="heat-cell l4"></span> More</div>`;
}

function renderReports() {
  const from = $('#repFrom').value, to = $('#repTo').value;
  if (!from || !to) return;
  if (from > to) { toast('"From" must be on or before "To".', true); return; }
  renderHeatmap();
  const rows = lastReport = buildReport(reportType, from, to);
  const name = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' }[reportType];
  const periodWord = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[reportType];
  const tot = rows.reduce((a, r) => {
    ['room', 'food', 'services', 'revenue', 'expenses', 'profit'].forEach(k => (a[k] += r[k])); return a;
  }, { room: 0, food: 0, services: 0, revenue: 0, expenses: 0, profit: 0 });
  const best = rows.reduce((b, r) => (!b || r.revenue > b.revenue ? r : b), null);

  $('#printTitle').textContent = `${name} Revenue Report · ${fmtDate(from)} – ${fmtDate(to)}`;
  $('#reportChartTitle').textContent = `${name} revenue, expenses & profit`;
  $('#reportKpis').innerHTML =
    statHTML('Total revenue', tot.revenue, 'money', `${rows.length} ${periodWord}${rows.length === 1 ? '' : 's'}`, 'var(--jade)') +
    statHTML('Total expenses', tot.expenses, 'money', '', 'var(--coral)') +
    statHTML('Net profit', tot.profit, 'money', tot.revenue ? `Margin ${((tot.profit / tot.revenue) * 100).toFixed(1)}%` : '', 'var(--sky)', tot.profit >= 0 ? 'pos' : 'neg') +
    statHTML(`Average revenue / ${periodWord}`, rows.length ? tot.revenue / rows.length : 0, 'money',
      best && best.revenue ? `Best: ${bucketLabel(best.key, reportType, true)}` : '', 'var(--brass)');
  animateCounts($('#reportKpis'));

  const allRev = [
    { name: 'Revenue', color: 'var(--jade)', values: rows.map(r => r.revenue) },
    { name: 'Expenses', color: 'var(--coral)', values: rows.map(r => r.expenses) },
    { name: 'Profit', color: 'var(--sky)', values: rows.map(r => r.profit) },
  ];
  const drawRev = () => {
    legendToggles($('#reportLegend'), allRev, hiddenRev, drawRev);
    barChart($('#reportChart'), rows.map(r => bucketLabel(r.key, reportType, true)), allRev.filter(s => !hiddenRev.has(s.name)),
      { fullLabels: rows.map(r => bucketLabel(r.key, reportType)) });
  };
  drawRev();

  $('#reportTable').innerHTML = `<thead><tr><th>Period</th><th class="num">Rooms</th><th class="num">Food</th>
    <th class="num">Services</th><th class="num">Total revenue</th><th class="num">Expenses</th><th class="num">Profit</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td>${bucketLabel(r.key, reportType)}</td>
      <td class="num">${money(r.room)}</td><td class="num">${money(r.food)}</td><td class="num">${money(r.services)}</td>
      <td class="num"><strong>${money(r.revenue)}</strong></td><td class="num">${money(r.expenses)}</td>
      <td class="num ${r.profit >= 0 ? 'pos' : 'neg'}">${money(r.profit)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td><td class="num">${money(tot.room)}</td><td class="num">${money(tot.food)}</td>
      <td class="num">${money(tot.services)}</td><td class="num">${money(tot.revenue)}</td><td class="num">${money(tot.expenses)}</td>
      <td class="num ${tot.profit >= 0 ? 'pos' : 'neg'}">${money(tot.profit)}</td></tr></tfoot>`;

  renderCountsReport(rows, name, periodWord);
}

function renderCountsReport(rows, name, periodWord) {
  const c = sumCounts(rows);
  const avg = v => (rows.length ? (v / rows.length).toFixed(1) : '0');
  const topService = SERVICE_TYPES.map(s => [s, c.serviceTypes[s]]).sort((a, b) => b[1] - a[1])[0];
  const topRoom = ROOM_TYPES.map(s => [s, c.roomTypes[s]]).sort((a, b) => b[1] - a[1])[0];

  $('#countKpis').innerHTML =
    statHTML('Rooms booked', c.bookings, 'int', `${int(c.nights)} room-nights · avg ${avg(c.bookings)} / ${periodWord}`, 'var(--jade)') +
    statHTML('Most booked room type', topRoom && topRoom[1] ? esc(topRoom[0]) : '—', null, topRoom && topRoom[1] ? `${int(topRoom[1])} bookings` : '', topRoom ? ROOM_COLORS[topRoom[0]] : 'var(--jade)') +
    statHTML('Food orders', c.foodOrders, 'int', `${int(c.foodItems)} items sold · avg ${avg(c.foodOrders)} / ${periodWord}`, 'var(--amber)') +
    statHTML('Services used', c.serviceCount, 'int', topService && topService[1] ? `Most used: ${esc(topService[0])} (${int(topService[1])})` : '', 'var(--violet)');
  animateCounts($('#countKpis'));

  $('#countChartTitle').textContent = `${name} bookings, orders & services`;
  const allCnt = [
    { name: 'Rooms booked', color: 'var(--jade)', values: rows.map(r => r.bookings) },
    { name: 'Food orders', color: 'var(--amber)', values: rows.map(r => r.foodOrders) },
    { name: 'Services used', color: 'var(--violet)', values: rows.map(r => r.serviceCount) },
  ];
  const countFmt = v => (Number.isInteger(v) ? int(v) : v.toFixed(1));
  const drawCnt = () => {
    legendToggles($('#countLegend'), allCnt, hiddenCnt, drawCnt);
    barChart($('#countChart'), rows.map(r => bucketLabel(r.key, reportType, true)), allCnt.filter(s => !hiddenCnt.has(s.name)),
      { axis: countFmt, tip: countFmt, fullLabels: rows.map(r => bucketLabel(r.key, reportType)) });
  };
  drawCnt();

  const cells = r => `<td class="num"><strong>${int(r.bookings)}</strong></td><td class="num">${int(r.nights)}</td>
    ${ROOM_TYPES.map(t => `<td class="num">${int(r.roomTypes[t])}</td>`).join('')}
    <td class="num"><strong>${int(r.foodOrders)}</strong></td><td class="num">${int(r.foodItems)}</td>
    ${SERVICE_TYPES.map(t => `<td class="num">${int(r.serviceTypes[t])}</td>`).join('')}
    <td class="num"><strong>${int(r.serviceCount)}</strong></td>`;
  $('#countTable').innerHTML = `<thead>
      <tr><th rowspan="2">Period</th><th colspan="${ROOM_TYPES.length + 2}" class="group">Rooms</th>
        <th colspan="2" class="group">Food</th><th colspan="${SERVICE_TYPES.length + 1}" class="group">Additional services</th></tr>
      <tr><th class="num">Booked</th><th class="num">Nights</th>${ROOM_TYPES.map(t => `<th class="num">${esc(t)}</th>`).join('')}
        <th class="num">Orders</th><th class="num">Items</th>${SERVICE_TYPES.map(t => `<th class="num">${esc(t)}</th>`).join('')}
        <th class="num">Total</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td>${bucketLabel(r.key, reportType)}</td>${cells(r)}</tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td>${cells(c)}</tr></tfoot>`;
}

// One CSV with both the revenue figures and the counts, plus a Total row.
function reportCsvLines() {
  const header = ['Period', 'Room Revenue', 'Food Revenue', 'Services Revenue', 'Total Revenue', 'Expenses', 'Profit',
    'Rooms Booked', 'Room-Nights', ...ROOM_TYPES.map(t => `${t} Rooms Booked`),
    'Food Orders', 'Food Items Sold', ...SERVICE_TYPES.map(t => `${t} (count)`), 'Total Services Used'];
  const line = (label, r) => [label, r.room, r.food, r.services, r.revenue, r.expenses, r.profit,
    r.bookings, r.nights, ...ROOM_TYPES.map(t => r.roomTypes[t]),
    r.foodOrders, r.foodItems, ...SERVICE_TYPES.map(t => r.serviceTypes[t]), r.serviceCount];
  const tot = sumCounts(lastReport);
  ['room', 'food', 'services', 'revenue', 'expenses', 'profit'].forEach(k => (tot[k] = lastReport.reduce((s, r) => s + r[k], 0)));
  return [header, ...lastReport.map(r => line(bucketLabel(r.key, reportType), r)), line('Total', tot)]
    .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
}

function exportCsv() {
  if (!lastReport.length) { toast('Nothing to export.', true); return; }
  const lines = reportCsvLines();
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${reportType}-report-${$('#repFrom').value}-to-${$('#repTo').value}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Report exported');
}

/* ===================== 6d. Users (Floor 7, admin only) ===================== */
function setupUsersPage() {
  $('#nuRoles').insertAdjacentHTML('beforeend', Object.entries(ROLES).map(([k, r], i) =>
    `<label class="chip-opt"><input type="radio" name="role" value="${k}" ${k === 'frontdesk' ? 'checked' : ''}><span>${r.label}<small>${r.who}</small></span></label>`).join(''));
  $('#userForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!canView('users')) return;
    const f = e.target, name = f.elements.name.value.trim(), username = f.elements.username.value.trim(), password = f.elements.password.value;
    if (!name) { toast('Enter the person\'s full name.', true); f.elements.name.focus(); return; }
    if (!/^[a-z0-9._-]{3,}$/i.test(username)) { toast('Username needs 3+ letters or numbers, no spaces.', true); f.elements.username.focus(); return; }
    if (password.length < 6) { toast('Password needs at least 6 characters.', true); f.elements.password.focus(); return; }
    try {
      const u = await api.addUser({ name, username, password, role: f.elements.role.value });
      toast(`${u.name} can now sign in as ${ROLES[u.role].label}`);
      f.reset();
      renderUsers();
    } catch (err) { toast(err.message, true); }
  });
  $('#usersTable').addEventListener('click', async e => {
    const b = e.target.closest('[data-del-user]'); if (!b) return;
    const users = await api.fetchUsers(), u = users.find(x => x.id === b.dataset.delUser);
    if (!u || !(await askConfirm(`Remove ${u.name}?`, `${u.name} will no longer be able to sign in.`, 'Remove'))) return;
    try {
      await api.removeUser(u.id);
      toast(`${u.name}'s account removed`);
      renderUsers();
    } catch (err) { toast(err.message, true); }
  });
}

async function renderUsers() {
  let users;
  try { users = await api.fetchUsers(); } catch (err) { toast('Could not load staff accounts. ' + err.message, true); return; }
  const admins = users.filter(u => u.role === 'admin').length;
  $('#usersTable').innerHTML = `<thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Floors</th><th aria-label="Remove"></th></tr></thead>
    <tbody>${users.map(u => { const r = ROLES[u.role] || { label: u.role, pages: [], color: 'var(--muted)' };
      const locked = u.id === currentUser.id || (u.role === 'admin' && admins <= 1);
      return `<tr><td><span class="who"><span class="avatar" style="--c:${r.color}">${initials(u.name)}</span>${esc(u.name)}${u.id === currentUser.id ? ' <span class="muted">(you)</span>' : ''}</span></td>
        <td><code>${esc(u.username)}</code></td><td><span class="tag" style="--c:${r.color}">${r.label}</span></td>
        <td class="muted">${r.pages.map(p => FLOORS[p].code).join(' · ')}</td>
        <td>${locked ? '' : `<button class="del" type="button" data-del-user="${u.id}" title="Remove account" aria-label="Remove ${esc(u.name)}">✕</button>`}</td></tr>`; }).join('')}</tbody>`;

  const cellFor = (r, p) => {
    if (!r.pages.includes(p)) return '<td class="perm none">—</td>';
    if (p === 'users') return '<td class="perm edit">Manage</td>';
    if (MODULES[p]) return r.add.includes(p) ? '<td class="perm edit">Edit</td>' : '<td class="perm view">View</td>';
    return '<td class="perm view">View</td>';
  };
  $('#permTable').innerHTML = `<thead><tr><th>Role</th>${FLOOR_ORDER.map(p => `<th>${FLOORS[p].code} · ${FLOORS[p].name}</th>`).join('')}</tr></thead>
    <tbody>${Object.values(ROLES).map(r => `<tr><td><span class="tag" style="--c:${r.color}">${r.label}</span> <span class="muted">${r.who}</span></td>
      ${FLOOR_ORDER.map(p => cellFor(r, p)).join('')}</tr>`).join('')}</tbody>`;
}

/* ===================== 6e. Login & session ===================== */
// Step 1: the user picks the role they work in. Step 2: they sign in, and the
// account must belong to that role.
const ROLE_ICONS = {
  admin: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  frontdesk: '<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 11V8M10 8h4"/>',
  accountant: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 12h1M14.5 12h1M8.5 16h1M14.5 16h1"/>',
};
const roleIcon = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${ROLE_ICONS[key] || ''}</svg>`;
let loginRole = null;

function renderRoleOptions() {
  $('#roleOptions').innerHTML = Object.entries(ROLES).map(([key, r]) => `
    <button type="button" class="role-opt" data-role="${key}" role="listitem" style="--c:${r.color}">
      <span class="role-icon">${roleIcon(key)}</span>
      <span class="role-text"><b>${r.label}</b><small>${r.who}</small>
        <span class="role-floors">${r.pages.map(p => `<i>${FLOORS[p].code} ${FLOORS[p].name}</i>`).join('')}</span></span>
      <span class="role-arrow" aria-hidden="true">→</span>
    </button>`).join('');
}

function showRoleStep() {
  loginRole = null;
  $('#stepSignin').hidden = true;
  $('#stepRole').hidden = false;
  $$('#loginSteps li').forEach((li, i) => li.classList.toggle('on', i === 0));
  setTimeout(() => $('.role-opt')?.focus(), 60);
}

function showSigninStep(key) {
  const r = ROLES[key]; if (!r) return;
  loginRole = key;
  $('#stepRole').hidden = true;
  $('#stepSignin').hidden = false;
  $$('#loginSteps li').forEach((li, i) => li.classList.toggle('on', i === 1));
  $('#chosenRole').innerHTML = `<span class="role-icon" style="--c:${r.color}">${roleIcon(key)}</span>
    <span><small>Signing in as</small><b>${r.label}</b><span class="muted">${r.who}</span></span>
    <button type="button" class="btn ghost small" id="changeRole">Change role</button>`;
  $('#loginBtn').textContent = `Sign in as ${r.label}`;
  $('#loginForm').reset();
  $('#loginError').textContent = '';
  const demo = DEMO_USERS.find(u => u.role === key);
  $('#loginUser').placeholder = demo ? `e.g. ${demo.username}` : 'Your username';
  $('#demoHint').innerHTML = demo
    ? `Demo account for this role: <code>${demo.username}</code> / <code>${demo.password}</code> <button type="button" class="link-btn" id="fillDemo">Fill in for me</button>`
    : '';
  setTimeout(() => $('#loginUser').focus(), 60);
}

function showLogin() {
  currentUser = null;
  db = emptyDb();
  document.documentElement.classList.add('logged-out');
  $('#login').hidden = false;
  closeDrawer();
  hideTip();
  document.title = 'Sign in · Revenue Management System';
  showRoleStep();
}

async function startSession(user, quiet = false) {
  currentUser = user;
  document.documentElement.classList.remove('logged-out');
  $('#login').hidden = true;
  const r = ROLES[user.role];
  $$('#nav a').forEach(a => { a.hidden = !canView(a.dataset.page); });
  $('#userChip').innerHTML = `<span class="avatar" style="--c:${r.color}">${initials(user.name)}</span><span class="uc-text"><b>${esc(user.name)}</b><small>${r.label}</small></span>`;
  $('#resetData').hidden = !r.reset;
  $('#addHint').hidden = !addableTypes().length;
  currentLevel = null;
  // Load this role's records from Supabase before showing a page.
  try { db = await api.fetchAll(user.role); } catch (err) { db = emptyDb(); toast('Could not load data: ' + err.message, true); }
  if (!currentUser || currentUser.id !== user.id) return; // signed out while loading
  if (!quiet) toast(`Signed in as ${user.name} · ${r.label}`);
  const h = location.hash.slice(1);
  if (PAGES[h] && canView(h)) route();
  else if (location.hash === '#' + r.pages[0]) route();
  else location.hash = r.pages[0];
}

function setupLogin() {
  renderRoleOptions();
  $('#roleOptions').addEventListener('click', e => {
    const b = e.target.closest('[data-role]'); if (b) showSigninStep(b.dataset.role);
  });
  $('#stepSignin').addEventListener('click', e => {
    if (e.target.closest('#changeRole')) showRoleStep();
    if (e.target.closest('#fillDemo')) {
      const demo = DEMO_USERS.find(u => u.role === loginRole);
      if (demo) { $('#loginUser').value = demo.username; $('#loginPass').value = demo.password; $('#loginBtn').focus(); }
    }
  });
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const u = $('#loginUser').value, p = $('#loginPass').value;
    if (!u.trim() || !p) { $('#loginError').textContent = 'Enter your username and password.'; return; }
    try {
      const user = await api.login(u, p);
      if (user.role !== loginRole) {
        await api.logout();
        $('#loginError').textContent = `This is a ${ROLES[user.role]?.label || user.role} account, not ${ROLES[loginRole].label}. Choose the right role, or use a ${ROLES[loginRole].label} account.`;
        return;
      }
      startSession(user);
    } catch (err) { $('#loginError').textContent = err.message; $('#loginPass').select(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !currentUser && !$('#stepSignin').hidden) showRoleStep();
  });
  $('#logoutBtn').addEventListener('click', async () => {
    const name = currentUser ? currentUser.name : '';
    showLogin();
    await api.logout();
    if (name) toast(`${name} signed out`);
  });
}

/* ===================== 7. Router + init ===================== */
const PAGES = {
  rooms: { title: 'Room Revenue', render: () => renderModulePage('rooms') },
  services: { title: 'Additional Services', render: () => renderModulePage('services') },
  expenses: { title: 'Expense Management', render: () => renderModulePage('expenses') },
  food: { title: 'Food Revenue', render: () => renderModulePage('food') },
  profit: { title: 'Profit Calculation', render: renderProfit },
  reports: { title: 'Revenue Reports', render: renderReports },
  users: { title: 'User Accounts', render: renderUsers },
};
// The page in the address bar, if this role may open it; otherwise the role's first floor.
const currentPage = () => {
  const h = location.hash.slice(1);
  return PAGES[h] && canView(h) ? h : (myRole().pages[0] || 'rooms');
};
const rerenderCurrent = () => { if (currentUser) PAGES[currentPage()].render(); };

let currentLevel = null;
function updateElevator(page) {
  const f = FLOORS[page], disp = $('#floorDisplay');
  const dir = currentLevel == null || f.level === currentLevel ? '' : f.level > currentLevel ? 'up' : 'down';
  disp.dataset.dir = dir;
  $('#floorCode').textContent = f.code;
  $('#floorName').textContent = f.name;
  disp.classList.remove('moving'); void disp.offsetWidth; if (dir) disp.classList.add('moving');
  clearTimeout(updateElevator._t);
  updateElevator._t = setTimeout(() => { disp.dataset.dir = ''; }, 1400);
  currentLevel = f.level;
}

function route() {
  if (!currentUser) return;
  const page = currentPage();
  $$('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
  $$('#nav a').forEach(a => { a.classList.toggle('active', a.dataset.page === page); a.setAttribute('aria-current', a.dataset.page === page ? 'page' : 'false'); });
  $('#pageTitle').textContent = PAGES[page].title;
  $('#pageEyebrow').textContent = FLOORS[page].eyebrow;
  const allowed = addableTypes();
  $('#quickAdd').hidden = !allowed.length;
  $('#quickAdd').textContent = MODULES[page] && canAdd(page) ? `+ ${MODULES[page].cta}` : allowed.length === 1 ? `+ ${MODULES[allowed[0]].cta}` : '+ New entry';
  document.title = `${PAGES[page].title} · Revenue Management System`;
  updateElevator(page);
  hideTip();
  closeDrawer();
  PAGES[page].render();
  window.scrollTo(0, 0);
}

async function init() {
  setupTheme();
  setupTooltips();
  $('#todayLabel').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  $('#quickAdd').addEventListener('click', quickAdd);
  $('#drawerClose').addEventListener('click', closeDrawer);
  $('#drawerBg').addEventListener('click', e => { if (e.target.id === 'drawerBg') closeDrawer(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawerOpen()) { closeDrawer(); return; }
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) || document.querySelector('.modal-bg');
    if (currentUser && !typing && !drawerOpen() && (e.key === 'n' || e.key === 'N') && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); quickAdd(); }
  });
  Object.keys(MODULES).forEach(buildModulePage);
  setupProfitPage();
  setupReportsPage();
  setupUsersPage();
  setupLogin();
  window.addEventListener('hashchange', route);
  let lastW = innerWidth, rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 40) { lastW = innerWidth; rerenderCurrent(); } }, 250);
  });
  // Stay signed in on reload (Supabase remembers the session); otherwise show the login screen.
  let saved = null;
  try { saved = await api.restoreSession(); } catch (err) { /* fall through to the login screen */ }
  if (saved) startSession(saved, true); else showLogin();
}

document.addEventListener('DOMContentLoaded', init);
