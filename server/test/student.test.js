import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { registerStudentRoutes, signPortalSession } from '../student.js';
import { pickQuestions, shuffle, resolveAssessmentCategory, resolveEnrolledCourseTrack, resolveModeAndTiming } from '../logic.js';
import { buildProjectReportPDF } from '../project_report.js';
import { buildPasswordResetEmailHtml, buildPasswordResetEmailText } from '../email.js';

test('password recovery email template rendering', () => {
  const data = {
    name: 'Priya Sundaram',
    studentId: 'PGI-S26-0042',
    email: 'priya.s@example.com',
    resetUrl: 'https://plantgreeninertia.com/login.html?token=test_reset_token_123&email=priya.s%40example.com'
  };

  const html = buildPasswordResetEmailHtml(data);
  assert.ok(html.includes('Priya Sundaram'));
  assert.ok(html.includes('PGI-S26-0042'));
  assert.ok(html.includes('test_reset_token_123'));
  assert.ok(html.includes('Reset My Password'));
  assert.ok(html.includes('1 hour'));

  const text = buildPasswordResetEmailText(data);
  assert.ok(text.includes('Priya Sundaram'));
  assert.ok(text.includes('PGI-S26-0042'));
  assert.ok(text.includes('test_reset_token_123'));
});

test('attendance calculation: present/absent days, percentage, and 30-hour progress', () => {
  const sampleRecords = [
    { day_number: 1, hours_logged: 3.0, status: 'present' },
    { day_number: 2, hours_logged: 3.0, status: 'present' },
    { day_number: 3, hours_logged: 3.0, status: 'present' },
    { day_number: 4, hours_logged: 0.0, status: 'absent' },
    { day_number: 5, hours_logged: 3.0, status: 'present' },
    { day_number: 6, hours_logged: 3.0, status: 'present' },
    { day_number: 7, hours_logged: 3.0, status: 'present' },
    { day_number: 8, hours_logged: 3.0, status: 'present' }
  ];

  const presentDays = sampleRecords.filter(r => r.status === 'present').length;
  const absentDays = sampleRecords.filter(r => r.status === 'absent').length;
  const completedHours = sampleRecords.filter(r => r.status === 'present').reduce((acc, r) => acc + r.hours_logged, 0);
  const totalDays = sampleRecords.length;
  const attendancePct = Math.round((presentDays / (presentDays + absentDays)) * 100);
  const progressPct = Math.min(100, Math.round((completedHours / 30.0) * 100));

  assert.equal(presentDays, 7);
  assert.equal(absentDays, 1);
  assert.equal(totalDays, 8);
  assert.equal(completedHours, 21.0);
  assert.equal(attendancePct, 88); // 7/8 = 87.5% -> 88%
  assert.equal(progressPct, 70); // 21/30 = 70%
  assert.ok(completedHours <= 30.0);
  assert.ok(attendancePct >= 75); // Meets 75% certificate qualification threshold
});

