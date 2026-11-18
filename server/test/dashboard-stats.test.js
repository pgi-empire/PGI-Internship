import test from 'node:test';
import assert from 'node:assert/strict';
import {
  verifyDashboardKey,
  checkRateLimit,
  getStatsPayload,
  clearStatsCache,
  formatIndianNumber
} from '../dashboard-stats.js';

test('formatIndianNumber: handles single numbers, Indian grouping, and fallbacks', () => {
  assert.equal(formatIndianNumber(0), '0');
  assert.equal(formatIndianNumber(196), '196');
  assert.equal(formatIndianNumber(11388), '11,388');
  assert.equal(formatIndianNumber(100000), '1,00,000');
  assert.equal(formatIndianNumber(10000000), '1,00,00,000');
  assert.equal(formatIndianNumber(null), '—');
  assert.equal(formatIndianNumber(undefined), '—');
  assert.equal(formatIndianNumber('invalid'), '—');
});

test('verifyDashboardKey: rejects missing or empty configured key', () => {
  assert.equal(verifyDashboardKey('some_key', undefined), false);
  assert.equal(verifyDashboardKey('some_key', ''), false);
  assert.equal(verifyDashboardKey('some_key', null), false);
});

test('verifyDashboardKey: rejects missing or empty header key', () => {
  const secret = 'd7f35b2389146162a865768cf309bc947bb3ef403e87de4e8b835266d7ad5f31';
  assert.equal(verifyDashboardKey(undefined, secret), false);
  assert.equal(verifyDashboardKey('', secret), false);
  assert.equal(verifyDashboardKey(null, secret), false);
});

test('verifyDashboardKey: rejects wrong key with different length without throwing', () => {
  const secret = 'd7f35b2389146162a865768cf309bc947bb3ef403e87de4e8b835266d7ad5f31';
  assert.equal(verifyDashboardKey('short_key', secret), false);
  assert.equal(verifyDashboardKey(secret + 'extra', secret), false);
});

test('verifyDashboardKey: rejects wrong key with identical length', () => {
  const secret = 'd7f35b2389146162a865768cf309bc947bb3ef403e87de4e8b835266d7ad5f31';
  const wrong  = 'd7f35b2389146162a865768cf309bc947bb3ef403e87de4e8b835266d7ad5f32';
  assert.equal(verifyDashboardKey(wrong, secret), false);
});

test('verifyDashboardKey: accepts exactly matching key', () => {
  const secret = 'd7f35b2389146162a865768cf309bc947bb3ef403e87de4e8b835266d7ad5f31';
  assert.equal(verifyDashboardKey(secret, secret), true);
});

test('rateLimit: permits up to 30 requests and blocks the 31st', () => {
  const req = { headers: { 'x-forwarded-for': '198.51.100.99' }, ip: '198.51.100.99' };
  for (let i = 1; i <= 30; i++) {
    assert.equal(checkRateLimit(req, 30), true, `Request ${i} should be permitted`);
  }
  assert.equal(checkRateLimit(req, 30), false, 'Request 31 should be rate limited');
});

