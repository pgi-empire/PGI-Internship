import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { buildCertificatePDF, certificateNumber, verifyCertificateEligibility } from '../certificate.js';
import { parseYouTubeUrl, sharedRecordedVideos, sharedDeletedVideoIds, SYLLABUS_TRACKS, matchesStudentDomain } from '../logic.js';
import { mountAdmin, enrichBatchesWithEnrollmentCounts } from '../admin.js';
import { registerStudentRoutes, signPortalSession } from '../student.js';

test('certificate eligibility validation: strictly enforces 30 hours and 75% attendance', () => {
  // Case 1: Less than 30 hours completed
  const failHours = verifyCertificateEligibility({
    completedHours: 24.0,
    attendancePercentage: 90.0,
    totalRequiredHours: 30.0
  });
  assert.equal(failHours.eligible, false);
  assert.ok(failHours.reason.includes('completed only 24.0 of 30.0'));

  // Case 2: Attendance percentage below 75%
  const failAttendance = verifyCertificateEligibility({
    completedHours: 30.0,
    attendancePercentage: 70.0,
    totalRequiredHours: 30.0
  });
  assert.equal(failAttendance.eligible, false);
  assert.ok(failAttendance.reason.includes('falls below the mandatory 75.0% threshold'));

  // Case 3: Exactly 30 hours and >= 75% attendance -> ELIGIBLE
  const passExact = verifyCertificateEligibility({
    completedHours: 30.0,
    attendancePercentage: 75.0,
    totalRequiredHours: 30.0
  });
  assert.equal(passExact.eligible, true);
  assert.equal(passExact.reason, undefined);

  // Case 4: 30 hours and 92.5% attendance -> ELIGIBLE
  const passHigh = verifyCertificateEligibility({
    completedHours: 30.0,
    attendancePercentage: 92.5,
    totalRequiredHours: 30.0
  });
  assert.equal(passHigh.eligible, true);

  // Case 5: Completed Offline bypasses 30h/75% portal attendance check -> ELIGIBLE
  const passOffline = verifyCertificateEligibility({
    completedHours: 1.0,
    attendancePercentage: 0,
    totalRequiredHours: 30.0,
    mode: 'Completed Offline (30 Hours)'
  });
  assert.equal(passOffline.eligible, true);
  assert.equal(passOffline.completedOffline, true);
});

test('certificate number formatting', () => {
  assert.equal(certificateNumber('PGI-S26-0001'), 'PGI-W26-CERT-0001');
  assert.equal(certificateNumber('PGI-S26-0042'), 'PGI-W26-CERT-0042');
  assert.equal(certificateNumber('PGI-W26-0999'), 'PGI-W26-CERT-0999');
  assert.equal(certificateNumber(undefined, 7), 'PGI-W26-CERT-0007');
});

test('official sample-model portrait certificate PDF generation', async () => {
  const sampleCert = {
    certificateNumber: 'PGI-W26-CERT-0042',
    studentId: 'PGI-S26-0042',
    studentName: 'Priya Sundaram',
    college: 'PSG College of Technology',
    domain: 'Full-Stack Web Development Track',
    duration: '30 Hours',
    mode: 'Online',
    attendancePercentage: 92.5,
    startDate: '2026-11-12',
    endDate: '2026-11-22',
    completionDate: '22 Nov 2026',
    verificationUrl: 'https://plantgreeninertia.com/verify/PGI-W26-CERT-0042'
  };

  const pdfBuffer = await buildCertificatePDF(sampleCert);
  assert.ok(Buffer.isBuffer(pdfBuffer));
  assert.ok(pdfBuffer.length > 1000);
  assert.equal(pdfBuffer.slice(0, 5).toString('ascii'), '%PDF-');
  const { default: mupdf } = await import('mupdf');
  const doc = mupdf.Document.openDocument(pdfBuffer, 'application/pdf');
  const [, , w, h] = doc.loadPage(0).getBounds();
  assert.ok(h > w, `Expected portrait certificate PDF matching sample model, got ${w}x${h}`);
});

test('analytics referral breakdown calculation', () => {
  const sampleApps = [
    { referral_code: 'founder' },
    { referral_code: 'founder' },
    { referral_code: 'founder' },
    { referral_code: 'college_rep' },
    { referral_code: null },
    { referral_code: '' }
  ];

  const map = {};
  sampleApps.forEach(a => {
    const code = a.referral_code ? a.referral_code.trim().toLowerCase() : 'direct';
    map[code] = (map[code] || 0) + 1;
  });

  assert.equal(map['founder'], 3);
  assert.equal(map['college_rep'], 1);
  assert.equal(map['direct'], 2);
});