test('1-page project report PDF generation', async () => {
  const sampleReportData = {
    documentId: 'REP-PGI-W26-0042',
    studentId: 'PGI-S26-0042',
    name: 'Priya Sundaram',
    email: 'priya.s@example.com',
    college: 'PSG College of Technology',
    department: 'Information Technology',
    domainName: 'Full-Stack Web Development & Cloud Architecture',
    domainType: 'Technical',
    mode: 'Online (4:00 PM – 6:00 PM)',
    duration: '30 Hours',
    title: 'Cloud-Native E-Commerce & Secure Razorpay Payment Gateway Pipeline',
    mentorName: 'DHAKSHANA MOORTHY, Mentor',
    abstract: 'Engineered an end-to-end full-stack web application featuring reactive user interfaces, cryptographic payment verification via Razorpay HMAC-SHA256 signatures, automated PDF receipt dispatch, and production deployment on Render.',
    technologies: ['HTML5', 'CSS3 Flexbox/Grid', 'JavaScript ES6+', 'Node.js Express', 'PostgreSQL RLS', 'Razorpay API', 'Render Cloud'],
    methodologies: ['REST API Microservices Architecture', 'Idempotent Webhook Processing', 'Row-Level Security Sandboxing', 'Lighthouse Accessibility Audit']
  };

  const pdfBuffer = await buildProjectReportPDF(sampleReportData);
  assert.ok(Buffer.isBuffer(pdfBuffer));
  assert.ok(pdfBuffer.length > 1000);
  // Verify PDF header magic bytes "%PDF-"
  assert.equal(pdfBuffer.slice(0, 5).toString('ascii'), '%PDF-');

  const mupdf = (await import('mupdf')).default;
  const domainCases = [
    ['Web Development & Cloud Deployment', 'Technical', 'Full-Stack Responsive Web Platform'],
    ['Mobile App Development', 'Technical', 'Cross-Platform Android Utility'],
    ['Digital Operations & Agile Management', 'Non-Technical', 'Enterprise Digital Operations Workflow'],
    ['Business Analysis & Tech Communication', 'Non-Technical', 'Enterprise Business Requirements Dossier'],
    ['Digital Growth & Product Marketing', 'Non-Technical', 'Omnichannel Digital Growth Funnel']
  ];
  for (const [domName, domType, expectedTitlePart] of domainCases) {
    const buf = await buildProjectReportPDF({
      studentId: 'PGI-S26-1002',
      name: 'Dhakshana Moorthy',
      courseTitle: domName,
      domainName: domName,
      domainType: domType,
      mode: 'Offline'
    });
    const doc = mupdf.Document.openDocument(buf, 'application/pdf');
    assert.equal(doc.countPages(), 1, `${domName} report must fit strictly on 1 page`);
    const pageText = doc.loadPage(0).toStructuredText('preserve-whitespace').asText();
    assert.ok(pageText.includes(expectedTitlePart), `${domName} report must match its domain project`);
    assert.equal((pageText.match(/30 Hours/g) || []).length, 1, 'Training mode must not duplicate (30 Hours)');
  }
});

test('student identifier resolution logic: email vs student ID format', () => {
  const isEmail = ident => String(ident || '').includes('@');
  const isStudentId = ident => /^PGI-[S|W]\d{2}-\d{4}$/i.test(String(ident || '').trim());

  assert.equal(isEmail('student@example.com'), true);
  assert.equal(isEmail('PGI-S26-0001'), false);
  assert.equal(isStudentId('PGI-S26-0001'), true);
  assert.equal(isStudentId('pgi-s26-0042'), true);
  assert.equal(isStudentId('PGI-W26-0001'), true);
  assert.equal(isStudentId('student@example.com'), false);
});

test('curriculum structure: 30 hours per track across 10 modules', () => {
  const sampleTrack = {
    id: 'tech-web',
    domainType: 'Technical',
    title: 'Full-Stack Web Development Track',
    duration: '30 Hours (10 Modules)',
    modules: [
      { day: 1, hours: 3, title: 'Web Fundamentals & Semantic HTML5' },
      { day: 2, hours: 3, title: 'Modern CSS3, Flexbox & Grid Systems' },
      { day: 3, hours: 3, title: 'JavaScript ES6+ & Asynchronous Pipelines' },
      { day: 4, hours: 3, title: 'Git & Distributed Version Control' },
      { day: 5, hours: 3, title: 'Node.js & Express API Microservices' },
      { day: 6, hours: 3, title: 'Database Schema & Relational Integrity' },
      { day: 7, hours: 3, title: 'Component Engineering & UI Frameworks' },
      { day: 8, hours: 3, title: 'Payment Gateways & Webhook Security' },
      { day: 9, hours: 3, title: 'Capstone Real-World Project Sprint' },
      { day: 10, hours: 3, title: 'Project Report Defense & Certification' }
    ]
  };

  assert.equal(sampleTrack.modules.length, 10);
  const totalHours = sampleTrack.modules.reduce((sum, m) => sum + m.hours, 0);
  assert.equal(totalHours, 30);
});

