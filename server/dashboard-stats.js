import crypto from 'node:crypto';
import { getOverviewStats } from './admin.js';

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

/**
 * Format numbers with Indian digit grouping (e.g. 11,388 or 1,00,000).
 * Returns '—' for missing/failed values.
 */
export function formatIndianNumber(n) {
  if (n === null || n === undefined || n === '') return '—';
  const num = Number(n);
  if (Number.isNaN(num)) return '—';
  return num.toLocaleString('en-IN');
}

export async function getStatsPayload(db, requestedBatch = null) {
  const now = Date.now();
  if (statsCache && now < statsCacheExpiresAt && !requestedBatch) {
    return statsCache;
  }

  // Resolve active Winter Internship batch so Vijayadasami & Diwali batches are not mixed in
  let targetBatch = requestedBatch;
  if (!targetBatch) {
    const { data: activeB } = await db.from('batches').select('*').eq('status', 'active').limit(1).maybeSingle();
    targetBatch = activeB || { id: '18f819f5-3434-409b-8f47-1573ed2d6798', name: 'Winter Internship 2026' };
  }

  // Re-use existing calculation powering the admin Overview cards
  const a = await getOverviewStats(db, targetBatch);

  // 1. Total Applications
  const totalAppsStr = formatIndianNumber(a?.applications?.total);
  const onlineAppsStr = formatIndianNumber(a?.applications?.online);
  const offlineAppsStr = formatIndianNumber(a?.applications?.offline);
  const appsSub = (onlineAppsStr !== '—' && offlineAppsStr !== '—')
    ? `Online ${onlineAppsStr} · Offline ${offlineAppsStr}`
    : (onlineAppsStr !== '—' ? `Online ${onlineAppsStr}` : (offlineAppsStr !== '—' ? `Offline ${offlineAppsStr}` : '—'));

  // 2. Assessments Completed
  const completedStr = formatIndianNumber(a?.assessments?.completed);
  const totalStartedStr = formatIndianNumber(a?.assessments?.totalStarted);
  const eligibleStr = formatIndianNumber(a?.assessments?.eligible);
  const passRateStr = formatIndianNumber(a?.assessments?.passRate);

  const assmValue = (completedStr !== '—' && totalStartedStr !== '—')
    ? `${completedStr} / ${totalStartedStr}`
    : (completedStr !== '—' ? completedStr : '—');

  const assmSub = (eligibleStr !== '—' && passRateStr !== '—')
    ? `Eligible ${eligibleStr} · Pass Rate ${passRateStr}%`
    : (eligibleStr !== '—' ? `Eligible ${eligibleStr}` : '—');

  // 3. Enrolled Interns
  const enrolledTotalStr = formatIndianNumber(a?.interns?.totalEnrolled);
  const activeStr = formatIndianNumber(a?.interns?.active);
  const completedInternsStr = formatIndianNumber(a?.interns?.completed);
  const offlineInternsStr = formatIndianNumber(a?.interns?.offline);

  const internsSub = (activeStr !== '—' && completedInternsStr !== '—' && offlineInternsStr !== '—')
    ? `Active ${activeStr} · Completed ${completedInternsStr} · Offline ${offlineInternsStr}`
    : '—';

  // 4. Tuition Collected
  const revenueRupees = typeof a?.payments?.revenueRupees === 'number'
    ? Math.round(a.payments.revenueRupees)
    : (typeof a?.payments?.completedCount === 'number' ? a.payments.completedCount * 999 : null);

  const tuitionValue = revenueRupees !== null ? `₹${formatIndianNumber(revenueRupees)}` : '—';

  const paidCountStr = formatIndianNumber(a?.payments?.completedCount);
  const pendingCountStr = formatIndianNumber(a?.payments?.pendingCount);
  const couponsUsedStr = formatIndianNumber(a?.coupons?.used);
  const couponsIssuedStr = formatIndianNumber(a?.coupons?.issued);

  const tuitionSub = (paidCountStr !== '—' && pendingCountStr !== '—' && couponsUsedStr !== '—' && couponsIssuedStr !== '—')
    ? `${paidCountStr} Paid · ${pendingCountStr} Pending · Coupons Used ${couponsUsedStr}/${couponsIssuedStr}`
    : '—';

  // Structured card metrics matching Overview cards (Blocked Mobile Attempts excluded per requirements)
  const card_metrics = [
    { label: 'Total Applications',    value: totalAppsStr,     sub: appsSub },
    { label: 'Assessments Completed', value: assmValue,        sub: assmSub },
    { label: 'Enrolled Interns',      value: enrolledTotalStr, sub: internsSub },
    { label: 'Tuition Collected',     value: tuitionValue,     sub: tuitionSub }
  ];

  const payload = {
    project: 'winter',
    stats: {
      registered_interns: typeof a?.applications?.total === 'number' ? a.applications.total : null,
      active_interns: typeof a?.interns?.active === 'number' ? a.interns.active : null,
      assessments_completed: typeof a?.assessments?.completed === 'number' ? a.assessments.completed : null,
      paid_scholarships: typeof a?.payments?.completedCount === 'number' ? a.payments.completedCount : null
    },
    card_metrics,
    revenue_inr: revenueRupees !== null ? revenueRupees : null,
    admin_url: process.env.ADMIN_PUBLIC_URL || 'https://pgi-internship.onrender.com/admin.html',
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
