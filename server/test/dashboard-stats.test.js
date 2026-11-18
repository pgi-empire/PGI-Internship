import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyDashboardKey, checkRateLimit, getStatsPayload, clearStatsCache } from '../dashboard-stats.js';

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
  const req = { headers: { 'x-forwarded-for': '198.51.100.42' }, ip: '198.51.100.42' };
  for (let i = 1; i <= 30; i++) {
    assert.equal(checkRateLimit(req, 30), true, `Request ${i} should be permitted`);
  }
  assert.equal(checkRateLimit(req, 30), false, 'Request 31 should be rate limited');
});

test('getStatsPayload: aggregates return exact expected shape and cache for 30s', async () => {
  clearStatsCache();
  process.env.ADMIN_PUBLIC_URL = 'https://internship.plantgreeninertia.com/admin.html';

  const mockDb = {
    from(table) {
      return {
        select(cols, opts) {
          const self = {
            eq(col, val) { return self; },
            neq(col, val) { return self; },
            not(col, op, val) { return self; },
            then(resolve) {
              if (table === 'internship_applications') return resolve({ count: 120, error: null });
              if (table === 'enrollments') return resolve({ count: 45, error: null });
              if (table === 'assessment_attempts') return resolve({ count: 180, error: null });
              if (table === 'payment_orders' && opts?.count === 'exact') return resolve({ count: 35, error: null });
              if (table === 'payment_orders' && cols === 'amount_paise') return resolve({ data: [{ amount_paise: 99900 }, { amount_paise: 99900 }], error: null });
              return resolve({ data: [], count: 0, error: null });
            }
          };
          return self;
        }
      };
    }
  };

  const first = await getStatsPayload(mockDb);
  assert.equal(first.project, 'winter');
  assert.deepEqual(Object.keys(first.stats).sort(), [
    'active_interns',
    'assessments_completed',
    'paid_scholarships',
    'registered_interns'
  ].sort());
  assert.equal(first.stats.registered_interns, 120);
  assert.equal(first.stats.active_interns, 45);
  assert.equal(first.stats.assessments_completed, 180);
  assert.equal(first.stats.paid_scholarships, 35);
  assert.equal(first.revenue_inr, 1998); // 99900 + 99900 paise = 199800 paise = 1998 INR
  assert.equal(first.admin_url, 'https://internship.plantgreeninertia.com/admin.html');
  assert.ok(!Number.isNaN(new Date(first.generated_at).getTime()));

  // Cached call within 30 seconds returns the exact same timestamp
  const second = await getStatsPayload(mockDb);
  assert.equal(second.generated_at, first.generated_at);
  assert.equal(second.stats.registered_interns, 120);
  clearStatsCache();
});

test('getStatsPayload: individual query failures degrade gracefully to null without throwing 500', async () => {
  clearStatsCache();

  const mockFailingDb = {
    from(table) {
      return {
        select() {
          const self = {
            eq() { return self; },
            neq() { return self; },
            not() { return self; },
            then(resolve) {
              if (table === 'internship_applications') return resolve({ count: null, error: { message: 'db error' } });
              if (table === 'enrollments') return resolve({ count: 10, error: null });
              if (table === 'assessment_attempts') return resolve({ count: null, error: { message: 'timeout' } });
              if (table === 'payment_orders') return resolve({ count: 5, error: null, data: null });
              return resolve({ data: null, error: null });
            }
          };
          return self;
        }
      };
    }
  };

  const res = await getStatsPayload(mockFailingDb);
  assert.equal(res.project, 'winter');
  assert.equal(res.stats.registered_interns, null); // failed query -> null
  assert.equal(res.stats.active_interns, 10);
  assert.equal(res.stats.assessments_completed, null); // failed query -> null
  assert.equal(res.stats.paid_scholarships, 5);
  assert.equal(res.revenue_inr, 4995); // fallback to 5 * 999 = 4995 INR
  clearStatsCache();
});