test('student portal login rejects assessment email & DOB and only unlocks paid fellows via Private Key (Student ID) + Secret Key', async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevAnon = process.env.SUPABASE_ANON_KEY;
  const prevEnv = process.env.NODE_ENV;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  process.env.NODE_ENV = 'test';

  const users = [
    {
      id: 'stu-unpaid',
      email: 'unpaid@example.com',
      user_metadata: { full_name: 'Unpaid Candidate', dob: '2003-04-15', application_id: 'PGI-W26-1111' }
    },
    {
      id: 'stu-paid',
      email: 'paid@example.com',
      user_metadata: {
        full_name: 'Paid Fellow',
        dob: '2001-01-01',
        application_id: 'PGI-W26-1002',
        student_id: 'PGI-S26-1002',
        portal_access_key: 'PGI-2397AC!26'
      }
    }
  ];
  const tables = {
    profiles: [
      { id: 'stu-unpaid', full_name: 'Unpaid Candidate', phone: '9000000001', student_id: null },
      { id: 'stu-paid', full_name: 'Paid Fellow', phone: '9000000002', student_id: 'PGI-S26-1002' }
    ],
    enrollments: [
      { id: 'enr-1002', user_id: 'stu-paid', student_id: 'PGI-S26-1002', status: 'active', amount_paise: 100, enrolled_at: new Date().toISOString() }
    ],
    internship_applications: [
      { email: 'unpaid@example.com', application_id: 'PGI-W26-1111', dob: '2003-04-15', domain_name: 'Full-Stack Web Development' },
      { email: 'paid@example.com', application_id: 'PGI-W26-1002', dob: '2001-01-01', domain_name: 'Full-Stack Web Development' }
    ],
    assessment_attempts: [],
    batches: [{ id: 'b-w26', name: 'Winter Cohort 2026', status: 'active' }],
    student_attendance: [],
    student_assignments: [],
    certificates: []
  };

  const makeQ = table => {
    const filters = [];
    const exec = async () => {
      let rows = (tables[table] || []).filter(r => filters.every(fn => fn(r)));
      return { data: rows, error: null };
    };
    const q = {
      select() { return q; },
      eq(c, v) { filters.push(r => r[c] === v); return q; },
      neq(c, v) { filters.push(r => r[c] !== v); return q; },
      ilike(c, v) { filters.push(r => String(r[c] || '').toLowerCase() === String(v || '').toLowerCase()); return q; },
      order() { return q; },
      limit() { return q; },
      maybeSingle: async () => { const r = await exec(); return { data: r.data[0] || null, error: null }; },
      single: async () => { const r = await exec(); return { data: r.data[0] || null, error: null }; },
      then: (res, rej) => exec().then(res, rej)
    };
    return q;
  };

  const mockDb = {
    from: makeQ,
    auth: {
      signInWithPassword: async ({ email, password }) => {
        const u = users.find(x => x.email === email);
        const dobPw = email === 'unpaid@example.com' ? '15042003' : '01012001';
        if (!u || password !== dobPw) return { data: { session: null }, error: { message: 'Invalid login credentials' } };
        return { data: { user: u, session: { access_token: 'tok-' + u.id, refresh_token: 'ref-' + u.id, expires_at: 9999999999 } }, error: null };
      },
      admin: {
        listUsers: async () => ({ data: { users }, error: null }),
        getUserById: async id => ({ data: { user: users.find(u => u.id === id) || null }, error: null })
      }
    }
  };

  const tokenUserRef = { user: users[0] };
  const app = express();
  app.use(express.json());
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const auth = (req, _res, next) => { req.user = tokenUserRef.user; next(); };
  registerStudentRoutes(app, { db: mockDb, auth, wrap, fail, localApplications: new Map(), onAuth: () => {} });
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }));

  const srv = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    // 1. Assessment portal login still accepts assessment email + DOB
    const assessOk = await fetch(`${base}/api/assessment/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'unpaid@example.com', password: '15/04/2003' })
    });
    assert.equal(assessOk.status, 200);

    // 2. Student Portal login strictly blocks assessment email + DOB (both unpaid and paid)
    for (const [id, pw] of [
      ['unpaid@example.com', '15042003'],
      ['PGI-W26-1111', '15042003'],
      ['paid@example.com', '01012001'],
      ['paid@example.com', 'PGI-2397AC!26'],
      ['PGI-W26-1002', 'PGI-2397AC!26']
    ]) {
      const blocked = await fetch(`${base}/api/student/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: id, password: pw })
      });
      assert.equal(blocked.status, 403, `Expected 403 for ${id}`);
    }

    // 3. Paid Student ID + assessment DOB password rejected (401)
    const dobRejected = await fetch(`${base}/api/student/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'PGI-S26-1002', password: '01012001' })
    });
    assert.equal(dobRejected.status, 401);

    // 4. Paid Student ID + copied Secret Key succeeds and mints portalSessionToken
    const okLogin = await fetch(`${base}/api/student/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'PGI-S26-1002', password: 'PGI-2397AC!26' })
    });
    const okData = await okLogin.json();
    assert.equal(okLogin.status, 200);
    assert.ok(okData.portalSessionToken);
    assert.equal(okData.student.studentId, 'PGI-S26-1002');

    // 5. Dashboard rejects unpaid user and rejects paid user without X-Portal-Session
    tokenUserRef.user = users[0]; // unpaid
    const dashUnpaid = await fetch(`${base}/api/student/dashboard`, {
      headers: { 'X-Portal-Session': okData.portalSessionToken }
    });
    assert.equal(dashUnpaid.status, 403);

    tokenUserRef.user = users[1]; // paid, but missing portal session (e.g. assessment token only)
    const dashNoPortalSess = await fetch(`${base}/api/student/dashboard`);
    assert.equal(dashNoPortalSess.status, 401);

    // 6. Paid student with valid X-Portal-Session loads dashboard cleanly
    const dashPaid = await fetch(`${base}/api/student/dashboard`, {
      headers: { 'X-Portal-Session': okData.portalSessionToken }
    });
    assert.equal(dashPaid.status, 200);
  } finally {
    await new Promise(resolve => srv.close(resolve));
    if (prevUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = prevUrl;
    if (prevAnon === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = prevAnon;
    if (prevEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prevEnv;
  }
});

test('dashboard, syllabus, certificates & mode use paid enrollment track and single chosen mode as single source of truth', async () => {
  const paidUser = {
    id: 'stu-mismatch',
    email: 'mismatch@example.com',
    user_metadata: { full_name: 'Karthik M', dob: '2002-06-15', student_id: 'PGI-S26-4401', mode: 'Offline' }
  };
  const tables = {
    profiles: [{ id: 'stu-mismatch', full_name: 'Karthik M', phone: '9888888888', student_id: 'PGI-S26-4401', mode: 'Offline' }],
    enrollments: [{
      id: 'enr-mkt',
      user_id: 'stu-mismatch',
      batch_id: 'b-w26',
      course_id: 'c-mkt',
      student_id: 'PGI-S26-4401',
      status: 'active',
      mode: 'Offline',
      amount_paise: 99900,
      enrolled_at: '2026-11-10T09:00:00Z',
      courses: { id: 'c-mkt', title: 'Marketing', duration: '10 Days (30 Hours)' }
    }],
    internship_applications: [{
      email: 'mismatch@example.com',
      application_id: 'PGI-W26-4401',
      domain_type: 'Technical',
      domain_name: 'Web Development',
      mode: 'Offline'
    }],
    assessment_attempts: [],
    batches: [{ id: 'b-w26', name: 'Winter Internship 2026', timings: 'Online: 4-6 PM | Offline: 9 AM-6 PM', status: 'active' }],
    student_attendance: [],
    student_assignments: [],
    certificates: [],
    mentors: []
  };

  const makeQ = table => {
    const filters = [];
    const exec = async () => ({ data: (tables[table] || []).filter(r => filters.every(fn => fn(r))), error: null });
    const q = {
      select() { return q; },
      eq(c, v) { filters.push(r => r[c] === v); return q; },
      neq(c, v) { filters.push(r => r[c] !== v); return q; },
      ilike(c, v) { filters.push(r => String(r[c] || '').toLowerCase() === String(v || '').toLowerCase()); return q; },
      order() { return q; },
      limit() { return q; },
      maybeSingle: async () => ({ data: (await exec()).data[0] || null, error: null }),
      single: async () => ({ data: (await exec()).data[0] || null, error: null }),
      then: (res, rej) => exec().then(res, rej)
    };
    return q;
  };

  const app = express();
  app.use(express.json());
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const auth = (req, _res, next) => { req.user = paidUser; next(); };
  registerStudentRoutes(app, { db: { from: makeQ, auth: { admin: {} } }, auth, wrap, fail, localApplications: new Map(), onAuth: () => {} });

  const srv = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  const hdrs = { 'X-Portal-Session': signPortalSession('stu-mismatch', 'PGI-S26-4401') };

  try {
    const dash = await (await fetch(`${base}/api/student/dashboard`, { headers: hdrs })).json();
    assert.equal(dash.student.domainName, 'Marketing');
    assert.equal(dash.student.domainType, 'Non-Technical');
    assert.equal(dash.student.mode, 'Offline');
    assert.equal(dash.student.timing, '9 AM–6 PM');
    assert.equal(dash.student.modeDisplay, 'Mode: Offline | Timing: 9 AM–6 PM');
    assert.equal(dash.student.modeDisplay.includes('Online'), false);
    assert.ok(Array.isArray(dash.notifications));
    assert.ok(dash.notifications.length >= 1);
    assert.ok(dash.notifications.some(n => n.title.includes('Orientation') || n.title.includes('Notice') || n.title.includes('Winter')));

    const notifsRes = await fetch(`${base}/api/student/notifications`, { headers: hdrs });
    assert.equal(notifsRes.status, 200);
    const notifsData = await notifsRes.json();
    assert.equal(notifsData.ok, true);
    assert.ok(Array.isArray(notifsData.notifications));
    assert.ok(notifsData.notifications.length >= 1);

    const syl = await (await fetch(`${base}/api/student/syllabus`, { headers: hdrs })).json();
    assert.equal(syl.enrolledDomain, 'Marketing');
    assert.equal(syl.tracks[0].title, 'Marketing');

    const men = await (await fetch(`${base}/api/student/mentors`, { headers: hdrs })).json();
    assert.equal(men.track, 'Marketing');
    assert.equal(men.mode, 'Offline');
    assert.equal(men.timings, '9 AM–6 PM');
    assert.equal(men.modeDisplay, 'Mode: Offline | Timing: 9 AM–6 PM');

    const cert = await (await fetch(`${base}/api/student/certificates`, { headers: hdrs })).json();
    assert.equal(cert.title, 'Marketing');

    const mupdf = (await import('mupdf')).default;
    const repBuf = Buffer.from(await (await fetch(`${base}/api/student/project-report.pdf`, { headers: hdrs })).arrayBuffer());
    const repTxt = mupdf.Document.openDocument(repBuf, 'application/pdf').loadPage(0).toStructuredText('preserve-whitespace').asText();
    assert.ok(repTxt.includes('Marketing'));
    assert.equal(repTxt.includes('Web Development'), false);
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});

test('non-tech 25-MCQ question bank structure, category routing, and shuffling reuse', () => {
  const bankPath = path.resolve(process.cwd(), 'data', 'nontech_questions.json');
  const bank = JSON.parse(fs.readFileSync(bankPath, 'utf8'));

  assert.equal(bank.length, 25);
  const ids = new Set();
  for (const q of bank) {
    assert.equal(q.category, 'non-tech');
    assert.equal(q.active, true);
    assert.equal(q.options.length, 4);
    assert.ok(['a', 'b', 'c', 'd'].includes(q.correct_option_id));
    assert.ok(q.options.some(o => o.id === q.correct_option_id));
    assert.ok(!ids.has(q.id));
    ids.add(q.id);
  }

  assert.equal(resolveAssessmentCategory({ appRecord: { domain_type: 'Non-Technical', domain_name: 'Marketing' } }), 'non-tech');
  assert.equal(resolveAssessmentCategory({ appRecord: { domain_type: 'Technical', domain_name: 'Web Development' } }), 'tech');

  const picked = pickQuestions(bank, 25, new Set());
  assert.equal(picked.length, 25);
  assert.equal(new Set(picked.map(q => q.id)).size, 25);
  const shuffledOpts = shuffle(picked[0].options);
  assert.equal(shuffledOpts.length, 4);
  assert.deepEqual(shuffledOpts.map(o => o.id).sort(), ['a', 'b', 'c', 'd']);

  assert.equal(resolveModeAndTiming('Online').receiptModeText, 'Mode: Online | Timing: 4–6 PM');
  assert.equal(resolveModeAndTiming('Offline').receiptModeText, 'Mode: Offline | Timing: 9 AM–6 PM');
  assert.equal(resolveEnrolledCourseTrack({
    enrollment: { courses: { title: 'Marketing' } },
    appRecord: { domain_type: 'Technical', domain_name: 'Web Development' }
  }).title, 'Marketing');
});

test('daily attendance check-in and check-out caps hours at 3.0h/day and updates certificate progress', async () => {
  const uid = 'stu-checkin-1';
  const sid = 'PGI-S26-3001';
  const tables = {
    profiles: [{ id: uid, full_name: 'Ananya R', student_id: sid, mode: 'Online' }],
    enrollments: [{
      id: 'enr-ci-1', user_id: uid, student_id: sid, status: 'active', mode: 'Online',
      amount_paise: 99900, receipt_no: 'REC-PGI-W26-3001',
      courses: { id: 'crs-web', title: 'Web Development & Full Stack Development', duration: '30 Hours' }
    }],
    internship_applications: [{ email: 'ananya@example.com', application_id: 'PGI-W26-3001', mode: 'Online', domain_name: 'Web Development & Full Stack Development' }],
    student_attendance: [],
    batches: [{ id: 'b-1', name: 'Winter Internship 2026', status: 'active' }]
  };

  const fakeDb = {
    auth: { admin: { getUserById: async () => ({ data: { user: { id: uid, email: 'ananya@example.com', user_metadata: { student_id: sid } } }, error: null }) } },
    from(table) {
      const filters = [];
      let op = 'select';
      let payload = null;
      const match = r => filters.every(([k, v, kind]) => kind === 'eq' ? String(r[k] ?? '') === String(v ?? '') : true);
      const exec = () => {
        const list = tables[table] || (tables[table] = []);
        if (op === 'insert') {
          const rows = Array.isArray(payload) ? payload : [payload];
          const created = rows.map((r, i) => ({ id: `${table}-${list.length + i + 1}`, ...r }));
          list.push(...created);
          return { data: created, error: null };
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
        update(p) { op = 'update'; payload = p; return q; },
        eq(k, v) { filters.push([k, v, 'eq']); return q; },
        neq() { return q; },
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
    req.user = { id: uid, email: 'ananya@example.com', user_metadata: { student_id: sid } };
    next();
  };

  registerStudentRoutes(app, { db: fakeDb, auth, wrap, fail });
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }));

  const srv = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;
    const hdrs = { 'Content-Type': 'application/json', 'x-portal-session': signPortalSession(uid, sid) };

    // 1. Check In
    const inRes = await fetch(`${base}/api/student/attendance/check-in`, { method: 'POST', headers: hdrs });
    assert.equal(inRes.status, 200);
    const inData = await inRes.json();
    assert.equal(inData.ok, true);
    assert.equal(inData.dailyCapHours, 3.0);
    assert.equal(tables.student_attendance.length, 1);

    // Simulate 5 hours elapsed since check-in -> check-out must cap at 3.0h
    tables.student_attendance[0].check_in = new Date(Date.now() - 5 * 3600000).toISOString();

    const outRes = await fetch(`${base}/api/student/attendance/check-out`, { method: 'POST', headers: hdrs });
    assert.equal(outRes.status, 200);
    const outData = await outRes.json();
    assert.equal(outData.ok, true);
    assert.equal(outData.hoursLoggedToday, 3.0);
    assert.equal(outData.totalCompletedHours, 3.0);

    // 2. Dashboard reflects 3.0h completedToday
    const dash = await (await fetch(`${base}/api/student/dashboard`, { headers: hdrs })).json();
    assert.equal(dash.telemetry.completedHours, 3);
    assert.equal(dash.telemetry.todayAttendance.completedToday, true);
    assert.equal(dash.telemetry.todayAttendance.hoursLoggedToday, 3);

    // 3. Another check-in on same day after 3.0h is blocked (409)
    const dupIn = await fetch(`${base}/api/student/attendance/check-in`, { method: 'POST', headers: hdrs });
    assert.equal(dupIn.status, 409);
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});