test('parseYouTubeUrl handles watch, youtu.be, shorts, live, and rejects non-YouTube URLs', () => {
  const w = parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12');
  assert.equal(w.videoId, 'dQw4w9WgXcQ');
  assert.equal(w.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');

  const s = parseYouTubeUrl('https://youtu.be/M7lc1UVf-VE?si=abc');
  assert.equal(s.videoId, 'M7lc1UVf-VE');

  const sh = parseYouTubeUrl('https://youtube.com/shorts/aqz-KE-bpKQ');
  assert.equal(sh.videoId, 'aqz-KE-bpKQ');

  const lv = parseYouTubeUrl('https://www.youtube.com/live/5qap5aO4i9A');
  assert.equal(lv.videoId, '5qap5aO4i9A');

  assert.equal(parseYouTubeUrl('https://vimeo.com/123456'), null);
  assert.equal(parseYouTubeUrl('not a url'), null);
});

test('all 13 curriculum tracks match PDF 10-day 30h structure and strict domain video matching', () => {
  assert.equal(SYLLABUS_TRACKS.length, 13);
  for (const t of SYLLABUS_TRACKS) {
    assert.ok(t.overview && t.overview.length > 20, `Expected PDF overview for ${t.title}`);
    assert.ok(Array.isArray(t.toolsCovered) && t.toolsCovered.length >= 3, `Expected toolsCovered for ${t.title}`);
    assert.equal(t.modules.length, 10, `Expected 10 modules for ${t.title}`);
    assert.equal(t.modules.reduce((s, m) => s + m.hours, 0), 30, `Expected 30h for ${t.title}`);
    t.modules.forEach((m, i) => {
      assert.equal(m.day, i + 1, `Expected sequential Day ${i + 1} for ${t.title}`);
      assert.ok(m.title && m.description && m.project, `Expected PDF title, description, project on Day ${m.day} of ${t.title}`);
      assert.ok(Array.isArray(m.topics) && m.topics.length >= 3, `Expected topics on Day ${m.day} of ${t.title}`);
    });
  }
  assert.equal(SYLLABUS_TRACKS.find(t => t.id === 'tech-web')?.modules[0]?.title, 'Introduction to Web Development & HTML');
  assert.equal(SYLLABUS_TRACKS.find(t => t.id === 'nontech-sales')?.modules[9]?.title, 'Sales Mini Project & Review');
  assert.equal(matchesStudentDomain('Marketing', 'Digital Marketing'), false);
  assert.equal(matchesStudentDomain('Digital Marketing', 'Digital Marketing'), true);
  assert.equal(matchesStudentDomain('Python Programming', ''), false);
  assert.equal(matchesStudentDomain('all', 'Python Programming'), false);
});

test('admin recorded video upload via YouTube link publishes strictly to chosen domain and supports deletion', async () => {
  const prevVids = [...sharedRecordedVideos];
  const prevDeleted = new Set(sharedDeletedVideoIds);
  sharedRecordedVideos.length = 0;
  sharedDeletedVideoIds.clear();

  const recordedTable = [];
  const auditLogs = [];
  const makeQuery = (table) => {
    const q = {
      _filters: [], _op: 'select', _payload: null,
      select() { return q; },
      eq(c, v) { q._filters.push(r => r[c] === v); return q; },
      neq() { return q; },
      in() { return q; },
      order() { return q; },
      limit() { return q; },
      insert(p) { q._op = 'insert'; q._payload = p; return q; },
      delete() { q._op = 'delete'; return q; },
      async maybeSingle() { const res = await q._exec(); return { data: res.data?.[0] || null, error: null }; },
      async single() { const res = await q._exec(); return { data: res.data?.[0] || null, error: null }; },
      then(resolve) { return q._exec().then(resolve); },
      async _exec() {
        if (table === 'recorded_videos') {
          if (q._op === 'insert') { recordedTable.unshift(q._payload); return { data: [q._payload], error: null }; }
          if (q._op === 'delete') {
            for (let i = recordedTable.length - 1; i >= 0; i--) {
              if (q._filters.every(fn => fn(recordedTable[i]))) recordedTable.splice(i, 1);
            }
            return { data: [], error: null };
          }
          return { data: [...recordedTable], error: null };
        }
        if (table === 'admin_audit_logs' && q._op === 'insert') { auditLogs.push(q._payload); return { data: [q._payload], error: null }; }
        if (table === 'profiles') return { data: [{ id: 'admin-1', role: 'admin', full_name: 'Admin' }], error: null };
        if (table === 'enrollments') return { data: [{ id: 'enr-t', user_id: 'admin-1', student_id: 'PGI-S26-9999', status: 'active' }], error: null };
        if (table === 'internship_applications') return { data: [{ email: 'stu@test.edu', domain_name: 'Python Programming', mode: 'Online' }], error: null };
        return { data: [], error: null };
      }
    };
    return q;
  };
  const fakeDb = { from: makeQuery, auth: { admin: { listUsers: async () => ({ data: { users: [] }, error: null }) } } };

  const app = express();
  app.use(express.json());
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const wrap = f => (req, res, next) => f(req, res, next).catch(e => res.status(e.status || 400).json({ error: e.message }));
  const auth = (req, _res, next) => { req.user = { id: 'admin-1', email: 'stu@test.edu', user_metadata: {} }; next(); };
  mountAdmin({ app, db: fakeDb, auth, wrap, fail, reportData: async () => ({}), sendPdf: () => {}, buildReportPDF: async () => Buffer.alloc(0), reportId: () => 'R1' });
  registerStudentRoutes(app, { db: fakeDb, auth, wrap, fail, localApplications: new Map(), onAuth: () => {} });

  const srv = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const bad = await fetch(`${base}/api/admin/videos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Bad Link', youtubeUrl: 'https://example.com/video.mp4', track: 'Python Programming' })
    });
    assert.equal(bad.status, 400);

    const badAll = await fetch(`${base}/api/admin/videos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'No Domain', youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ', track: 'all' })
    });
    assert.equal(badAll.status, 400);

    const addPy = await (await fetch(`${base}/api/admin/videos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Python Functions Workshop',
        youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
        track: 'Python Programming',
        mode: 'Online',
        sessionNumber: 'Module 02',
        duration: '45 mins'
      })
    })).json();
    assert.equal(addPy.ok, true);
    assert.equal(addPy.video.youtube_id, 'dQw4w9WgXcQ');

    await fetch(`${base}/api/admin/videos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Marketing Only Lecture',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        track: 'Digital Marketing',
        mode: 'Online'
      })
    });

    const adminList = await (await fetch(`${base}/api/admin/videos`)).json();
    assert.equal(adminList.length, 2);

    const mat = await (await fetch(`${base}/api/student/materials`, {
      headers: { 'X-Portal-Session': signPortalSession('admin-1', 'PGI-S26-9999') }
    })).json();
    assert.equal(mat.recordings.length, 1);
    assert.equal(mat.recordings[0].title, 'Python Functions Workshop');
    assert.equal(mat.recordings[0].embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');

    const del = await (await fetch(`${base}/api/admin/videos/${encodeURIComponent(addPy.video.id)}`, { method: 'DELETE' })).json();
    assert.equal(del.ok, true);
    assert.equal((await (await fetch(`${base}/api/admin/videos`)).json()).length, 1);
  } finally {
    srv.close();
    sharedRecordedVideos.length = 0;
    sharedRecordedVideos.push(...prevVids);
    sharedDeletedVideoIds.clear();
    prevDeleted.forEach(x => sharedDeletedVideoIds.add(x));
  }
});

