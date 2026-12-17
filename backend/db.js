import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'tickethub.db');

const db = new sqlite3.Database(dbPath);

export function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

export function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

export function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

export async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      home_team TEXT NOT NULL,
      away_team TEXT NOT NULL,
      home_code TEXT NOT NULL,
      away_code TEXT NOT NULL,
      home_color TEXT NOT NULL,
      away_color TEXT NOT NULL,
      competition TEXT NOT NULL,
      venue TEXT NOT NULL,
      match_date TEXT NOT NULL,
      kickoff_time TEXT NOT NULL,
      base_price REAL NOT NULL,
      status TEXT DEFAULT 'upcoming'
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS stands (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      gate TEXT NOT NULL,
      price_multiplier REAL NOT NULL,
      color TEXT NOT NULL
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS event_stand_pricing (
      event_id INTEGER NOT NULL,
      stand_id TEXT NOT NULL,
      price REAL NOT NULL,
      PRIMARY KEY (event_id, stand_id),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (stand_id) REFERENCES stands(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_ref TEXT UNIQUE NOT NULL,
      event_id INTEGER NOT NULL,
      stand_id TEXT NOT NULL,
      block_id TEXT NOT NULL,
      row_num INTEGER NOT NULL,
      seat_num INTEGER NOT NULL,
      is_vip INTEGER DEFAULT 0,
      total_price REAL NOT NULL,
      gate TEXT NOT NULL,
      buyer_name TEXT DEFAULT 'Galaxy S25 Ultra User',
      payment_method TEXT DEFAULT 'mpesa',
      mpesa_phone TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(event_id, stand_id, block_id, row_num, seat_num),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    )
  `);

  // Safe migration for existing DBs
  const cols = await all('PRAGMA table_info(orders)');
  const colNames = cols.map((c) => c.name);
  if (!colNames.includes('payment_method')) {
    await run("ALTER TABLE orders ADD COLUMN payment_method TEXT DEFAULT 'mpesa'");
  }
  if (!colNames.includes('mpesa_phone')) {
    await run("ALTER TABLE orders ADD COLUMN mpesa_phone TEXT DEFAULT ''");
  }

  const existingEvents = await all('SELECT id, venue FROM events');
  if (
    existingEvents.length === 0 ||
    !existingEvents.some((e) => (e.venue || '').includes('Talanta'))
  ) {
    await seedDemoData();
  }
}

export async function seedDemoData() {
  await run('DELETE FROM orders');
  await run('DELETE FROM event_stand_pricing');
  await run('DELETE FROM stands');
  await run('DELETE FROM events');
  await run("DELETE FROM sqlite_sequence WHERE name IN ('events', 'orders')");

  const stands = [
    { id: 'main', name: 'Main VIP Stand (West)', short_name: 'Main VIP', gate: 'GATE A', price_multiplier: 15.0, color: '#dc2626' },
    { id: 'east', name: 'East Stand', short_name: 'East Stand', gate: 'GATE C', price_multiplier: 3.5, color: '#16a34a' },
    { id: 'north', name: 'North Stand', short_name: 'North Stand', gate: 'GATE B', price_multiplier: 1.5, color: '#0f172a' },
    { id: 'south', name: 'South Stand', short_name: 'South Stand', gate: 'GATE D', price_multiplier: 1.0, color: '#0284c7' },
  ];

  for (const s of stands) {
    await run(
      'INSERT INTO stands (id, name, short_name, gate, price_multiplier, color) VALUES (?, ?, ?, ?, ?, ?)',
      [s.id, s.name, s.short_name, s.gate, s.price_multiplier, s.color]
    );
  }

  const events = [
    {
      title: 'Kenya vs Tanzania',
      home_team: 'Kenya (Harambee Stars)',
      away_team: 'Tanzania (Taifa Stars)',
      home_code: 'KEN',
      away_code: 'TAN',
      home_color: '#dc2626',
      away_color: '#0284c7',
      competition: 'AFCON 2027 · Group A',
      venue: 'Talanta Sports City Stadium',
      match_date: 'Sat, 19 Jun 2027',
      kickoff_time: '17:00 EAT',
      base_price: 1000,
      stand_overrides: { main: 15000, east: 3500, north: 1500, south: 1000 },
    },
    {
      title: 'Gor Mahia vs AFC Leopards',
      home_team: 'Gor Mahia',
      away_team: 'AFC Leopards',
      home_code: 'GOR',
      away_code: 'AFC',
      home_color: '#16a34a',
      away_color: '#2563eb',
      competition: 'Mashemeji Derby · FKF Premier League',
      venue: 'Talanta Sports City Stadium',
      match_date: 'Sun, 27 Jun 2027',
      kickoff_time: '15:00 EAT',
      base_price: 800,
      stand_overrides: { main: 10000, east: 2500, north: 1200, south: 800 },
    },
    {
      title: 'Kenya Simbas vs Uganda Cranes',
      home_team: 'Kenya Simbas',
      away_team: 'Uganda Cranes',
      home_code: 'KEN',
      away_code: 'UGA',
      home_color: '#b91c1c',
      away_color: '#eab308',
      competition: 'Elgon Cup · Rugby Test',
      venue: 'Talanta Sports City Stadium',
      match_date: 'Sat, 03 Jul 2027',
      kickoff_time: '16:30 EAT',
      base_price: 1000,
      stand_overrides: { main: 8000, east: 2500, north: 1500, south: 1000 },
    },
  ];

  for (const e of events) {
    const res = await run(
      `INSERT INTO events (title, home_team, away_team, home_code, away_code, home_color, away_color, competition, venue, match_date, kickoff_time, base_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [e.title, e.home_team, e.away_team, e.home_code, e.away_code, e.home_color, e.away_color, e.competition, e.venue, e.match_date, e.kickoff_time, e.base_price]
    );
    const eventId = res.lastID;
    for (const s of stands) {
      const price = e.stand_overrides?.[s.id] ?? Math.round(e.base_price * s.price_multiplier);
      await run(
        'INSERT INTO event_stand_pricing (event_id, stand_id, price) VALUES (?, ?, ?)',
        [eventId, s.id, price]
      );
    }

    const seededSeats = [
      ['main', '128', 3, 4], ['main', '128', 3, 5], ['main', '128', 4, 6], ['main', '128', 5, 2],
      ['main', '129', 2, 3], ['main', '129', 2, 4], ['main', '129', 6, 7],
      ['east', '214', 4, 3], ['east', '214', 4, 4], ['east', '215', 7, 5],
      ['north', '304', 2, 2], ['north', '304', 2, 3], ['north', '305', 5, 6],
      ['south', '401', 1, 1], ['south', '401', 1, 2], ['south', '402', 8, 4],
    ];
    for (let i = 0; i < seededSeats.length; i++) {
      const [stand_id, block_id, row_num, seat_num] = seededSeats[i];
      const price = e.stand_overrides?.[stand_id] ?? Math.round(e.base_price * 1.5);
      const stand = stands.find((s) => s.id === stand_id);
      const ref = `TH-${eventId}${stand_id.slice(0, 1).toUpperCase()}-${1000 + i}`;
      await run(
        `INSERT INTO orders (booking_ref, event_id, stand_id, block_id, row_num, seat_num, is_vip, total_price, gate, buyer_name, payment_method)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [ref, eventId, stand_id, block_id, row_num, seat_num, 0, price, stand.gate, 'Nairobi Fan', 'mpesa']
      );
    }
  }
}

export default db;
