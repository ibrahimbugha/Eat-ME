'use strict';
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const os = require('os');

/* ---------- game economy rules (the server is the boss) ---------- */
// 25 foods: the 12 originals + falafel, shawarma, banana, pineapple, grapes, coconut, popcorn, fries, pretzel, chips, soda, milkshake, broccoli
const FOOD_PRICE = [0, 0, 0, 0, 500, 600, 650, 800, 900, 1050, 1250, 1450, 1650, 1950, 2250, 2600, 3000, 3500, 4050, 4750, 5500, 6400, 7400, 8600, 10000];
// 25 permanent upgrades (same list as PERM_INFO in public/index.html)
const PERMS = {
  dmg: { base: 150, max: 10 }, rate: { base: 160, max: 6 }, crit: { base: 140, max: 8 }, critd: { base: 170, max: 5 },
  cd: { base: 150, max: 10 }, boss: { base: 160, max: 5 }, big: { base: 130, max: 5 },
  hp: { base: 200, max: 3 }, inv: { base: 150, max: 4 }, roll: { base: 110, max: 5 }, lunch: { base: 700, max: 1 },
  left: { base: 140, max: 5 }, life: { base: 1200, max: 1 },
  coin: { base: 150, max: 10 }, start: { base: 120, max: 5 }, mag: { base: 90, max: 5 }, coupon: { base: 130, max: 5 },
  spd: { base: 140, max: 5 }, drop: { base: 120, max: 5 }, rev: { base: 100, max: 5 },
  // unlocked by finishing a chapter (ch)
  exec: { base: 220, max: 5, ch: 1 }, stkw: { base: 260, max: 4, ch: 2 }, regen: { base: 320, max: 3, ch: 3 }, guard: { base: 300, max: 5, ch: 4 }, fury: { base: 350, max: 5, ch: 5 }
};
// beating a chapter unlocks a food for free (Frank, Tito, Coco, Eggbert, Cleo)
const CH_FOOD = [null, 4, 5, 6, 7, 8];
const permCost = (k, lvl) => Math.round(PERMS[k].base * (1 + 0.6 * lvl));
// vending machine: one spin = 40% of the average price of the foods you still miss
const VEND = { share: 0.4, min: 300, allOwned: 500, jackpot: 0.04, token: 0.12, jackpotMul: 3, dupXp: 300 };
function vendPrice(d) {
  const miss = FOOD_PRICE.filter((p, i) => p > 0 && !d.un[i]);
  if (!miss.length) return VEND.allOwned;
  return Math.max(VEND.min, Math.round(miss.reduce((s, p) => s + p, 0) / miss.length * VEND.share / 10) * 10);
}
const rand01 = () => crypto.randomInt(1000000) / 1000000;
function vendRoll(d) {
  const price = vendPrice(d), roll = rand01();
  if (roll < VEND.jackpot) { const coins = price * VEND.jackpotMul; d.bank += coins; return { type: 'coins', coins, price }; }
  if (roll < VEND.jackpot + VEND.token) {
    const ks = Object.keys(PERMS).filter(k => (d.perm[k] || 0) < PERMS[k].max && !(PERMS[k].ch && (d.chap || 0) < PERMS[k].ch));
    if (ks.length) { const k = ks[crypto.randomInt(ks.length)]; d.perm[k] = (d.perm[k] || 0) + 1; return { type: 'perm', key: k, lvl: d.perm[k], price }; }
  }
  // cheaper foods come out more often (weight = 1 / sqrt(price))
  const pool = FOOD_PRICE.map((p, i) => i).filter(i => FOOD_PRICE[i] > 0);
  const w = pool.map(i => 1 / Math.sqrt(FOOD_PRICE[i])), tot = w.reduce((s, x) => s + x, 0);
  let r = rand01() * tot, fi = pool[pool.length - 1];
  for (let k = 0; k < pool.length; k++) { r -= w[k]; if (r <= 0) { fi = pool[k]; break; } }
  if (!d.un[fi]) { d.un[fi] = 1; return { type: 'food', food: fi, isNew: true, price }; }
  const key = String(fi); d.xp[key] = (d.xp[key] || 0) + VEND.dupXp;
  return { type: 'food', food: fi, isNew: false, xp: VEND.dupXp, price };
}
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const today = (d = new Date()) => d.toISOString().slice(0, 10);
const yesterday = () => today(new Date(Date.now() - 864e5));

/* ---------- storage: Postgres on Render, memory when testing locally ---------- */
function newData() {
  return { bank: 0, un: FOOD_PRICE.map(p => (p === 0 ? 1 : 0)), perm: {}, xp: {}, ach: [], lastDaily: '', streak: 0, lastRun: 0, chap: 0 };
}
let store;
// NEON_URL (the new free Postgres: Supabase, use its "Session pooler" address) wins over DATABASE_URL (the old Render database, free until 2026-12-27).
// On the first start with NEON_URL, every account is copied from the old database if the new one is still empty.
// The copy is all or nothing. If it fails, the game keeps using the old database and tries again at the next start.
const DB_URL = process.env.NEON_URL || process.env.DATABASE_URL;
/* The accounts live in our own Supabase project (free). There is no password anywhere: this server signs every request with a key made from JWT_SECRET,
   and the function there (supabase/functions/accounts) knows only the public half and does only the six things below. See docs/DATABASE.md */