test('batch enrollment counts aggregate real enrollments and exclude test/cancelled rows', async () => {
  const batches = [
    { id: 'b-vj', name: 'Vijayadashami', slug: 'vijayadashami', seats_limit: 60, enrolled_count: 0 },
    { id: 'b-dw', name: 'Diwali', slug: 'diwali', seats_limit: 60, enrolled_count: 0 },
    { id: 'b-wi', name: 'Winter Internship 2026', slug: 'winter-2026', seats_limit: 60, enrolled_count: 0 }
  ];
  const enrollments = [
    { id: 'e1', user_id: 'u1', batch_id: 'b-vj', status: 'active', is_test: false, amount_paise: 99900 },
    { id: 'e2', user_id: 'u2', batch_id: 'b-vj', status: 'active', is_test: false, amount_paise: 119900 },
    { id: 'e2-dup', user_id: 'u2', batch_id: 'b-vj', status: 'active', is_test: false, amount_paise: 119900 },
    { id: 'e3', user_id: 'u3', batch_id: 'b-vj', status: 'cancelled', is_test: false, amount_paise: 99900 },
    { id: 'e4', user_id: 'u4', batch_id: 'b-wi', status: 'active', is_test: false, amount_paise: 0 },
    { id: 'e5', user_id: 'u5', batch_id: 'b-wi', status: 'active', is_test: true, coupon_code: 'PGITEST1', amount_paise: 100 },
    { id: 'e6', user_id: 'u6', batch_id: 'b-wi', status: 'active', is_test: true, coupon_code: 'PGITEST1', amount_paise: 100 }
  ];

  const enriched = enrichBatchesWithEnrollmentCounts(batches, enrollments);
  assert.equal(enriched[0].enrolled_count, 2);
  assert.equal(enriched[0].test_enrolled_count, 0);
  assert.equal(enriched[1].enrolled_count, 0);
  assert.equal(enriched[2].enrolled_count, 1);
  assert.equal(enriched[2].test_enrolled_count, 2);

  const mockDb = {
    from(table) {
      return {
        select() { return this; },
        eq() { return this; },
        order() {
          return Promise.resolve({ data: table === 'batches' ? batches : enrollments, error: null });
        },
        single() {
          return Promise.resolve({ data: { role: 'admin' }, error: null });
        },
        then(resolve, reject) {
          return Promise.resolve({ data: table === 'batches' ? batches : enrollments, error: null }).then(resolve, reject);
        }
      };
    }
  };

  const app = express();
  mountAdmin({
    app,
    db: mockDb,
    auth: (req, _res, next) => { req.user = { id: 'admin-1', email: 'admin@plantgreeninertia.com' }; next(); },
    wrap: fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next),
    fail: (code, msg) => Object.assign(new Error(msg), { status: code }),
    reportData: async () => ({}),
    sendPdf: () => {},
    buildReportPDF: async () => Buffer.alloc(0),
    reportId: () => 'R1'
  });

  const srv = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const res = await fetch(`${base}/api/admin/batches`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.length, 3);
    assert.equal(data[0].enrolled_count, 2);
    assert.equal(data[1].enrolled_count, 0);
    assert.equal(data[2].enrolled_count, 1);
    assert.equal(data[2].test_enrolled_count, 2);
  } finally {
    srv.close();
  }
});

