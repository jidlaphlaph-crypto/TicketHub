import express from 'express';
import cors from 'cors';
import { initDb, all, get, run, seedDemoData } from './db.js';

const app = express();
const PORT = process.env.PORT || 4001;

app.use(cors());
app.use(express.json());

const sseClients = new Set();

function broadcastUpdate(type, payload = {}) {
  const data = JSON.stringify({ type, payload, timestamp: Date.now() });
  for (const res of sseClients) {
    res.write(`data: ${data}\n\n`);
  }
}

app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

  sseClients.add(res);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'tickethub-backend', stadium: 'Talanta Sports City Stadium' });
});

app.get('/api/events', async (req, res) => {
  try {
    const events = await all('SELECT * FROM events ORDER BY id ASC');
    const stands = await all('SELECT * FROM stands');
    const pricing = await all('SELECT * FROM event_stand_pricing');
    const orderCounts = await all('SELECT event_id, COUNT(*) as sold_count FROM orders GROUP BY event_id');

    const enriched = events.map((ev) => {
      const evPricing = pricing.filter((p) => p.event_id === ev.id);
      const standPrices = {};
      for (const s of stands) {
        const match = evPricing.find((p) => p.stand_id === s.id);
        standPrices[s.id] = match ? match.price : Math.round(ev.base_price * s.price_multiplier);
      }
      const minPrice = Math.min(...Object.values(standPrices));
      const maxPrice = Math.max(...Object.values(standPrices));
      const countRow = orderCounts.find((c) => c.event_id === ev.id);
      return {
        ...ev,
        min_price: minPrice,
        max_price: maxPrice,
        stand_prices: standPrices,
        sold_count: countRow ? countRow.sold_count : 0,
      };
    });

    res.json({ events: enriched, stands });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/events/:id/seats', async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    const soldSeats = await all(
      'SELECT stand_id, block_id, row_num, seat_num, is_vip, booking_ref FROM orders WHERE event_id = ?',
      [eventId]
    );
    res.json({ eventId, soldSeats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { event_id, stand_id, block_id, row_num, seat_num, is_vip, buyer_name, payment_method, mpesa_phone } = req.body;
    if (!event_id || !stand_id || !block_id || !row_num || !seat_num) {
      return res.status(400).json({ error: 'Missing required seat or event fields' });
    }

    const event = await get('SELECT * FROM events WHERE id = ?', [event_id]);
    if (!event) return res.status(404).json({ error: 'Event not found' });

    const stand = await get('SELECT * FROM stands WHERE id = ?', [stand_id]);
    if (!stand) return res.status(404).json({ error: 'Stand not found' });

    const existing = await get(
      'SELECT id FROM orders WHERE event_id = ? AND stand_id = ? AND block_id = ? AND row_num = ? AND seat_num = ?',
      [event_id, stand_id, block_id, row_num, seat_num]
    );
    if (existing) {
      return res.status(409).json({ error: 'Seat is already sold' });
    }

    const pricingRow = await get(
      'SELECT price FROM event_stand_pricing WHERE event_id = ? AND stand_id = ?',
      [event_id, stand_id]
    );
    const baseStandPrice = pricingRow ? pricingRow.price : Math.round(event.base_price * stand.price_multiplier);
    const vipAddon = is_vip ? 2500 : 0;
    const totalPrice = baseStandPrice + vipAddon;

    const bookingRef = `TLT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const result = await run(
      `INSERT INTO orders (booking_ref, event_id, stand_id, block_id, row_num, seat_num, is_vip, total_price, gate, buyer_name, payment_method, mpesa_phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bookingRef,
        event_id,
        stand_id,
        block_id,
        row_num,
        seat_num,
        is_vip ? 1 : 0,
        totalPrice,
        stand.gate,
        buyer_name || 'Galaxy S25 Ultra User',
        payment_method || 'mpesa',
        mpesa_phone || '',
      ]
    );

    const order = await get('SELECT * FROM orders WHERE id = ?', [result.lastID]);
    broadcastUpdate('seat_sold', { event_id, stand_id, block_id, row_num, seat_num, order });
    res.status(201).json({ order, event, stand });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const orders = await all(`
      SELECT o.*, e.title as event_title, e.home_team, e.away_team, e.home_code, e.away_code,
             e.home_color, e.away_color, e.match_date, e.kickoff_time, e.venue, e.competition,
             s.name as stand_name, s.short_name as stand_short_name
      FROM orders o
      JOIN events e ON o.event_id = e.id
      JOIN stands s ON o.stand_id = s.id
      ORDER BY o.id DESC
    `);
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/organizer/events', async (req, res) => {
  try {
    const {
      title, home_team, away_team, home_code, away_code,
      home_color, away_color, competition, venue, match_date, kickoff_time, base_price
    } = req.body;

    if (!home_team || !away_team || !base_price) {
      return res.status(400).json({ error: 'home_team, away_team, and base_price are required' });
    }

    const eventTitle = title || `${home_team} vs ${away_team}`;
    const result = await run(
      `INSERT INTO events (title, home_team, away_team, home_code, away_code, home_color, away_color, competition, venue, match_date, kickoff_time, base_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        eventTitle,
        home_team,
        away_team,
        (home_code || home_team.slice(0, 3)).toUpperCase(),
        (away_code || away_team.slice(0, 3)).toUpperCase(),
        home_color || '#dc2626',
        away_color || '#16a34a',
        competition || 'Nairobi International',
        venue || 'Talanta Sports City Stadium',
        match_date || 'Sat, 10 Jul 2027',
        kickoff_time || '16:00 EAT',
        Number(base_price)
      ]
    );

    const stands = await all('SELECT * FROM stands');
    for (const s of stands) {
      await run(
        'INSERT INTO event_stand_pricing (event_id, stand_id, price) VALUES (?, ?, ?)',
        [result.lastID, s.id, Math.round(Number(base_price) * s.price_multiplier)]
      );
    }

    broadcastUpdate('events_updated', { eventId: result.lastID });
    res.status(201).json({ id: result.lastID, title: eventTitle });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/organizer/events/:id/pricing', async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    const { stand_id, price } = req.body;
    if (!stand_id || price === undefined) {
      return res.status(400).json({ error: 'stand_id and price are required' });
    }
    await run(
      `INSERT INTO event_stand_pricing (event_id, stand_id, price)
       VALUES (?, ?, ?)
       ON CONFLICT(event_id, stand_id) DO UPDATE SET price = excluded.price`,
      [eventId, stand_id, Number(price)]
    );
    broadcastUpdate('pricing_updated', { eventId, stand_id, price: Number(price) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/demo/reset', async (req, res) => {
  try {
    await seedDemoData();
    broadcastUpdate('demo_reset', {});
    res.json({ ok: true, message: 'Demo data reset successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`TicketHub backend listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