const ACCOUNTS_URL = process.env.ACCOUNTS_URL || (process.env.RENDER && !process.env.NEON_URL ? 'https://ijdvctontetoxuhxhbgj.supabase.co/functions/v1/accounts' : '');
const signKey = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), crypto.createHmac('sha256', SECRET).update('accounts-key-v1').digest()]), format: 'der', type: 'pkcs8' });
const signPub = crypto.createPublicKey(signKey).export({ format: 'der', type: 'spki' }).toString('base64');
async function ask(op, body = {}) {
  let err;
  for (let t = 0; t < 4; t++) {
    if (t) await new Promise(r => setTimeout(r, 300 * 3 ** (t - 1)));
    const text = JSON.stringify({ op, ...body }), time = String(Date.now());
    try {
      const r = await fetch(ACCOUNTS_URL, { method: 'POST', headers: { 'content-type': 'application/json', 'x-time': time, 'x-sign': crypto.sign(null, Buffer.from(time + '.' + text), signKey).toString('base64') }, body: text, signal: AbortSignal.timeout(12000) });
      const o = await r.json().catch(() => ({}));
      if (r.ok) return o;
      err = new Error('accounts ' + op + ': ' + r.status + ' ' + (o.error || '')); if (r.status < 500) break;
    } catch (e) { err = new Error('accounts ' + op + ': ' + e.message); }
  }
  throw err;
}
/* one change after the other for the same account, so two quick clicks cannot overwrite each other */
const busy = new Map();
async function inTurn(id, fn) {
  const before = busy.get(id) || Promise.resolve(); let done; const me = new Promise(r => { done = r; }); busy.set(id, me);
  await before; try { return await fn(); } finally { done(); if (busy.get(id) === me) busy.delete(id); }
}
const webStore = {
  async init() {
    let n;
    try { n = (await ask('count')).n; } catch (e) { console.error('DATABASE: the account store does not answer yet:', e.message); n = -1; }
    if (process.env.DATABASE_URL && n < 1) {      // first start: bring every account over from the old database, all or nothing
      const { Pool } = require('pg'), old = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : false, max: 5, connectionTimeoutMillis: 15000 });
      try {
        if ((await old.query("SELECT to_regclass('moved_accounts') AS t")).rows[0].t) { await old.end().catch(() => {}); console.log('DATABASE: the accounts moved already, waiting for the account store'); return true; }
        const rows = (await old.query('SELECT id,username,pass,data,best,wins,created FROM users ORDER BY id')).rows;
        if (n < 0) throw new Error('waiting for the new store');
        const got = (await ask('import', { rows })).n; if (got !== rows.length) throw new Error('only ' + got + ' of ' + rows.length + ' arrived');
        await old.query('CREATE TABLE IF NOT EXISTS moved_accounts(at TIMESTAMPTZ DEFAULT now())').catch(() => {});      // never go back after this
        console.log('MIGRATION: copied ' + rows.length + ' accounts to the new store'); await old.end().catch(() => {});
      } catch (e) { console.error('MIGRATION: not done:', e.message); await old.end().catch(() => {}); return false; }
    }
    console.log('DATABASE: using the account store' + (n > 0 ? ' (' + n + ' accounts)' : '')); return true;
  },
  async byName(n) { return (await ask('byName', { name: n.toLowerCase() })).user; },
  async create(n, pass) { return (await ask('create', { name: n.toLowerCase(), pass, data: newData() })).user; },
  mutate(id, fn) {
    return inTurn(id, async () => {
      for (let t = 0; t < 6; t++) {
        const u = (await ask('get', { id })).user; if (!u) return null;
        const old = J([u.data, u.best, u.wins]), out = fn(u);
        if (J([u.data, u.best, u.wins]) === old || (await ask('put', { id, ver: u.ver, data: u.data, best: u.best, wins: u.wins })).ok) return { user: u, out };
      }
      throw new Error('account ' + id + ' is changed by somebody else all the time');
    });
  },
  async top(n) { return (await ask('top', { n })).rows; }
};
if (DB_URL) {
  const { Pool } = require('pg');
  const neon = !!process.env.NEON_URL;
  let pool = new Pool({ connectionString: DB_URL, ssl: neon || process.env.PGSSL === '1' ? { rejectUnauthorized: false } : false, max: 5 });
  store = {
    async init() {
      let using = neon ? 'new' : 'Render';
      await pool.query(`CREATE TABLE IF NOT EXISTS users(
        id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, pass TEXT NOT NULL,
        data JSONB NOT NULL, best INT NOT NULL DEFAULT 0, wins INT NOT NULL DEFAULT 0,
        created TIMESTAMPTZ NOT NULL DEFAULT now())`);
      // Supabase offers its public tables over the web: nobody but this server may read the accounts
      if (neon) await pool.query('ALTER TABLE users ENABLE ROW LEVEL SECURITY');
      if (neon && process.env.DATABASE_URL && process.env.DATABASE_URL !== DB_URL) {
        const have = (await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n;
        if (have === 0) {
          const old = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : false, max: 5 });
          let rows;
          try { rows = (await old.query('SELECT id,username,pass,data,best,wins,created FROM users ORDER BY id')).rows; }
          catch (e) { await old.end().catch(() => {}); throw new Error('MIGRATION: the new database is empty and the old one does not answer (' + e.message + '). Not starting, so no account looks lost. If the old one is really gone, remove DATABASE_URL.'); }
          if (rows) {
            const c = await pool.connect(); let ok = false;
            try {
              await c.query('BEGIN');
              for (const u of rows) await c.query('INSERT INTO users(id,username,pass,data,best,wins,created) VALUES($1,$2,$3,$4,$5,$6,$7)', [u.id, u.username, u.pass, u.data, u.best, u.wins, u.created]);
              await c.query("SELECT setval(pg_get_serial_sequence('users','id'), GREATEST((SELECT COALESCE(MAX(id),0) FROM users),1))");
              await c.query('COMMIT'); ok = true;
              console.log('MIGRATION: copied ' + rows.length + ' accounts to the new database');
            } catch (e) { await c.query('ROLLBACK').catch(() => {}); console.error('MIGRATION: copy failed, staying on the old database:', e.message); } finally { c.release(); }
            if (!ok) { await pool.end().catch(() => {}); pool = old; using = 'old Render'; } else await old.end();
          }
        } else console.log('MIGRATION: the new database already has ' + have + ' accounts, nothing copied');
      }
      console.log('DATABASE: using the ' + using + ' Postgres');
    },
    async byName(n) { const r = await pool.query('SELECT * FROM users WHERE username=$1', [n.toLowerCase()]); return r.rows[0] || null; },
    async create(n, pass) {
      try { const r = await pool.query('INSERT INTO users(username,pass,data) VALUES($1,$2,$3) RETURNING *', [n.toLowerCase(), pass, newData()]); return r.rows[0]; }
      catch (e) { if (e.code === '23505') return null; throw e; }
    },
    async mutate(id, fn) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await c.query('SELECT * FROM users WHERE id=$1 FOR UPDATE', [id]);
        const u = r.rows[0]; if (!u) { await c.query('ROLLBACK'); return null; }
        const out = fn(u);
        await c.query('UPDATE users SET data=$2,best=$3,wins=$4 WHERE id=$1', [id, u.data, u.best, u.wins]);
        await c.query('COMMIT');
        return { user: u, out };
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
    },
    async top(n) { const r = await pool.query('SELECT username,best,wins FROM users WHERE best>0 ORDER BY best DESC, wins DESC LIMIT $1', [n]); return r.rows; }
  };
} else {
  const users = new Map(); let seq = 1;
  store = {
    async init() {},
    async byName(n) { return [...users.values()].find(u => u.username === n.toLowerCase()) || null; },
    async create(n, pass) { if (await this.byName(n)) return null; const u = { id: seq++, username: n.toLowerCase(), pass, data: newData(), best: 0, wins: 0 }; users.set(u.id, u); return u; },
    async mutate(id, fn) { const u = users.get(id); if (!u) return null; return { user: u, out: fn(u) }; },
    async top(n) { return [...users.values()].filter(u => u.best > 0).sort((a, b) => b.best - a.best || b.wins - a.wins).slice(0, n).map(u => ({ username: u.username, best: u.best, wins: u.wins })); }
  };
}

