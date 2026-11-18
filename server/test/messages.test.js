import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { registerMessagesRoutes, sharedMessages } from '../messages.js';

test('messages: routes register and endpoints return expected structures', async () => {
  const app = express();
  app.use(express.json());

  const mockDb = {
    from(table) {
      return {
        select(cols) {
          const self = {
            order() { return self; },
            limit() { return self; },
            eq() { return self; },
            maybeSingle() {
              if (table === 'profiles') return Promise.resolve({ data: { role: 'admin', full_name: 'Admin Test' } });
              return Promise.resolve({ data: null });
            },
            then(resolve) {
              if (table === 'enrollments') {
                return resolve({
                  data: [
                    {
                      user_id: 'u1',
                      student_id: 'PGI-S26-1001',
                      mode: 'Offline',
                      courses: { title: 'Web Development' },
                      profiles: { full_name: 'Aarav Sharma', phone: '9876543210' }
                    },
                    {
                      user_id: 'u2',
                      student_id: 'PGI-S26-1002',
                      mode: 'Online',
                      courses: { title: 'AI & Data Science' },
                      profiles: { full_name: 'Priya Patel', phone: '9876543211' }
                    }
                  ],
                  error: null
                });
              }
              if (table === 'internship_applications') {
                return resolve({ data: [], error: null });
              }
              if (table === 'cohort_messages') {
                return resolve({ data: [], error: null });
              }
              return resolve({ data: [], error: null });
            }
          };
          return self;
        },
        insert() {
          return Promise.resolve({ data: null, error: null });
        }
      };
    }
  };

  const mockAuth = (req, res, next) => {
    req.user = { id: 'admin_1', email: 'admin@pgi.test', user_metadata: { role: 'admin', full_name: 'Admin User' } };
    next();
  };

  const wrap = f => (req, res) => f(req, res).catch(e => {
    res.status(e.status || 500).json({ error: e.message });
  });
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const portalAuth = (req, res, next) => next();
  const loadStudentContext = async () => ({
    studentId: 'PGI-S26-1001',
    profile: { full_name: 'Aarav Sharma' },
    paidTrack: { title: 'Web Development' }
  });

  registerMessagesRoutes(app, {
    db: mockDb,
    auth: mockAuth,
    wrap,
    fail,
    portalAuth,
    loadStudentContext
  });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    // 1. Test Admin GET /api/admin/messages/threads
    const threadsRes = await fetch(`http://localhost:${port}/api/admin/messages/threads`);
    assert.equal(threadsRes.status, 200);
    const threadsJson = await threadsRes.json();
    assert.equal(threadsJson.ok, true);
    assert.equal(threadsJson.threads.length, 2);
    assert.equal(threadsJson.threads[0].studentName, 'Aarav Sharma');
    assert.equal(threadsJson.threads[1].studentName, 'Priya Patel');

    // 2. Test Admin POST /api/admin/messages (Broadcast to community)
    const postRes = await fetch(`http://localhost:${port}/api/admin/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: 'community', content: 'Broadcast test announcement' })
    });
    assert.equal(postRes.status, 200);
    const postJson = await postRes.json();
    assert.equal(postJson.ok, true);
    assert.equal(postJson.message.content, 'Broadcast test announcement');
    assert.equal(postJson.message.channel, 'community');
    assert.equal(postJson.message.senderRole, 'admin');

    // 3. Test Admin GET /api/admin/messages?channel=community
    const getRes = await fetch(`http://localhost:${port}/api/admin/messages?channel=community`);
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.equal(getJson.ok, true);
    const found = getJson.messages.find(m => m.content === 'Broadcast test announcement');
    assert.ok(found);

    // 4. Test Admin POST direct message to student
    const dmRes = await fetch(`http://localhost:${port}/api/admin/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'direct',
        recipientStudentId: 'PGI-S26-1001',
        recipientName: 'Aarav Sharma',
        content: 'Direct test to Aarav'
      })
    });
    assert.equal(dmRes.status, 200);
    const dmJson = await dmRes.json();
    assert.equal(dmJson.ok, true);
    assert.equal(dmJson.message.recipientId, 'PGI-S26-1001');

    // 5. Verify thread includes lastMessage
    const threadsAfter = await (await fetch(`http://localhost:${port}/api/admin/messages/threads`)).json();
    const aaravThread = threadsAfter.threads.find(t => t.studentId === 'PGI-S26-1001');
    assert.equal(aaravThread.lastMessage, 'Direct test to Aarav');
  } finally {
    server.close();
  }
});