test('getStatsPayload: reuses getOverviewStats and formats card_metrics with Indian digit grouping', async () => {
  clearStatsCache();
  delete process.env.ADMIN_PUBLIC_URL;

  // Synthesize 196 applications (111 online, 85 offline)
  const applications = [];
  for (let i = 0; i < 111; i++) applications.push({ id: `app-on-${i}`, mode: 'Online', domain_name: 'Python' });
  for (let i = 0; i < 85; i++) applications.push({ id: `app-off-${i}`, mode: 'Offline', domain_name: 'AI' });

  // Synthesize 92 assessment attempts (89 completed, 3 in progress, 78 eligible >= 30%)
  const attempts = [];
  for (let i = 0; i < 78; i++) attempts.push({ id: `att-pass-${i}`, status: 'submitted', score_percent: 75 });
  for (let i = 0; i < 11; i++) attempts.push({ id: `att-fail-${i}`, status: 'submitted', score_percent: 20 });
  for (let i = 0; i < 3; i++) attempts.push({ id: `att-prog-${i}`, status: 'in_progress', score_percent: 0 });

  // Synthesize 13 active enrollments (7 offline, 6 online, 0 completed)
  const enrollments = [];
  for (let i = 0; i < 7; i++) enrollments.push({ id: `enr-off-${i}`, status: 'active', mode: 'Offline' });
  for (let i = 0; i < 6; i++) enrollments.push({ id: `enr-on-${i}`, status: 'active', mode: 'Online' });

  // Synthesize 12 paid orders totaling ₹11,388 (1,138,800 paise), 3 pending created orders
  const paidOrders = [
    { id: 'p1', status: 'paid', razorpay_payment_id: 'pay_1', amount_paise: 1138800 }
  ];
  for (let i = 1; i < 12; i++) {
    paidOrders.push({ id: `p${i + 1}`, status: 'paid', razorpay_payment_id: `pay_${i + 1}`, amount_paise: 0 });
  }
  const createdOrders = [
    { id: 'c1', status: 'created' },
    { id: 'c2', status: 'created' },
    { id: 'c3', status: 'created' }
  ];

  // Synthesize 90 coupons issued (8 redeemed, 82 active)
  const coupons = [];
  for (let i = 0; i < 8; i++) coupons.push({ id: `cp-${i}`, status: 'redeemed', expires_at: new Date(Date.now() + 864e5).toISOString() });
  for (let i = 0; i < 82; i++) coupons.push({ id: `cp-${i + 8}`, status: 'active', expires_at: new Date(Date.now() + 864e5).toISOString() });

  const mockDb = {
    from(table) {
      const q = {
        _eq: {},
        select() { return q; },
        limit() { return q; },
        eq(col, val) { q._eq[col] = val; return q; },
        not() { return q; },
        in() { return q; },
        maybeSingle() {
          if (table === 'test_settings') return Promise.resolve({ data: { pass_mark: 30 }, error: null });
          return Promise.resolve({ data: null, error: null });
        },
        then(resolve) {
          if (table === 'internship_applications') return resolve({ data: applications, error: null });
          if (table === 'assessment_attempts') return resolve({ data: attempts, error: null });
          if (table === 'enrollments') return resolve({ data: enrollments, error: null });
          if (table === 'scholarship_coupons') return resolve({ data: coupons, error: null });
          if (table === 'payment_orders') {
            if (q._eq.status === 'paid') return resolve({ data: paidOrders, error: null });
            if (q._eq.status === 'created') return resolve({ data: createdOrders, error: null });
            return resolve({ data: [], error: null });
          }
          if (table === 'admin_audit_logs') return resolve({ data: [], error: null });
          return resolve({ data: [], error: null });
        }
      };
      return q;
    }
  };

  const payload = await getStatsPayload(mockDb);

  assert.equal(payload.project, 'winter');
  assert.equal(payload.admin_url, 'https://pgi-internship.onrender.com/admin.html');
  assert.ok(!Number.isNaN(new Date(payload.generated_at).getTime()));

  // Stats shape
  assert.deepEqual(payload.stats, {
    registered_interns: 196,
    active_interns: 13,
    assessments_completed: 89,
    paid_scholarships: 12
  });

  // Revenue shape
  assert.equal(payload.revenue_inr, 11388);

  // Card metrics array (exactly 4 cards, Indian grouping, no Blocked Mobile Attempts)
  assert.equal(payload.card_metrics.length, 4);
  assert.deepEqual(payload.card_metrics, [
    {
      label: 'Total Applications',
      value: '196',
      sub: 'Online 111 · Offline 85'
    },
    {
      label: 'Assessments Completed',
      value: '89 / 92',
      sub: 'Eligible 78 · Pass Rate 88%'
    },
    {
      label: 'Enrolled Interns',
      value: '13',
      sub: 'Active 13 · Completed 0 · Offline 7'
    },
    {
      label: 'Tuition Collected',
      value: '₹11,388',
      sub: '12 Paid · 3 Pending · Coupons Used 8/90'
    }
  ]);

  // In-memory 30s cache returns exact same payload object
  const cached = await getStatsPayload(mockDb);
  assert.equal(cached.generated_at, payload.generated_at);
  clearStatsCache();
});

test('getStatsPayload: individual query failures degrade gracefully to "—" and null without 500', async () => {
  clearStatsCache();

  // Applications table fails, others succeed
  const failingDb = {
    from(table) {
      const q = {
        select() { return q; },
        limit() { return q; },
        eq() { return q; },
        not() { return q; },
        in() { return q; },
        maybeSingle() { return Promise.resolve({ data: { pass_mark: 30 }, error: null }); },
        then(resolve) {
          if (table === 'internship_applications') {
            return resolve({ data: null, error: { message: 'relation does not exist' } });
          }
          if (table === 'enrollments') {
            return resolve({ data: [{ id: 'e1', status: 'active', mode: 'Online' }], error: null });
          }
          return resolve({ data: [], error: null });
        }
      };
      return q;
    }
  };

  const res = await getStatsPayload(failingDb);
  assert.equal(res.project, 'winter');
  assert.equal(res.stats.registered_interns, null); // failed query -> null
  assert.equal(res.stats.active_interns, 1);

  // Total Applications card gracefully degrades to "—"
  const appsCard = res.card_metrics.find(c => c.label === 'Total Applications');
  assert.equal(appsCard.value, '—');
  assert.equal(appsCard.sub, '—');

  // Enrolled Interns card remains functional
  const internsCard = res.card_metrics.find(c => c.label === 'Enrolled Interns');
  assert.equal(internsCard.value, '1');

  clearStatsCache();
});