/* ---------- passwords and tokens (built-in crypto, no extra packages) ---------- */
function hashPass(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex'); }
function checkPass(pw, stored) {
  const [salt, h] = stored.split(':');
  const a = Buffer.from(crypto.scryptSync(pw, salt, 32).toString('hex')), b = Buffer.from(h);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const b64 = s => Buffer.from(s).toString('base64url');
function sign(id) { const p = b64(JSON.stringify({ id, exp: Date.now() + 30 * 864e5 })); return p + '.' + crypto.createHmac('sha256', SECRET).update(p).digest('base64url'); }
function verify(t) {
  if (!t || !t.includes('.')) return null;
  const [p, s] = t.split('.');
  const good = crypto.createHmac('sha256', SECRET).update(p).digest('base64url');
  if (s.length !== good.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(good))) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url').toString()); return o.exp > Date.now() ? o.id : null; } catch (e) { return null; }
}

/* ---------- profile the game receives ---------- */
function dailyReward(d) { const streak = d.lastDaily === yesterday() ? d.streak + 1 : 1; return { streak, reward: 50 + 25 * Math.min(streak - 1, 8) }; }
function profile(u) {
  const d = u.data, costs = {};
  for (const k of Object.keys(PERMS)) costs[k] = permCost(k, d.perm[k] || 0);
  const ready = d.lastDaily !== today();
  for (let i = 0; i < FOOD_PRICE.length; i++) if (d.un[i] === undefined || d.un[i] === null) d.un[i] = FOOD_PRICE[i] === 0 ? 1 : 0; // older accounts had 12 foods
  return { username: u.username, ach: d.ach || [], bank: d.bank, un: d.un, perm: d.perm, xp: d.xp, best: u.best, wins: u.wins, chap: d.chap || 0, streak: d.streak, dailyReady: ready, dailyReward: ready ? dailyReward(d).reward : 0, costs, prices: FOOD_PRICE, vendPrice: vendPrice(d) };
}

/* ---------- web server ---------- */
const PORT = process.env.PORT || 3000;
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' }); next(); });
app.use(express.json({ limit: '20kb' }));
app.use((req, res, next) => {
  res.set({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
const hits = new Map();
function limit(max, ms) {
  return (req, res, next) => {
    const k = req.ip + req.path, now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms);
    if (a.length >= max) return res.status(429).json({ error: 'Too many tries. Wait a minute.' });
    a.push(now); hits.set(k, a); next();
  };
}
setInterval(() => { const now = Date.now(); for (const [k, a] of hits) if (!a.some(t => now - t < 120000)) hits.delete(k); }, 60000).unref();

const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'Server error' }); });
const auth = fn => wrap(async (req, res) => {
  const id = verify((req.headers.authorization || '').replace('Bearer ', ''));
  if (!id) return res.status(401).json({ error: 'Please log in again' });
  await fn(req, res, id);
});
const validName = n => typeof n === 'string' && /^[A-Za-z0-9_]{3,16}$/.test(n);
const validPass = p => typeof p === 'string' && p.length >= 6 && p.length <= 64;

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/key', (req, res) => res.json({ key: signPub }));      // the public half: anybody may see it
/* playing at home without internet: this computer is the server, the others open its address */
const LAN = !process.env.RENDER && !DB_URL;
function homeAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push({ ip: a.address, odd: /vpn|proton|tun|tap|wintun|wireguard|virtual|vethernet|docker|wsl|tailscale/i.test(name) || !/^(192\.168|172\.(1[6-9]|2\d|3[01])|10)\./.test(a.address) });
  return out.sort((a, b) => a.odd - b.odd).filter((a, i, l) => !a.odd || l.every(x => x.odd)).map(a => a.ip);
}
app.get('/api/net', (req, res) => res.json(LAN ? { lan: true, port: +PORT, ips: homeAddresses() } : { lan: false }));

