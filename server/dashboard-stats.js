import crypto from 'node:crypto';

// In-memory 30-second cache
let statsCache = null;
let statsCacheExpiresAt = 0;

// Rate limiting: 30 requests/minute per IP
const statsHits = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of statsHits) {
    if (entry.reset < now) statsHits.delete(ip);
  }
}, 60e3).unref();

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

export function checkRateLimit(req, limit = 30) {
  const ip = getClientIp(req);
  const now = Date.now();
  let entry = statsHits.get(ip);
  if (!entry || entry.reset < now) {
    statsHits.set(ip, entry = { count: 0, reset: now + 60e3 });
  }
  entry.count++;
  return entry.count <= limit;
}

export function verifyDashboardKey(headerKey, configuredKey) {
  if (!configuredKey || typeof configuredKey !== 'string') return false;
  if (!headerKey || typeof headerKey !== 'string') return false;

  const keyBuf = Buffer.from(configuredKey, 'utf8');
  const provBuf = Buffer.from(headerKey, 'utf8');

  // Compare fixed-length SHA-256 digests with crypto.timingSafeEqual so length mismatches
  // never throw RangeError and execution time is independent of input lengths.
  const keyHash = crypto.createHash('sha256').update(keyBuf).digest();
  const provHash = crypto.createHash('sha256').update(provBuf).digest();

  const lengthMatches = keyBuf.length === provBuf.length;
  const hashMatches = crypto.timingSafeEqual(keyHash, provHash);

  if (lengthMatches && hashMatches) {
    return crypto.timingSafeEqual(keyBuf, provBuf);
  }
  return false;
}

export function clearStatsCache() {
  statsCache = null;
  statsCacheExpiresAt = 0;
}

export async function getStatsPayload(db) {
  const now = Date.now();
  if (statsCache && now < statsCacheExpiresAt) {
    return statsCache;
  }

  // Use COUNT/SUM aggregate queries only; never fetch full tables.
  // Supabase { count: 'exact', head: true } sends a lightweight HEAD query that returns only the count.
  const [appsRes, activeRes, attemptsRes, paidCountRes, revenueRes] = await Promise.allSettled([
    db.from('internship_applications').select('*', { count: 'exact', head: true }),
    db.from('enrollments').select('*', { count: 'exact', head: true }).eq('status', 'active').eq('is_test', false),
    db.from('assessment_attempts').select('*', { count: 'exact', head: true }).neq('status', 'in_progress'),
    db.from('payment_orders').select('*', { count: 'exact', head: true }).eq('status', 'paid').not('razorpay_payment_id', 'is', null).eq('is_test', false),
    db.from('payment_orders').select('amount_paise').eq('status', 'paid').not('razorpay_payment_id', 'is', null).eq('is_test', false)
  ]);

  const registered_interns = appsRes.status === 'fulfilled' && !appsRes.value.error && typeof appsRes.value.count === 'number'
    ? appsRes.value.count
    : null;

  const active_interns = activeRes.status === 'fulfilled' && !activeRes.value.error && typeof activeRes.value.count === 'number'
    ? activeRes.value.count
    : null;

  const assessments_completed = attemptsRes.status === 'fulfilled' && !attemptsRes.value.error && typeof attemptsRes.value.count === 'number'
    ? attemptsRes.value.count
    : null;

  const paid_scholarships = paidCountRes.status === 'fulfilled' && !paidCountRes.value.error && typeof paidCountRes.value.count === 'number'
    ? paidCountRes.value.count
    : null;

  let revenue_inr = null;
  if (revenueRes.status === 'fulfilled' && !revenueRes.value.error && Array.isArray(revenueRes.value.data)) {
    const totalPaise = revenueRes.value.data.reduce((acc, r) => acc + (Number(r.amount_paise) || 0), 0);
    revenue_inr = Math.round(totalPaise / 100);
  } else if (typeof paid_scholarships === 'number') {
    revenue_inr = paid_scholarships * 999;
  }

  const payload = {
    project: 'winter',
    stats: {
      registered_interns,
      active_interns,
      assessments_completed,
      paid_scholarships
    },
    revenue_inr,
    admin_url: process.env.ADMIN_PUBLIC_URL || null,
    generated_at: new Date().toISOString()
  };

  statsCache = payload;
  statsCacheExpiresAt = now + 30000;
  return payload;
}

export function registerDashboardStats(app, { db }) {
  app.get('/api/dashboard-stats', async (req, res) => {
    // 1. Missing or wrong key returns 401 with an empty body
    const headerKey = req.headers['x-dashboard-key'];
    const configuredKey = process.env.DASHBOARD_KEY;

    if (!verifyDashboardKey(headerKey, configuredKey)) {
      return res.status(401).end();
    }

    // 2. Server-to-server rate limit: 30 requests/minute
    if (!checkRateLimit(req, 30)) {
      return res.status(429).set('Retry-After', '60').json({ error: 'Too many requests. Please wait a minute and try again.' });
    }

    // 3. Return aggregate metrics (never log the key or the response body)
    try {
      const payload = await getStatsPayload(db);
      return res.json(payload);
    } catch {
      return res.status(500).json({ error: 'Failed to retrieve stats.' });
    }
  });
}