test('DELETE /api/admin/students/:id removes only target student across tables and preserves other cohorts and admins', async () => {
  const { default: express } = await import('express');
  const { mountAdmin } = await import('../admin.js');

  const uidA = '11111111-1111-4111-8111-111111111111';
  const uidB = '22222222-2222-4222-8222-222222222222';
  const adminUid = '99999999-9999-4999-8999-999999999999';

  const tables = {
    profiles: [
      { id: adminUid, role: 'admin', full_name: 'Admin' },
      { id: uidA, role: 'student', student_id: 'PGI-S26-1001', full_name: 'Remove Me' },
      { id: uidB, role: 'student', student_id: 'PGI-S25-0026', full_name: 'Vijayadashami Fellow' }
    ],
    internship_applications: [
      { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', application_id: 'PGI-W26-1001', email: 'removeme@test.com', full_name: 'Remove Me' },
      { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', application_id: 'PGI-V25-0026', email: 'vijayadashami@test.com', full_name: 'Vijayadashami Fellow' }
    ],
    enrollments: [
      { id: 'e1', user_id: uidA, student_id: 'PGI-S26-1001', batch_id: 'w26' },
      { id: 'e2', user_id: uidB, student_id: 'PGI-S25-0026', batch_id: 'vijayadashami' }
    ],
    assessment_attempts: [{ id: 'att-1', user_id: uidA }, { id: 'att-2', user_id: uidB }],
    scholarship_coupons: [
      { id: 'c1', user_id: uidA, code: 'PGI-W26-ABCD' },
      { id: 'c-test', user_id: uidA, code: 'PGITEST1' },
      { id: 'c2', user_id: uidB, code: 'PGI-V25-KEEP' }
    ],
    payment_orders: [{ id: 'po1', user_id: uidA }, { id: 'po2', user_id: uidB }],
    certificates: [{ id: 'cert1', user_id: uidA, student_id: 'PGI-S26-1001' }, { id: 'cert2', user_id: uidB, student_id: 'PGI-S25-0026' }],
    student_attendance: [{ id: 'sa1', user_id: uidA, student_id: 'PGI-S26-1001' }, { id: 'sa2', user_id: uidB, student_id: 'PGI-S25-0026' }],
    student_assignments: [],
    student_projects: [],
    proctoring_violations: [{ id: 'pv1', attempt_id: 'att-1' }, { id: 'pv2', attempt_id: 'att-2' }],
    responses: [],
    admin_audit_logs: []
  };
  const deletedAuth = [];

  const mockDb = {
    auth: {
      admin: {
        getUserById: async id => ({ data: { user: id === uidA || id === uidB || id === adminUid ? { id } : null }, error: null }),
        listUsers: async () => ({ data: { users: [{ id: uidA, email: 'removeme@test.com' }, { id: uidB, email: 'vijayadashami@test.com' }] }, error: null }),
        deleteUser: async id => { deletedAuth.push(id); return { error: null }; }
      }
    },
    from(table) {
      const filters = [];
      let op = 'select';
      let payload = null;
      const match = r => filters.every(([k, v, kind]) => {
        if (kind === 'eq') return String(r[k] ?? '') === String(v ?? '');
        if (kind === 'neq') return String(r[k] ?? '') !== String(v ?? '');
        if (kind === 'ilike') return String(r[k] ?? '').toLowerCase() === String(v ?? '').toLowerCase();
        if (kind === 'in') return v.includes(r[k]);
        return true;
      });
      const exec = () => {
        const list = tables[table] || (tables[table] = []);
        if (op === 'insert') {
          list.push(payload);
          return { data: [payload], error: null };
        }
        if (op === 'delete') {
          const kept = [];
          const removed = [];
          for (const r of list) (match(r) ? removed : kept).push(r);
          tables[table] = kept;
          return { data: removed, error: null };
        }
        return { data: list.filter(match), error: null };
      };
      const q = {
        select() { return q; },
        delete() { op = 'delete'; return q; },
        insert(p) { op = 'insert'; payload = p; return q; },
        eq(k, v) { filters.push([k, v, 'eq']); return q; },
        neq(k, v) { filters.push([k, v, 'neq']); return q; },
        ilike(k, v) { filters.push([k, v, 'ilike']); return q; },
        in(k, v) { filters.push([k, v, 'in']); return q; },
        single() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        maybeSingle() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        then(res, rej) { return Promise.resolve(exec()).then(res, rej); }
      };
      return q;
    }
  };

  const app = express();
  app.use(express.json());
  mountAdmin({
    app,
    db: mockDb,
    auth: (req, _res, next) => { req.user = { id: adminUid, email: 'admin@plantgreeninertia.com' }; next(); },
    wrap: fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next),
    fail: (code, msg) => Object.assign(new Error(msg), { status: code }),
    reportData: async () => ({}),
    sendPdf: () => {},
    buildReportPDF: async () => Buffer.alloc(0),
    reportId: () => 'R1'
  });
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }));

  const srv = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    // 1. Refuse deleting admin self
    const selfRes = await fetch(`${base}/api/admin/students/${adminUid}`, { method: 'DELETE' });
    assert.equal(selfRes.status, 400);

    // 2. Delete target student uidA
    const res = await fetch(`${base}/api/admin/students/${uidA}?email=removeme%40test.com&studentId=PGI-S26-1001&applicationId=PGI-W26-1001`, { method: 'DELETE' });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.deletedAuthUser, true);
    assert.deepEqual(deletedAuth, [uidA]);

    // Target rows removed while Vijayadashami (uidB) & PGITEST1 stay intact
    assert.equal(tables.enrollments.length, 1);
    assert.equal(tables.enrollments[0].user_id, uidB);
    assert.equal(tables.internship_applications.length, 1);
    assert.equal(tables.internship_applications[0].email, 'vijayadashami@test.com');
    assert.equal(tables.certificates.length, 1);
    assert.equal(tables.student_attendance.length, 1);
    assert.equal(tables.proctoring_violations.length, 1);
    assert.ok(tables.scholarship_coupons.some(c => c.code === 'PGITEST1'));
    assert.ok(tables.scholarship_coupons.some(c => c.user_id === uidB));
  } finally {
    srv.close();
  }
});