app.post('/api/register', limit(8, 60000), wrap(async (req, res) => {
  const { username, password } = req.body || {};
  if (!validName(username)) return res.status(400).json({ error: 'Username: 3 to 16 letters, numbers or _' });
  if (!validPass(password)) return res.status(400).json({ error: 'Password: 6 to 64 characters' });
  const u = await store.create(username, hashPass(password));
  if (!u) return res.status(409).json({ error: 'That username is taken' });
  res.json({ token: sign(u.id), profile: profile(u) });
}));

app.post('/api/login', limit(12, 60000), wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const u = typeof username === 'string' && typeof password === 'string' ? await store.byName(username) : null;
  if (!u || !checkPass(password, u.pass)) return res.status(401).json({ error: 'Wrong username or password' });
  res.json({ token: sign(u.id), profile: profile(u) });
}));

app.get('/api/me', auth(async (req, res, id) => {
  const r = await store.mutate(id, u => u);
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  res.json({ profile: profile(r.user) });
}));

app.post('/api/run', limit(20, 60000), auth(async (req, res, id) => {
  const b = req.body || {};
  const wave = Math.max(0, Math.min(60, Math.floor(+b.wave || 0)));
  const kills = Math.max(0, Math.min(2000, Math.floor(+b.kills || 0)));
  const secs = Math.max(0, Math.min(7200, Math.floor(+b.secs || 0)));
  const chapter = Math.max(0, Math.min(5, Math.floor(+b.chapter || 0)));
  const won = !!b.won && b.mode === 'story' && wave >= (chapter === 0 ? 3 : 20);
  const prog = b.mode === 'story' ? (chapter >= 1 ? (chapter - 1) * 20 + wave : 0) : wave;
  const foods = Array.isArray(b.foods) ? [...new Set(b.foods.map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < FOOD_PRICE.length))].slice(0, 2) : [];
  const r = await store.mutate(id, u => {
    const d = u.data, now = Date.now();
    if (now - (d.lastRun || 0) < 15000) return { err: 'Slow down: runs can only be saved every 15 seconds' };
    if (wave < 1 || secs < wave * 6) return { err: 'That run was too short to count' };
    let food = -1;
    const chapWon = won && chapter >= 1 && chapter <= (d.chap || 0) + 1;
    if (chapWon) { d.chap = Math.max(d.chap || 0, chapter); const f = CH_FOOD[chapter]; if (!d.un[f]) { d.un[f] = 1; food = f; } }
    const chalWon = b.mode === 'challenge' && !!b.won && secs >= 60;
    const gain = Math.max(0, Math.min(Math.floor(+b.coins || 0), wave * 210 + 300 + (chalWon ? 1200 : 0), secs * 15 + 100 + (chalWon ? 600 : 0))) + (chapWon ? 200 : 0);
    d.bank += gain; d.lastRun = now;
    const xp = Math.min(400, kills + wave * 5);
    for (const fi of foods) { if (!d.un[fi]) continue; const key = String(fi); d.xp[key] = (d.xp[key] || 0) + xp; }
    u.best = Math.max(u.best, Math.min(100, prog)); if (chapWon && chapter === 5) u.wins += 1;
    return { gain, xp, food };
  });
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  if (r.out.err) return res.status(400).json({ error: r.out.err });
  res.json({ gain: r.out.gain, xp: r.out.xp, food: r.out.food, profile: profile(r.user) });
}));

app.post('/api/unlock', auth(async (req, res, id) => {
  const fi = Number((req.body || {}).food);
  if (!Number.isInteger(fi) || fi < 0 || fi >= FOOD_PRICE.length) return res.status(400).json({ error: 'Unknown food' });
  const r = await store.mutate(id, u => {
    const d = u.data;
    if (d.un[fi]) return { err: 'Already unlocked' };
    if (d.bank < FOOD_PRICE[fi]) return { err: 'Not enough coins' };
    d.bank -= FOOD_PRICE[fi]; d.un[fi] = 1; return {};
  });
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  if (r.out.err) return res.status(400).json({ error: r.out.err });
  res.json({ profile: profile(r.user) });
}));

app.post('/api/vend', limit(40, 60000), auth(async (req, res, id) => {
  const r = await store.mutate(id, u => {
    const d = u.data;
    if (d.bank < vendPrice(d)) return { err: 'Not enough coins' };
    d.bank -= vendPrice(d);
    return vendRoll(d);
  });
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  if (r.out.err) return res.status(400).json({ error: r.out.err });
  res.json({ prize: r.out, profile: profile(r.user) });
}));

app.post('/api/perm', auth(async (req, res, id) => {
  const k = (req.body || {}).key;
  if (!Object.prototype.hasOwnProperty.call(PERMS, k)) return res.status(400).json({ error: 'Unknown upgrade' });
  const r = await store.mutate(id, u => {
    const d = u.data, lvl = d.perm[k] || 0;
    if (lvl >= PERMS[k].max) return { err: 'Already maxed' };
    if (PERMS[k].ch && (d.chap || 0) < PERMS[k].ch) return { err: 'Beat chapter ' + PERMS[k].ch + ' first' };
    const c = permCost(k, lvl);
    if (d.bank < c) return { err: 'Not enough coins' };
    d.bank -= c; d.perm[k] = lvl + 1; return {};
  });
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  if (r.out.err) return res.status(400).json({ error: r.out.err });
  res.json({ profile: profile(r.user) });
}));

app.post('/api/daily', auth(async (req, res, id) => {
  const r = await store.mutate(id, u => {
    const d = u.data;
    if (d.lastDaily === today()) return { err: 'Already claimed today. Come back tomorrow!' };
    const { streak, reward } = dailyReward(d);
    d.bank += reward; d.streak = streak; d.lastDaily = today();
    return { reward, streak };
  });
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  if (r.out.err) return res.status(400).json({ error: r.out.err });
  res.json({ reward: r.out.reward, streak: r.out.streak, profile: profile(r.user) });
}));

const ACH_IDS = ['first_win', 'flawless', 'boss', 'combo20', 'coop', 'rich', 'half', 'all', 'lvl5', 'wave10', 'tasty', 'daily', 'tut', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'stars3', 'chal_jungle', 'chal_sea'];
app.post('/api/ach', limit(30, 60000), auth(async (req, res, id) => {
  const ids = Array.isArray((req.body || {}).ids) ? req.body.ids.filter(i => ACH_IDS.includes(i)).slice(0, 20) : [];
  const r = await store.mutate(id, u => { const d = u.data; d.ach = [...new Set([...(d.ach || []), ...ids])]; return {}; });
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  res.json({ profile: profile(r.user) });
}));

/* secret bank: only the owner knows the password (only a scrambled copy is stored here) */
const ADMIN_HASH = process.env.ADMIN_HASH || '3f2697a0b858f9f4e5fa075561479591:fbfb75d1d822aca9898e20e5d9f97b698ff3490302ab6a2b4914b807e7f71cc0';
app.post('/api/admin/coins', limit(5, 60000), auth(async (req, res, id) => {
  const b = req.body || {};
  if (typeof b.pass !== 'string' || b.pass.length > 64 || !checkPass(b.pass, ADMIN_HASH)) return res.status(403).json({ error: 'Wrong password' });
  const amount = Math.floor(+b.amount || 0);
  if (!(amount >= 1 && amount <= 1000000)) return res.status(400).json({ error: 'Amount: 1 to 1000000' });
  const r = await store.mutate(id, u => { u.data.bank += amount; return {}; });
  if (!r) return res.status(401).json({ error: 'Please log in again' });
  console.log('ADMIN: +' + amount + ' coins to ' + r.user.username);
  res.json({ amount, profile: profile(r.user) });
}));