test('POST /api/admin/coupons creates custom coupon with member limit, custom pricing, and expiration', async () => {
  const tables = {
    profiles: [{ id: 'adm-1', role: 'admin' }],
    batches: [{ id: 'w26', name: 'Winter', status: 'active', slug: 'winter-2026' }],
    scholarship_coupons: [],
    admin_audit_logs: []
  };

  const fakeDb = {
    auth: { admin: { listUsers: async () => ({ data: { users: [] }, error: null }) } },
    from(table) {
      const filters = [];
      let op = 'select';
      let payload = null;
      const match = r => filters.every(([k, v, kind]) => {
        if (kind === 'eq') return String(r[k] ?? '') === String(v ?? '');
        return true;
      });
      const exec = () => {
        const list = tables[table] || (tables[table] = []);
        if (op === 'insert') {
          const rows = Array.isArray(payload) ? payload : [payload];
          const created = rows.map((r, i) => ({ id: 'cpn-' + (list.length + i + 1), ...r }));
          list.push(...created);
          return { data: created, error: null };
        }
        return { data: list.filter(match), error: null };
      };
      const q = {
        select() { return q; },
        insert(p) { op = 'insert'; payload = p; return q; },
        eq(k, v) { filters.push([k, v, 'eq']); return q; },
        neq(k, v) { filters.push([k, v, 'neq']); return q; },
        or() { return q; },
        order() { return q; },
        limit() { return q; },
        single() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        maybeSingle() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        then(res, rej) { return Promise.resolve(exec()).then(res, rej); }
      };
      return q;
    }
  };

  const app = express();
  app.use(express.json());
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const auth = (req, _res, next) => {
    req.user = { id: 'adm-1', email: 'admin@pgi.test', user_metadata: { role: 'admin' } };
    next();
  };

  mountAdmin({ app, db: fakeDb, auth, wrap, fail });
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }));

  const srv = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = srv.address();
    const base = `http://127.0.0.1:${addr.port}`;

    // 1. Create a 5-member coupon for ₹499
    const createRes = await fetch(`${base}/api/admin/coupons`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: 'SPECIAL50',
        pricingType: 'fixed',
        amountRupees: 499,
        maxUses: 5,
        expiresInHours: 48
      })
    });
    assert.equal(createRes.status, 200);
    const created = await createRes.json();
    assert.equal(created.ok, true);
    assert.equal(created.coupon.code, 'SPECIAL50');
    assert.equal(created.coupon.payableRupees, 499);
    assert.equal(created.coupon.maxUses, 5);
    assert.equal(created.coupon.isReusable, true);

    // 2. GET /coupons returns it with custom fields
    const getRes = await fetch(`${base}/api/admin/coupons`);
    assert.equal(getRes.status, 200);
    const list = await getRes.json();
    const found = list.find(c => c.code === 'SPECIAL50');
    assert.ok(found);
    assert.equal(found.maxUses, 5);
    assert.equal(found.fixedPayablePaise, 49900);
    assert.equal(found.status, 'active');
  } finally {
    srv.close();
  }
});