app.get('/api/leaderboard', wrap(async (req, res) => { res.json({ rows: await store.top(10) }); }));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
// serve game files gzipped from memory (the page is ~250KB, gzip makes it ~60KB)
const PUB = path.join(__dirname, 'public'), gz = new Map();
const TYPES = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain' };
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const p = req.path === '/' ? '/index.html' : req.path, ext = path.extname(p);
  if (!TYPES[ext] || !/gzip/.test(req.headers['accept-encoding'] || '')) return next();
  const f = path.join(PUB, path.normalize(p));
  if (!f.startsWith(PUB + path.sep)) return next();
  let c = gz.get(f);
  if (!c) { if (!fs.existsSync(f)) return next(); const raw = fs.readFileSync(f); c = { buf: zlib.gzipSync(raw, { level: 9 }), tag: '"' + crypto.createHash('md5').update(raw).digest('hex').slice(0, 16) + '"' }; gz.set(f, c); }
  if (req.headers['if-none-match'] === c.tag) return res.status(304).end();
  res.set({ ETag: c.tag, 'Content-Encoding': 'gzip', 'Content-Type': TYPES[ext], Vary: 'Accept-Encoding', 'Cache-Control': ext === '.html' || p.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600' });
  res.send(c.buf);
});
// the big screen says "open .../pad": send that short address to the controller page (keeps ?c=CODE)
app.get('/pad', (req, res) => res.redirect('/pad.html' + req.originalUrl.slice(req.path.length)));
app.use(express.static(PUB, { maxAge: '1h' }));

/* ---------- online play: tiny WebSocket rooms (no extra packages) ----------
   The host's browser runs the game. This server only pairs two players with a 4-letter code
   and passes their messages along. */