test('question bank management: supports separate track categories (tech vs non-tech) in creation and update', async () => {
  const tables = {
    profiles: [{ id: 'adm-1', role: 'admin' }],
    questions: [
      {
        id: 'q-tech-1',
        text: 'What is Python list comprehension?',
        options: [{ id: 'a', text: 'Syntax sugar' }, { id: 'b', text: 'Loop error' }],
        correct_option_id: 'a',
        marks: 5,
        question_set: 1,
        category: 'tech',
        active: true
      }
    ],
    admin_audit_logs: []
  };

  const fakeDb = {
    auth: { admin: { listUsers: async () => ({ data: { users: [] }, error: null }) } },
    from(table) {
      const filters = [];
      let op = 'select';
      let payload = null;
      const match = r => filters.every(([k, v, kind]) => {
        if (kind === 'eq') return String(r[k] ?? '') === String(v ?? '');
        return true;
      });
      const exec = () => {
        const list = tables[table] || (tables[table] = []);
        if (op === 'insert') {
          const rows = Array.isArray(payload) ? payload : [payload];
          const created = rows.map((r, i) => ({ id: 'q-' + (list.length + i + 1), ...r }));
          list.push(...created);
          return { data: created, error: null };
        }
        if (op === 'update') {
          const matched = list.filter(match);
          matched.forEach(r => Object.assign(r, payload));
          return { data: matched, error: null };
        }
        return { data: list.filter(match), error: null };
      };
      const q = {
        select() { return q; },
        insert(p) { op = 'insert'; payload = p; return q; },
        update(p) { op = 'update'; payload = p; return q; },
        eq(k, v) { filters.push([k, v, 'eq']); return q; },
        neq(k, v) { filters.push([k, v, 'neq']); return q; },
        or() { return q; },
        order() { return q; },
        limit() { return q; },
        single() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        maybeSingle() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        then(res, rej) { return Promise.resolve(exec()).then(res, rej); }
      };
      return q;
    }
  };

  const app = express();
  app.use(express.json());
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const auth = (req, _res, next) => {
    req.user = { id: 'adm-1', email: 'admin@pgi.test' };
    next();
  };

  mountAdmin({ app, db: fakeDb, auth, wrap, fail });
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }));

  const srv = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const base = `http://127.0.0.1:${srv.address().port}`;

    // 1. Create a Non-Tech question
    const resCreate = await fetch(`${base}/api/admin/questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'Which principle focuses on human-centered design in UI/UX?',
        options: [
          { id: 'a', text: 'Empathy and usability' },
          { id: 'b', text: 'Compiler optimization' }
        ],
        correct_option_id: 'a',
        marks: 5,
        question_set: 1,
        category: 'non-tech'
      })
    });
    assert.equal(resCreate.status, 200);
    const nonTechQ = await resCreate.json();
    assert.equal(nonTechQ.category, 'non-tech');
    assert.equal(nonTechQ.text, 'Which principle focuses on human-centered design in UI/UX?');

    // 2. Update existing question to verify category update
    const resUpdate = await fetch(`${base}/api/admin/questions/${nonTechQ.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        marks: 4
      })
    });
    assert.equal(resUpdate.status, 200);
    const updatedQ = await resUpdate.json();
    assert.equal(updatedQ.marks, 4);
    assert.equal(updatedQ.category, 'non-tech');

    // 3. GET /api/admin/questions returns both tracks
    const resList = await fetch(`${base}/api/admin/questions`);
    assert.equal(resList.status, 200);
    const list = await resList.json();
    assert.equal(list.length, 2);
    assert.equal(list.filter(q => q.category === 'tech').length, 1);
    assert.equal(list.filter(q => q.category === 'non-tech').length, 1);
  } finally {
    srv.close();
  }
});

test('POST /api/admin/students (GPay) and POST /api/admin/students/:id/record-payment (Cash) enroll students and prevent duplicates', async () => {
  let stuSeq = 1060;
  let recSeq = 1060;
  const authUsers = [
    {
      id: 'existing-stu-1',
      email: 'kavin@college.edu',
      user_metadata: { application_id: 'PGI-W26-0410', dob: '2005-08-14', full_name: 'Kavin R' }
    }
  ];
  const tables = {
    profiles: [
      { id: 'adm-1', role: 'admin' },
      { id: 'existing-stu-1', full_name: 'Kavin R', phone: '9876501234', phone_norm: '9876501234', role: 'student', student_id: null }
    ],
    batches: [{ id: 'batch-w26', name: 'Winter Internship 2026', status: 'active' }],
    courses: [
      { id: 'crs-ai', title: 'Artificial Intelligence & Machine Learning', duration: '10 Days (30 Hours)' },
      { id: 'crs-web', title: 'Web Development & Full Stack Development', duration: '10 Days (30 Hours)' }
    ],
    internship_applications: [
      {
        id: 'app-existing-1',
        application_id: 'PGI-W26-0410',
        full_name: 'Kavin R',
        email: 'kavin@college.edu',
        phone: '9876501234',
        phone_norm: '9876501234',
        dob: '2005-08-14',
        college: 'PSG Tech',
        domain_type: 'Technical',
        domain_name: 'Web Development & Full Stack Development',
        mode: 'Online',
        status: 'submitted'
      }
    ],
    scholarship_coupons: [
      { id: 'cpn-kavin', user_id: 'existing-stu-1', student_email: 'kavin@college.edu', application_id: 'PGI-W26-0410', code: 'WIN-KAVIN1', status: 'active', times_used: 0 }
    ],
    payment_orders: [],
    enrollments: [],
    admin_audit_logs: []
  };

  const fakeDb = {
    rpc: async fn => {
      if (fn === 'next_student_id') return { data: `PGI-S26-${++stuSeq}`, error: null };
      if (fn === 'next_receipt_no') return { data: `REC-PGI-W26-${++recSeq}`, error: null };
      if (fn === 'next_pgi_application_id') return { data: 'PGI-W26-0499', error: null };
      return { data: null, error: null };
    },
    auth: {
      admin: {
        listUsers: async () => ({ data: { users: authUsers }, error: null }),
        getUserById: async id => ({ data: { user: authUsers.find(u => u.id === id) || null }, error: null }),
        createUser: async payload => {
          const u = { id: 'auth-new-' + (authUsers.length + 1), email: payload.email, password: payload.password, user_metadata: payload.user_metadata || {} };
          authUsers.push(u);
          return { data: { user: u }, error: null };
        },
        updateUserById: async (id, payload) => {
          const u = authUsers.find(x => x.id === id);
          if (u) {
            if (payload.user_metadata) u.user_metadata = payload.user_metadata;
            if (payload.password) u.password = payload.password;
          }
          return { data: { user: u }, error: null };
        }
      }
    },
    from(table) {
      const filters = [];
      let op = 'select';
      let payload = null;
      const match = r => filters.every(([k, v, kind]) => {
        if (kind === 'eq') return String(r[k] ?? '') === String(v ?? '');
        if (kind === 'ilike') return String(r[k] ?? '').toLowerCase() === String(v ?? '').toLowerCase();
        return true;
      });
      const exec = () => {
        const list = tables[table] || (tables[table] = []);
        if (op === 'insert') {
          const rows = Array.isArray(payload) ? payload : [payload];
          const created = rows.map((r, i) => ({ id: r.id || `${table}-${list.length + i + 1}`, ...r }));
          list.push(...created);
          return { data: created, error: null };
        }
        if (op === 'upsert') {
          const rows = Array.isArray(payload) ? payload : [payload];
          const out = [];
          for (const r of rows) {
            const idx = list.findIndex(x => x.id === r.id);
            if (idx >= 0) { list[idx] = { ...list[idx], ...r }; out.push(list[idx]); }
            else { list.push(r); out.push(r); }
          }
          return { data: out, error: null };
        }
        if (op === 'update') {
          const updated = [];
          for (let i = 0; i < list.length; i++) {
            if (match(list[i])) {
              list[i] = { ...list[i], ...payload };
              updated.push(list[i]);
            }
          }
          return { data: updated, error: null };
        }
        return { data: list.filter(match), error: null };
      };
      const q = {
        select() { return q; },
        insert(p) { op = 'insert'; payload = p; return q; },
        upsert(p) { op = 'upsert'; payload = p; return q; },
        update(p) { op = 'update'; payload = p; return q; },
        eq(k, v) { filters.push([k, v, 'eq']); return q; },
        ilike(k, v) { filters.push([k, v, 'ilike']); return q; },
        or() { return q; },
        order() { return q; },
        limit() { return q; },
        single() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        maybeSingle() { const r = exec(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
        then(res, rej) { return Promise.resolve(exec()).then(res, rej); }
      };
      return q;
    }
  };

  const app = express();
  app.use(express.json());
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const auth = (req, _res, next) => { req.user = { id: 'adm-1', email: 'admin@pgi.test' }; next(); };

  mountAdmin({ app, db: fakeDb, auth, wrap, fail });
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }));

  const srv = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;

    // 1. Add new walk-in GPay student (no email provided)
    const gpayRes = await fetch(`${base}/api/admin/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentMethod: 'gpay',
        fullName: 'Meenakshi S',
        phone: '9876543210',
        college: 'MIT Chennai',
        domainName: 'AI & ML',
        mode: 'Offline',
        amountRupees: 999,
        adminNotes: 'Paid via GPay at desk'
      })
    });
    assert.equal(gpayRes.status, 200);
    const gpayData = await gpayRes.json();
    assert.equal(gpayData.ok, true);
    assert.equal(gpayData.enrolled, true);
    assert.equal(gpayData.paymentMethod, 'gpay');
    assert.equal(gpayData.studentId, 'PGI-S26-1061');
    assert.equal(gpayData.receiptNo, 'REC-PGI-W26-1061');
    assert.equal(gpayData.domainName, 'Artificial Intelligence & Machine Learning');
    assert.equal(gpayData.mode, 'Offline');
    assert.ok(gpayData.secretKey.startsWith('PGI-'));
    assert.equal(tables.payment_orders.length, 1);
    assert.equal(tables.payment_orders[0].amount_paise, 99900);
    assert.equal(tables.enrollments.length, 1);

    // 2. Record Cash payment for existing unpaid applicant (Kavin R)
    const cashRes = await fetch(`${base}/api/admin/students/existing-stu-1/record-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentMethod: 'cash',
        fullName: 'Kavin R',
        email: 'kavin@college.edu',
        phone: '9876501234',
        amountRupees: 499,
        applicationId: 'PGI-W26-0410'
      })
    });
    assert.equal(cashRes.status, 200);
    const cashData = await cashRes.json();
    assert.equal(cashData.ok, true);
    assert.equal(cashData.enrolled, true);
    assert.equal(cashData.paymentMethod, 'cash');
    assert.equal(cashData.studentId, 'PGI-S26-1062');
    assert.equal(cashData.amountRupees, 499);
    assert.equal(tables.scholarship_coupons[0].status, 'redeemed');
    assert.equal(tables.internship_applications[0].status, 'enrolled');
    assert.equal(authUsers[0].password, undefined, 'DOB password must not be overwritten');

    // 3. Re-recording payment for already-enrolled student returns 409
    const dupRes = await fetch(`${base}/api/admin/students/existing-stu-1/record-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentMethod: 'gpay',
        fullName: 'Kavin R',
        phone: '9876501234',
        amountRupees: 999
      })
    });
    assert.equal(dupRes.status, 409);
  } finally {
    srv.close();
  }
});