const rooms = new Map();
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() { for (let t = 0; t < 50; t++) { let c = ''; for (let i = 0; i < 4; i++) c += CODE_ABC[crypto.randomInt(CODE_ABC.length)]; if (!rooms.has(c)) return c; } return null; }
function wsSend(c, str) {
  if (!c || c.closed) return;
  const p = Buffer.from(str), n = p.length;
  let h;
  if (n < 126) h = Buffer.from([0x81, n]);
  else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(n, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  try { c.socket.write(Buffer.concat([h, p])); } catch (e) { /* closed */ }
}
function wsCtrl(c, op, data) { try { const d = data || Buffer.alloc(0); c.socket.write(Buffer.concat([Buffer.from([0x80 | op, d.length]), d])); } catch (e) { /* closed */ } }
const J = o => JSON.stringify(o);
/* a room = one host + up to 3 other devices. Each device can have several players (4 players in all, the host counts them). */
const MAX_GUESTS = 3, NET_V = 2;
const guestsOn = r => [...r.gs.values()].filter(g => g.c);
function leaveRoom(c, why) {
  const r = c.room && rooms.get(c.room); c.room = null; if (!r) return;
  if (c.role === 'h') { if (r.h !== c) return; r.h = null; for (const g of guestsOn(r)) wsSend(g.c, J({ t: 'peer', on: 0, why: why || '' })); }
  else { const g = r.gs.get(c.gid); if (!g || g.c !== c) return; g.c = null; if (why === 'left') r.gs.delete(c.gid); if (r.h) wsSend(r.h, J({ t: 'peer', on: 0, id: c.gid, why: why || '' })); }
  if (!r.h && !guestsOn(r).length) { clearTimeout(r.timer); r.timer = setTimeout(() => { const x = rooms.get(r.code); if (x && !x.h && !guestsOn(x).length) rooms.delete(r.code); }, 120000); }
}
/* phones as controllers: the big screen opens a pad room, phones join with its code and send their buttons */
const padRooms = new Map();
function padLeave(c) {
  if (c.padHost) { const r = padRooms.get(c.padHost); if (r && r.h === c) { for (const ph of r.pads.values()) { wsSend(ph, J({ t: 'padgone', e: 'The game closed' })); ph.pad = null; } padRooms.delete(c.padHost); } c.padHost = null; }
  if (c.pad) { const r = padRooms.get(c.pad); if (r) { r.pads.delete(c.pid); if (r.h) wsSend(r.h, J({ t: 'padout', id: c.pid })); } c.pad = null; }
}
function onMsg(c, str) {
  // rate limit: plenty for a host that sends to 3 devices one by one
  const now = Date.now(); if (now - c.win > 1000) { c.win = now; c.n = 0; } if (++c.n > 150) return;
  if (str.startsWith('{"t":"m",')) {
    const r = c.room && rooms.get(c.room); if (!r) return;
    if (c.role === 'g') { if (r.h) wsSend(r.h, '{"t":"m","id":' + c.gid + ',' + str.slice(9)); return; }
    const to = /^"to":(\d+),/.exec(str.slice(9, 24));
    if (to) { const g = r.gs.get(+to[1]); if (g && g.c) wsSend(g.c, str); } else for (const g of guestsOn(r)) wsSend(g.c, str);
    return;
  }
  if (str.startsWith('{"t":"pi"')) { const r = c.pad && padRooms.get(c.pad); if (r && r.h && str.length < 120) wsSend(r.h, '{"t":"pi","id":' + c.pid + str.slice(9)); return; }
  let m; try { m = JSON.parse(str); } catch (e) { return; }
  if (m.t === 'ping') return wsSend(c, J({ t: 'pong', n: m.n }));
  if (m.t === 'padhost') {
    padLeave(c); if (padRooms.size > 2000) return wsSend(c, J({ t: 'err', e: 'Server is full' }));
    let code = null; for (let t = 0; t < 50 && !code; t++) { let k = ''; for (let i = 0; i < 4; i++) k += CODE_ABC[crypto.randomInt(CODE_ABC.length)]; if (!padRooms.has(k) && !rooms.has(k)) code = k; }
    if (!code) return wsSend(c, J({ t: 'err', e: 'Try again' }));
    padRooms.set(code, { h: c, pads: new Map(), n: 0 }); c.padHost = code;
    return wsSend(c, J({ t: 'padroom', code }));
  }
  if (m.t === 'padjoin') {
    const code = String(m.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), r = padRooms.get(code);
    if (!r || !r.h) return wsSend(c, J({ t: 'err', e: 'No game with that code' }));
    if (r.pads.size >= 4) return wsSend(c, J({ t: 'err', e: 'That game already has 4 phones' }));
    padLeave(c); const id = ++r.n; r.pads.set(id, c); c.pad = code; c.pid = id;
    const name = String(m.name || 'Phone').replace(/[<>]/g, '').slice(0, 12);
    wsSend(c, J({ t: 'padok', id }));
    return wsSend(r.h, J({ t: 'padin', id, name }));
  }
  // set-up messages for the direct phone <-> big screen link (WebRTC); game input then skips this server
  if (m.t === 'psig') {
    if (c.pad) { const r = padRooms.get(c.pad); if (r && r.h) wsSend(r.h, J({ t: 'psig', id: c.pid, d: m.d })); }
    else if (c.padHost) { const r = padRooms.get(c.padHost), ph = r && r.pads.get(+m.id); if (ph) wsSend(ph, J({ t: 'psig', d: m.d })); }
    return;
  }
  if (m.t === 'pv' || m.t === 'padlabel') { const r = c.padHost && padRooms.get(c.padHost), ph = r && r.pads.get(+m.id); if (ph) wsSend(ph, J(m)); return; }
  // set-up messages for the direct computer <-> computer link
  if (m.t === 'gsig') {
    const r = c.room && rooms.get(c.room); if (!r) return;
    if (c.role === 'g') { if (r.h) wsSend(r.h, J({ t: 'gsig', id: c.gid, d: m.d })); }
    else { const g = r.gs.get(+m.id); if (g && g.c) wsSend(g.c, J({ t: 'gsig', d: m.d })); }
    return;
  }
  if ((m.t === 'host' || m.t === 'join') && m.v !== NET_V) return wsSend(c, J({ t: 'err', e: 'New version ready! Reload the page and try again.' }));
  if (m.t === 'host') {
    if (rooms.size > 2000) return wsSend(c, J({ t: 'err', e: 'Server is full, try again later' }));
    leaveRoom(c, 'left'); const code = newCode(); if (!code) return wsSend(c, J({ t: 'err', e: 'Try again' }));
    const r = { code, h: c, hsec: crypto.randomBytes(8).toString('hex'), gs: new Map(), n: 0, timer: null };
    rooms.set(code, r); c.room = code; c.role = 'h';
    return wsSend(c, J({ t: 'room', code, role: 'h', sec: r.hsec }));
  }
  if (m.t === 'join') {
    const code = String(m.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), r = rooms.get(code);
    if (!r || !r.h) return wsSend(c, J({ t: 'err', e: 'No game with that code' }));
    if (guestsOn(r).length >= MAX_GUESTS) return wsSend(c, J({ t: 'err', e: 'That game is already full' }));
    leaveRoom(c, 'left'); const id = ++r.n, sec = crypto.randomBytes(8).toString('hex');
    r.gs.set(id, { c, sec }); c.room = code; c.role = 'g'; c.gid = id; clearTimeout(r.timer);
    wsSend(c, J({ t: 'room', code, role: 'g', sec, id }));
    return wsSend(r.h, J({ t: 'peer', on: 1, id }));
  }
  if (m.t === 'rejoin') {
    const r = rooms.get(String(m.code || '')), gone = () => wsSend(c, J({ t: 'err', e: 'That game has ended', gone: 1 })); if (!r) return gone();
    const drop = o => { if (o && o !== c) { o.room = null; try { o.socket.destroy(); } catch (e) { /* gone */ } } };
    if (m.role === 'g') {
      const g = r.gs.get(+m.id); if (!g || g.sec !== m.sec) return gone();
      drop(g.c); g.c = c; c.room = r.code; c.role = 'g'; c.gid = +m.id; clearTimeout(r.timer);
      wsSend(c, J({ t: 'room', code: r.code, role: 'g', sec: g.sec, id: c.gid, re: 1 }));
      if (r.h) { wsSend(r.h, J({ t: 'peer', on: 1, id: c.gid, re: 1 })); wsSend(c, J({ t: 'peer', on: 1, re: 1 })); }
      return;
    }
    if (r.hsec !== m.sec) return gone();
    drop(r.h); r.h = c; c.room = r.code; c.role = 'h'; clearTimeout(r.timer);
    wsSend(c, J({ t: 'room', code: r.code, role: 'h', sec: r.hsec, re: 1 }));
    for (const [id, g] of r.gs) if (g.c) { wsSend(g.c, J({ t: 'peer', on: 1, re: 1 })); wsSend(c, J({ t: 'peer', on: 1, id, re: 1 })); }
    return;
  }
  if (m.t === 'leave') {
    const r = c.room && rooms.get(c.room);
    if (r && c.role === 'h' && r.h === c) { for (const g of guestsOn(r)) { wsSend(g.c, J({ t: 'peer', on: 0, why: 'closed' })); g.c.room = null; } rooms.delete(r.code); c.room = null; }
    else leaveRoom(c, 'left');
  }
}
function onData(c, chunk) {
  c.buf = c.buf.length ? Buffer.concat([c.buf, chunk]) : chunk;
  for (;;) {
    const b = c.buf; if (b.length < 2) return;
    const fin = b[0] & 0x80, op = b[0] & 0x0f, masked = b[1] & 0x80; let len = b[1] & 0x7f, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return; const big = b.readBigUInt64BE(2); if (big > 262144n) { c.socket.destroy(); return; } len = Number(big); off = 10; }
    if (len > 262144 || !masked) { c.socket.destroy(); return; }
    if (b.length < off + 4 + len) return;
    const mask = b.slice(off, off + 4), data = Buffer.from(b.slice(off + 4, off + 4 + len));
    for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
    c.buf = b.slice(off + 4 + len);
    if (op === 8) { wsCtrl(c, 8); c.socket.end(); return; }
    if (op === 9) { wsCtrl(c, 10, data.slice(0, 125)); continue; }
    if (op === 10) { c.alive = true; continue; }
    if (op === 1 || op === 0) {
      c.frag.push(data); if (!fin) { if (c.frag.reduce((a, x) => a + x.length, 0) > 262144) c.socket.destroy(); continue; }
      const str = Buffer.concat(c.frag).toString('utf8'); c.frag = [];
      try { onMsg(c, str); } catch (e) { console.error(e); }
    }
  }
}
const conns = new Set();
function attachSockets(server) {
  server.on('upgrade', (req, socket) => {
    if (req.url.split('?')[0] !== '/ws' || !req.headers['sec-websocket-key']) { socket.destroy(); return; }
    const acc = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
    socket.setNoDelay(true);
    const c = { socket, buf: Buffer.alloc(0), frag: [], room: null, role: null, alive: true, closed: false, win: 0, n: 0 };
    conns.add(c);
    socket.on('data', d => onData(c, d));
    const gone = () => { if (c.closed) return; c.closed = true; conns.delete(c); leaveRoom(c, 'lost'); padLeave(c); };
    socket.on('close', gone); socket.on('error', gone);
  });
  // keep connections (and the free server) awake, drop dead ones
  setInterval(() => { for (const c of conns) { if (!c.alive) { try { c.socket.destroy(); } catch (e) { /* gone */ } continue; } c.alive = false; wsCtrl(c, 9); } }, 25000).unref();
}

/* The new store first. If it could not take over the accounts, this start still uses the old database (as long as it lives) and the next start tries again. */
async function openStore() {
  if (!ACCOUNTS_URL) return store.init();
  if (await webStore.init()) { store = webStore; return; }
  try { if (!DB_URL) throw new Error('no old database'); await store.init(); console.log('DATABASE: this start still uses the old database'); }
  catch (e) { store = webStore; console.error('DATABASE: the old database is gone, using the account store:', e.message); }
}
openStore().then(() => { const server = app.listen(PORT, () => { console.log('Don\'t Eat Me server on ' + PORT); if (LAN) for (const ip of homeAddresses()) console.log('Other devices open:  http://' + ip + ':' + PORT); }); attachSockets(server); }).catch(e => { console.error(e); process.exit(1); });
