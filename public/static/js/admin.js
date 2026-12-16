/* ============================================================================
   Plant Green Inertia — Admin Operations Console Controller (Stitch Shell)
   Cohesive Light Winter theme controller for /admin.html
   ============================================================================ */
'use strict';

let sb = null;
let tk = null;
let curUser = null;
let curTab = 'overview';
const curSubTab = {
  assessments: 'attempts',
  submissions: 'submissions',
  curriculum: 'syllabus',
  mentors: 'queries',
  messages: 'community',
  settings: 'exam'
};

// Cached datasets prevent putting raw strings inside inline onclick handlers
let cacheStudents = [];
let cacheAttempts = [];
let cacheQuestions = [];
let cachePayments = [];
let cacheCoupons = [];
let cacheBatches = [];
let cacheMentors = [];
let cacheAttendance = [];
let cacheSubmissions = [];
let cacheCertificates = [];
let cacheQueries = [];
let cacheCurriculum = { tracks: [], courses: [] };
let cacheSettings = {};
let cacheVideos = [];
let cacheBlockedDevices = [];
let cacheBlockedDeviceCount = 0;

const TAB_META = {
  overview:     { eyebrow: 'WINTER COHORT 2026 // OPERATIONS',      title: 'Overview',                   loader: 'Loading cohort overview & pending actions...' },
  students:     { eyebrow: 'COHORT & ROSTER // CANDIDATES',         title: 'Students & Candidates',      loader: 'Loading applicants & enrolled interns...' },
  assessments:  { eyebrow: 'ADMISSIONS // EXAM & PROCTORING',       title: 'Assessment & Proctoring',    loader: 'Loading exam attempts & question bank...' },
  submissions:  { eyebrow: 'ACADEMICS // GRADING & 30H ATTENDANCE', title: 'Submissions & Grading',      loader: 'Loading submissions & attendance ledger...' },
  certificates: { eyebrow: 'CERTIFICATION // 30H & 75% GATE',       title: 'Certificates & Issuance',    loader: 'Loading certificate gate & registry...' },
  curriculum:   { eyebrow: 'PROGRAM // 30H SYLLABUS & MODULES',     title: 'Modules & Curriculum',       loader: 'Loading 30-hour tracks & module syllabus...' },
  batches:      { eyebrow: 'COHORT SCHEDULING // INTAKES',          title: 'Batches',                    loader: 'Loading cohort batches & seat capacity...' },
  mentors:      { eyebrow: 'FACULTY // MENTORS & SUPPORT',          title: 'Mentors & Queries',          loader: 'Loading mentors, student queries & broadcasts...' },
  messages:     { eyebrow: 'COMMUNICATIONS // LIVE COHORT CHAT & DIRECT MESSAGES', title: 'Messages', loader: 'Loading messages and intern conversations...' },
  settings:     { eyebrow: 'SYSTEM // CONFIG, FINANCE & AUDIT',     title: 'Platform Settings',          loader: 'Loading settings, payments, coupons & audit logs...' }
};

const TAB_ALIAS = {
  overview:      { tab: 'overview' },
  analytics:     { tab: 'overview' },
  students:      { tab: 'students' },
  assessments:   { tab: 'assessments' },
  attempts:      { tab: 'assessments', sub: 'attempts' },
  questions:     { tab: 'assessments', sub: 'questions' },
  submissions:   { tab: 'submissions', sub: 'submissions' },
  academics:     { tab: 'submissions', sub: 'attendance' },
  attendance:    { tab: 'attendance' },
  certificates:  { tab: 'certificates' },
  curriculum:    { tab: 'curriculum' },
  syllabus:      { tab: 'curriculum',  sub: 'syllabus' },
  batches:       { tab: 'batches' },
  program:       { tab: 'batches' },
  mentors:       { tab: 'mentors' },
  queries:       { tab: 'mentors',     sub: 'queries' },
  notifications: { tab: 'mentors',     sub: 'broadcasts' },
  governance:    { tab: 'mentors',     sub: 'broadcasts' },
  messages:      { tab: 'messages' },
  chat:          { tab: 'messages' },
  community:     { tab: 'messages',    sub: 'community' },
  direct:        { tab: 'messages',    sub: 'direct' },
  feedback:      { tab: 'feedback' },
  settings:      { tab: 'settings' },
  exam:          { tab: 'settings',    sub: 'exam' },
  finance:       { tab: 'settings',    sub: 'payments' },
  payments:      { tab: 'settings',    sub: 'payments' },
  coupons:       { tab: 'settings',    sub: 'coupons' },
  audit:         { tab: 'settings',    sub: 'audit' }
};

const STUDENT_STATUSES = ['applied', 'eligible', 'enrolled', 'active', 'completed', 'dropped'];

const EYE_OPEN_SVG = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
const EYE_OFF_SVG  = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>';

// ----------------------------------------------------------------------------
// Core Security, Formatting & UI Helpers
// ----------------------------------------------------------------------------
function $(id) {
  return document.getElementById(id);
}

function escHtml(v) {
  if (v === null || v === undefined) return '';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url) {
  const s = String(url || '').trim();
  if (/^https?:\/\//i.test(s) || (s.startsWith('/') && !s.startsWith('//'))) {
    return escHtml(s);
  }
  return '#';
}

function safeImageSrc(src) {
  const s = String(src || '').trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(s) || /^https?:\/\//i.test(s) || (s.startsWith('/') && !s.startsWith('//'))) {
    return escHtml(s);
  }
  return '';
}

function fmtDate(val, withTime = false) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return escHtml(String(val));
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
  });
}

function fmtRupees(val) {
  return '₹' + Math.round(Number(val || 0)).toLocaleString('en-IN');
}

function getInitials(name) {
  const parts = String(name || 'PG').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (parts[0] || 'PG').slice(0, 2).toUpperCase();
}

function statusTone(status) {
  const s = String(status || '').toLowerCase();
  if (['active', 'paid', 'completed', 'submitted', 'reviewed', 'eligible', 'enrolled', 'present', 'valid', 'resolved'].includes(s)) return 'green';
  if (['in_progress', 'created', 'pending', 'late', 'upcoming', 'applied', 'high', 'open', 'draft'].includes(s)) return 'yellow';
  if (['failed', 'revoked', 'expired', 'absent', 'dropped', 'auto_submitted', 'urgent', 'inactive'].includes(s)) return 'red';
  if (['online', 'offline', 'normal', 'excused', 'core', 'special', 'technical', 'non-technical'].includes(s)) return 'blue';
  return 'gray';
}

function pillBadge(text, tone) {
  const t = tone || statusTone(text);
  return `<span class="pill ${escHtml(t)}">${escHtml(text || '—')}</span>`;
}

function showToast(msg, isErr = false) {
  const stack = $('adm-toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'adm-toast' + (isErr ? ' err' : '');
  el.textContent = String(msg || '');
  stack.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function renderAdminLoader(label) {
  const view = $('admin-view');
  if (!view) return;
  view.innerHTML = `
    <div class="hub-loader-center" role="status" aria-live="polite">
      <div class="hub-loader-ring" aria-hidden="true"></div>
      <p class="hub-loader-text">${escHtml(label || 'Loading console data...')}</p>
    </div>`;
}

function openModal(html) {
  const box = $('modal-inner-content');
  const ov = $('modal-container');
  if (!box || !ov) return;
  box.innerHTML = html;
  ov.classList.remove('hidden');
}

function closeModal() {
  const ov = $('modal-container');
  const box = $('modal-inner-content');
  if (ov) ov.classList.add('hidden');
  if (box) box.innerHTML = '';
}

function renderSubTabs(tabKey, tabs) {
  const active = curSubTab[tabKey] || tabs[0].key;
  curSubTab[tabKey] = active;
  return `
    <div class="adm-subtabs" role="tablist">
      ${tabs.map(t => `
        <button type="button" role="tab" aria-selected="${active === t.key ? 'true' : 'false'}"
          class="adm-subtab${active === t.key ? ' active' : ''}"
          onclick="switchSubTab('${escHtml(tabKey)}','${escHtml(t.key)}')">
          ${escHtml(t.label)}
        </button>`).join('')}
    </div>`;
}

function switchSubTab(tabKey, subKey) {
  curSubTab[tabKey] = subKey;
  showTab(tabKey, subKey);
}

function emptyTableRow(colspan, text) {
  return `<tr><td colspan="${colspan}" style="text-align:center;color:var(--adm-muted);padding:26px 14px;">${escHtml(text)}</td></tr>`;
}

function kpiCard(title, value, sub, iconSvg, icoTone = '', onclickCode = '', barPct = null, barTone = '') {
  const interactive = onclickCode ? ` style="cursor:pointer;" onclick="${onclickCode}"` : '';
  const valTone = icoTone === 'red' ? ' style="color:var(--adm-red);"' : '';
  const barHtml = barPct !== null && barPct !== undefined
    ? `<div class="kpi-bar ${escHtml(barTone)}"><span style="width:${Math.min(100, Math.max(4, Number(barPct || 0)))}%;"></span></div>`
    : '';
  return `
    <div class="kpi-card"${interactive}>
      <div class="kpi-head">
        <span class="kpi-title">${escHtml(title)}</span>
        <span class="kpi-ico ${escHtml(icoTone)}" aria-hidden="true">${iconSvg}</span>
      </div>
      <div class="kpi-val"${valTone}>${escHtml(value)}</div>
      <div class="kpi-sub">${escHtml(sub)}</div>
      ${barHtml}
    </div>`;
}

// ----------------------------------------------------------------------------
// Authenticated Fetch & File Downloads
// ----------------------------------------------------------------------------
async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (tk) headers.Authorization = `Bearer ${tk}`;
  if (opts.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, { ...opts, headers });
  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = { message: raw };
  }

  if (!res.ok) {
    if (res.status === 401 && tk) {
      showToast('Session expired. Please sign in again.', true);
      doAdminLogout();
    }
    throw new Error((data && (data.error || data.message)) || `Request failed (${res.status})`);
  }
  return data;
}

async function downloadWithAuth(url, filename) {
  if (!tk) {
    showToast('Please sign in first.', true);
    return;
  }
  try {
    showToast(`Preparing ${filename}...`);
    const res = await fetch(url, { headers: { Authorization: `Bearer ${tk}` } });
    if (!res.ok) {
      let msg = `Download failed (${res.status})`;
      try {
        const j = await res.json();
        if (j?.error) msg = j.error;
      } catch {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
  } catch (err) {
    showToast(err.message || 'Download failed', true);
  }
}

// ----------------------------------------------------------------------------
// Auth & Shell Lifecycle
// ----------------------------------------------------------------------------
function setLoginMessage(text, isErr = true) {
  const el = $('login-err');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'adm-login-msg' + (text ? (isErr ? ' err' : ' ok') : '');
}

function togglePw() {
  const inp = $('admin-password');
  const ico = $('adm-eye-icon');
  if (!inp) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  if (ico) ico.innerHTML = show ? EYE_OFF_SVG : EYE_OPEN_SVG;
}

function toggleAdminDrawer(open) {
  const side = $('admSidebar');
  const bd = $('admBackdrop');
  if (side) side.classList.toggle('open', Boolean(open));
  if (bd) bd.classList.toggle('show', Boolean(open));
}

async function initAuth() {
  try {
    const cfg = await fetch('/api/config').then(r => r.json());
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
      setLoginMessage('Supabase client configuration unavailable.', true);
      return;
    }
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const { data } = await sb.auth.getSession();
    if (data?.session?.access_token) {
      await enterSession(data.session.access_token, data.session.user, true);
    }
  } catch (err) {
    setLoginMessage(err.message || 'Could not initialize authentication.', true);
  }
}

async function doAdminLogin() {
  const email = ($('admin-email')?.value || '').trim();
  const password = $('admin-password')?.value || '';
  const btn = $('btn-login');

  if (!email || !password) {
    setLoginMessage('Please enter both administrator email and password.', true);
    return;
  }
  if (!sb) {
    setLoginMessage('Authentication client not ready yet. Please retry.', true);
    return;
  }

  if (btn) btn.disabled = true;
  setLoginMessage('Verifying credentials and role...', false);

  try {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data?.session?.access_token) {
      throw new Error(error?.message || 'Invalid administrator credentials');
    }
    await enterSession(data.session.access_token, data.user, false);
  } catch (err) {
    setLoginMessage(err.message || 'Sign-in failed', true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function enterSession(token, user, silent = false) {
  tk = token;
  curUser = user;
  try {
    await api('/api/admin/overview');
  } catch (err) {
    tk = null;
    curUser = null;
    if (sb) {
      try { await sb.auth.signOut(); } catch {}
    }
    if (!silent) {
      setLoginMessage('Access denied: administrator role (profiles.role = admin) is required.', true);
    }
    return;
  }

  const email = user?.email || 'System Administrator';
  const disp = $('admin-user-disp');
  if (disp) {
    disp.textContent = 'System Administrator';
    disp.title = email;
  }

  setLoginMessage('', false);
  $('login-screen')?.classList.add('hidden');
  $('app-container')?.classList.remove('hidden');
  await showTab(curTab || 'overview');
}

async function doAdminLogout() {
  tk = null;
  curUser = null;
  cacheStudents = [];
  cacheAttempts = [];
  cacheQuestions = [];
  cachePayments = [];
  cacheCoupons = [];
  cacheBatches = [];
  cacheMentors = [];
  cacheAttendance = [];
  cacheSubmissions = [];
  cacheCertificates = [];
  cacheQueries = [];
  closeModal();
  toggleAdminDrawer(false);

  if (sb) {
    try { await sb.auth.signOut(); } catch {}
  }
  if ($('admin-password')) $('admin-password').value = '';
  $('app-container')?.classList.add('hidden');
  $('login-screen')?.classList.remove('hidden');
  setLoginMessage('Signed out cleanly.', false);
}

async function showTab(rawTab, explicitSubTab) {
  const mapped = TAB_ALIAS[rawTab] || { tab: 'overview' };
  const tab = mapped.tab;
  const sub = explicitSubTab || mapped.sub;
  curTab = tab;
  if (sub) curSubTab[tab] = sub;

  if (tab !== 'messages' && window.admMsgPollTimer) {
    clearInterval(window.admMsgPollTimer);
    window.admMsgPollTimer = null;
  }

  toggleAdminDrawer(false);
  document.querySelectorAll('#admin-nav button[data-tab]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tab);
  });

  const meta = TAB_META[tab] || TAB_META.overview;
  if ($('topbar-eyebrow')) $('topbar-eyebrow').textContent = meta.eyebrow;
  if ($('topbar-title')) $('topbar-title').textContent = meta.title;

  renderAdminLoader(meta.loader);

  try {
    if (tab === 'overview') await loadOverview();
    else if (tab === 'students') await loadStudents();
    else if (tab === 'attendance') await loadAttendanceView();
    else if (tab === 'assessments') await loadAssessments();
    else if (tab === 'submissions') await loadSubmissionsView();
    else if (tab === 'certificates') await loadCertificates();
    else if (tab === 'curriculum') await loadCurriculumView();
    else if (tab === 'batches') await loadBatchesView();
    else if (tab === 'mentors') await loadMentorsView();
    else if (tab === 'messages') await loadMessagesView();
    else if (tab === 'feedback') await loadFeedbackView();
    else if (tab === 'settings') await loadSettingsView();
  } catch (err) {
    $('admin-view').innerHTML = `
      <div class="adm-panel" style="border-color:#FECACA;background:#FEF2F2;">
        <h3 style="margin:0 0 6px;color:#991B1B;">Could not load view</h3>
        <p style="margin:0 0 12px;color:#7F1D1D;">${escHtml(err.message || 'Unexpected error')}</p>
        <button type="button" class="btn btn-outline btn-sm" onclick="refreshCurrentTab()">Retry</button>
      </div>`;
  }
}

function refreshCurrentTab() {
  showTab(curTab);
}

// ----------------------------------------------------------------------------
// VIEW 1: Overview (Stitch Bento KPIs + Recent Activity Feed + Telemetry)
// ----------------------------------------------------------------------------
function buildRecentActivityItems(students, submissions, attempts, certs, queries) {
  const certSet = new Set((certs || []).map(c => String(c.student_id || '').toUpperCase()));
  const items = [];

  for (let i = 0; i < (submissions || []).length; i++) {
    const s = submissions[i];
    if (s.status !== 'reviewed') {
      items.push({
        name: s.studentName || 'Student Candidate',
        subtitle: `${s.title || 'Project Submission'} (${s.status === 'submitted' ? 'Ready for Grading' : 'Draft / Pending'})`,
        badge: s.status || 'pending',
        ctaLabel: 'Review',
        ctaClass: 'btn-outline',
        action: `openOverviewSubmission(${i})`
      });
    }
  }

  for (let i = 0; i < (students || []).length; i++) {
    const st = students[i];
    const sid = String(st.studentId || '').toUpperCase();
    if (sid && st.attendance?.meetsCriteria && !certSet.has(sid)) {
      items.push({
        name: st.name || sid,
        subtitle: `30h Gate Met (${Number(st.attendance.completedHours || 0).toFixed(1)}h · ${st.attendance.percentage || 0}%) — Eligible for Certificate`,
        badge: 'eligible',
        ctaLabel: 'Issue Certificate',
        ctaClass: 'btn-green',
        action: `jumpToIssueCert('${escHtml(sid)}')`
      });
    }
  }

  for (let i = 0; i < (attempts || []).length; i++) {
    const a = attempts[i];
    if (Number(a.strikes || 0) > 0 || a.status === 'auto_submitted') {
      items.push({
        name: a.name || 'Candidate',
        subtitle: `Assessment Proctoring Log · ${a.strikes || 0} strike(s) · ${a.scorePercent ?? 0}%`,
        badge: a.strikes >= 3 ? 'flagged' : 'review',
        ctaLabel: 'Review',
        ctaClass: 'btn-outline',
        action: `openOverviewViolation(${i})`
      });
    }
  }

  for (let i = 0; i < (queries || []).length; i++) {
    const q = queries[i];
    if (String(q.status || '').toLowerCase() !== 'resolved') {
      items.push({
        name: q.email || 'Student Query',
        subtitle: `Support Ticket ${q.id}: ${q.subject}`,
        badge: 'open',
        ctaLabel: 'Answer Query',
        ctaClass: 'btn-outline',
        action: `showTab('mentors', 'queries')`
      });
    }
  }

  return items;
}

function openOverviewSubmission(idx) {
  curSubTab.submissions = 'submissions';
  openSubmissionModal(idx);
}

async function openOverviewViolation(idx) {
  await openViolationModal(idx);
}

function jumpToIssueCert(sid) {
  window.__prefillCertSid = sid;
  showTab('certificates');
}

async function loadOverview() {
  const [a, submissions, attempts, students, certs, queries] = await Promise.all([
    api('/api/admin/analytics'),
    api('/api/admin/submissions').catch(() => []),
    api('/api/admin/attempts').catch(() => []),
    api('/api/admin/students').catch(() => []),
    api('/api/admin/certificates').catch(() => []),
    api('/api/admin/queries').catch(() => [])
  ]);

  cacheSubmissions = Array.isArray(submissions) ? submissions : [];
  cacheAttempts = Array.isArray(attempts) ? attempts : [];
  cacheStudents = Array.isArray(students) ? students : [];
  cacheCertificates = Array.isArray(certs) ? certs : [];
  cacheQueries = Array.isArray(queries) ? queries : [];

  const apps = a.applications || {};
  const assm = a.assessments || {};
  const pay = a.payments || {};
  const ints = a.interns || {};
  const coup = a.coupons || {};
  const domains = apps.domains || [];
  const referrals = apps.referrals || [];
  cacheBlockedDeviceCount = Number(assm.blockedDeviceCount || 0);
  cacheBlockedDevices = Array.isArray(assm.recentBlockedDevices) ? assm.recentBlockedDevices : [];

  const pendingItems = buildRecentActivityItems(cacheStudents, cacheSubmissions, cacheAttempts, cacheCertificates, cacheQueries);

  const barRows = (list, labelKey, subFn) => {
    if (!list.length) return '<p style="color:var(--adm-muted);margin:0;">No data recorded yet.</p>';
    return list.map(item => `
      <div style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;gap:8px;font-size:0.92rem;margin-bottom:5px;">
          <strong style="color:var(--adm-navy);">${escHtml(item[labelKey])}</strong>
          <span style="color:var(--adm-slate);font-weight:700;">${escHtml(subFn(item))}</span>
        </div>
        <div class="adm-prog-track"><div class="adm-prog-fill" style="width:${Math.min(100, Math.max(2, Number(item.percentage || 0)))}%;"></div></div>
      </div>`).join('');
  };

  $('admin-view').innerHTML = `
    <div class="kpi-grid">
      ${kpiCard('Total Applications', String(apps.total ?? 0), `Online ${apps.online ?? 0} · Offline ${apps.offline ?? 0}`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>', 'blue', "showTab('students')")}
      ${kpiCard('Assessments Completed', `${assm.completed ?? 0} / ${assm.totalStarted ?? 0}`, `Eligible ${assm.eligible ?? 0} · Pass Rate ${assm.passRate ?? 0}% (Cutoff ${assm.passMark ?? 30}%)`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>', 'green', "showTab('assessments', 'attempts')")}
      ${kpiCard('Blocked Mobile Attempts', String(cacheBlockedDeviceCount), `${assm.desktopOnly === false ? 'Desktop-only OFF' : 'Desktop-only ON'} · Click to inspect logs`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/></svg>', cacheBlockedDeviceCount > 0 ? 'red' : 'blue', 'openBlockedDevicesModal()')}
      ${kpiCard('Enrolled Interns', String(ints.totalEnrolled ?? 0), `Active ${ints.active ?? 0} · Completed ${ints.completed ?? 0} · Offline ${ints.offline ?? 0}`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/></svg>', 'blue', "showTab('submissions', 'attendance')")}
      ${kpiCard('Tuition Collected', fmtRupees(pay.revenueRupees), `${pay.completedCount ?? 0} Paid · ${pay.pendingCount ?? 0} Pending · Coupons Used ${coup.used ?? 0}/${coup.issued ?? 0}${Number(pay.testCompletedCount || 0) > 0 ? ` · Test ${fmtRupees(pay.testRevenueRupees)} (${pay.testCompletedCount})` : ''}`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>', 'green', "showTab('settings', 'payments')")}
    </div>

    <section class="adm-panel">
      <div class="adm-panel-head">
        <h3>Recent Activity</h3>
        <span style="font-size:0.88rem;font-weight:700;color:var(--adm-muted);">${pendingItems.length} pending action${pendingItems.length === 1 ? '' : 's'}</span>
      </div>
      ${pendingItems.length ? `
        <div class="adm-act-list">
          ${pendingItems.slice(0, 8).map(item => `
            <div class="adm-act-row">
              <div class="adm-act-left">
                <span class="adm-act-ini">${escHtml(getInitials(item.name))}</span>
                <div class="adm-act-meta">
                  <strong>${escHtml(item.name)}</strong>
                  <span>${escHtml(item.subtitle)}</span>
                </div>
              </div>
              <div class="adm-act-right">
                ${pillBadge(item.badge)}
                <button type="button" class="btn ${escHtml(item.ctaClass)} btn-sm" onclick="${item.action}">${escHtml(item.ctaLabel)}</button>
              </div>
            </div>`).join('')}
        </div>` : `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:6px 0;">
          <p style="margin:0;color:var(--adm-muted);font-size:0.86rem;">No urgent unreviewed submissions, flagged proctor logs, or pending certificate issuances right now.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="showTab('submissions', 'attendance')">Log 3h Attendance</button>
            <button type="button" class="btn btn-green btn-sm" onclick="showTab('students')">Manage Cohort Roster</button>
          </div>
        </div>`}
    </section>

    <div class="adm-grid-2">
      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Domain Track Distribution</h3>
          <span class="pill blue">${domains.length} Tracks</span>
        </div>
        ${barRows(domains, 'domain', d => `${d.count} (${d.percentage}%) · ${d.domainType || 'Track'}`)}
      </section>

      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Referral &amp; Scholarship Vouchers</h3>
          <button type="button" class="btn btn-outline btn-sm" onclick="showTab('settings', 'coupons')">Manage Coupons</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:16px;text-align:center;">
          <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 6px;">
            <div style="font-size:1.15rem;font-weight:800;">${coup.issued ?? 0}</div>
            <div style="font-size:0.78rem;color:var(--adm-muted);font-weight:700;">ISSUED</div>
          </div>
          <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:10px 6px;">
            <div style="font-size:1.15rem;font-weight:800;color:var(--adm-green);">${coup.active ?? 0}</div>
            <div style="font-size:0.78rem;color:var(--adm-green);font-weight:700;">ACTIVE</div>
          </div>
          <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:10px 6px;">
            <div style="font-size:1.15rem;font-weight:800;color:#0369A1;">${coup.used ?? 0}</div>
            <div style="font-size:0.78rem;color:#0369A1;font-weight:700;">REDEEMED</div>
          </div>
          <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:10px;padding:10px 6px;">
            <div style="font-size:1.15rem;font-weight:800;color:#991B1B;">${coup.expired ?? 0}</div>
            <div style="font-size:0.78rem;color:#991B1B;font-weight:700;">EXPIRED</div>
          </div>
        </div>
        ${barRows(referrals, 'code', r => `${r.count} (${r.percentage}%)`)}
      </section>
    </div>`;
}

// ----------------------------------------------------------------------------
// VIEW 2: Students & Candidates (Stitch Registry Design + Pagination & Add)
// ----------------------------------------------------------------------------
let stuSegment = 'all';
let stuPage = 1;
let stuSort = 'app_desc';
let stuDateFrom = '';
let stuDateTo = '';
const STU_PAGE_SIZE = 10;

function formatAppDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function setStudentDateFilter(from, to) {
  stuDateFrom = from || '';
  stuDateTo = to || '';
  stuPage = 1;
  const fromEl = $('f-stu-from');
  if (fromEl) fromEl.value = stuDateFrom;
  const toEl = $('f-stu-to');
  if (toEl) toEl.value = stuDateTo;
  renderStudentsTable();
}

function setStudentDatePreset(preset) {
  const now = new Date();
  const toISO = d => {
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const todayStr = toISO(now);
  let fromStr = '';
  let toStr = '';

  if (preset === 'today') {
    fromStr = todayStr;
    toStr = todayStr;
  } else if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    fromStr = toISO(y);
    toStr = toISO(y);
  } else if (preset === 'last3') {
    const d = new Date(now);
    d.setDate(d.getDate() - 2);
    fromStr = toISO(d);
    toStr = todayStr;
  } else if (preset === 'last7') {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    fromStr = toISO(d);
    toStr = todayStr;
  } else if (preset === 'last30') {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    fromStr = toISO(d);
    toStr = todayStr;
  } else if (preset === 'all') {
    fromStr = '';
    toStr = '';
  }

  setStudentDateFilter(fromStr, toStr);

  const preSel = $('f-stu-date-preset');
  if (preSel && preSel.value !== preset) preSel.value = preset;
}

function updateModalDateFilter(from, to) {
  stuDateFrom = from || '';
  stuDateTo = to || '';
  const currentFiltered = getFilteredStudents();
  const count = currentFiltered.length;
  const countEl = $('exp-stu-count');
  if (countEl) countEl.innerHTML = `<strong>${count}</strong> Candidate Record${count === 1 ? '' : 's'}`;
  const scopeEl = $('exp-stu-date-summary');
  if (scopeEl) {
    if (stuDateFrom && stuDateTo) {
      scopeEl.textContent = `✓ Filtered from ${stuDateFrom} to ${stuDateTo}`;
    } else if (stuDateFrom) {
      scopeEl.textContent = `✓ Filtered from ${stuDateFrom} onwards`;
    } else if (stuDateTo) {
      scopeEl.textContent = `✓ Filtered up to ${stuDateTo}`;
    } else {
      scopeEl.textContent = 'Showing all registration dates';
    }
  }
  const fFrom = $('f-stu-from');
  if (fFrom) fFrom.value = stuDateFrom;
  const fTo = $('f-stu-to');
  if (fTo) fTo.value = stuDateTo;
  renderStudentsTable();
}

function applyModalDatePreset(preset) {
  setStudentDatePreset(preset);
  const currentFiltered = getFilteredStudents();
  const count = currentFiltered.length;
  const countEl = $('exp-stu-count');
  if (countEl) countEl.innerHTML = `<strong>${count}</strong> Candidate Record${count === 1 ? '' : 's'}`;
  const scopeEl = $('exp-stu-date-summary');
  if (scopeEl) {
    if (stuDateFrom && stuDateTo) {
      scopeEl.textContent = `✓ Filtered from ${stuDateFrom} to ${stuDateTo}`;
    } else if (stuDateFrom) {
      scopeEl.textContent = `✓ Filtered from ${stuDateFrom} onwards`;
    } else if (stuDateTo) {
      scopeEl.textContent = `✓ Filtered up to ${stuDateTo}`;
    } else {
      scopeEl.textContent = 'Showing all registration dates';
    }
  }
  const fromEl = $('exp-stu-from');
  if (fromEl) fromEl.value = stuDateFrom;
  const toEl = $('exp-stu-to');
  if (toEl) toEl.value = stuDateTo;
}

function sortStudentRows(rows, sortKey = stuSort) {
  const parseAppIdNum = id => {
    if (!id) return 0;
    const m = String(id).match(/(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
  };

  return rows.slice().sort((a, b) => {
    const s1 = a.s || a;
    const s2 = b.s || b;
    switch (sortKey) {
      case 'date_desc': {
        const t1 = s1.appliedAt ? new Date(s1.appliedAt).getTime() : 0;
        const t2 = s2.appliedAt ? new Date(s2.appliedAt).getTime() : 0;
        return t2 - t1;
      }
      case 'date_asc': {
        const t1 = s1.appliedAt ? new Date(s1.appliedAt).getTime() : 0;
        const t2 = s2.appliedAt ? new Date(s2.appliedAt).getTime() : 0;
        return t1 - t2;
      }
      case 'app_asc':
        return parseAppIdNum(s1.applicationId) - parseAppIdNum(s2.applicationId);
      case 'app_desc':
        return parseAppIdNum(s2.applicationId) - parseAppIdNum(s1.applicationId);
      case 'name_asc':
        return (s1.name || '').localeCompare(s2.name || '', undefined, { sensitivity: 'base' });
      case 'name_desc':
        return (s2.name || '').localeCompare(s1.name || '', undefined, { sensitivity: 'base' });
      case 'college_asc':
        return (s1.college || '').localeCompare(s2.college || '', undefined, { sensitivity: 'base' });
      case 'domain_asc':
        return (s1.domainName || '').localeCompare(s2.domainName || '', undefined, { sensitivity: 'base' });
      case 'domain_desc':
        return (s2.domainName || '').localeCompare(s1.domainName || '', undefined, { sensitivity: 'base' });
      case 'score_desc': {
        const sc1 = (s1.score !== null && s1.score !== undefined) ? Number(s1.score) : -1;
        const sc2 = (s2.score !== null && s2.score !== undefined) ? Number(s2.score) : -1;
        return sc2 - sc1;
      }
      case 'score_asc': {
        const sc1 = (s1.score !== null && s1.score !== undefined) ? Number(s1.score) : 999;
        const sc2 = (s2.score !== null && s2.score !== undefined) ? Number(s2.score) : 999;
        return sc1 - sc2;
      }
      case 'payment_desc': {
        const p1 = s1.enrolled ? (Number(s1.paymentAmount) || 1) : 0;
        const p2 = s2.enrolled ? (Number(s2.paymentAmount) || 1) : 0;
        return p2 - p1;
      }
      case 'payment_asc': {
        const p1 = s1.enrolled ? (Number(s1.paymentAmount) || 1) : 0;
        const p2 = s2.enrolled ? (Number(s2.paymentAmount) || 1) : 0;
        return p1 - p2;
      }
      case 'att_desc': {
        const a1 = Number(s1.attendance?.percentage || 0);
        const a2 = Number(s2.attendance?.percentage || 0);
        return a2 - a1;
      }
      case 'status_asc':
        return (s1.status || '').localeCompare(s2.status || '');
      default:
        return 0;
    }
  });
}

function setStudentSort(val) {
  stuSort = val || 'app_desc';
  stuPage = 1;
  const sortSel = $('f-stu-sort');
  if (sortSel && sortSel.value !== stuSort) sortSel.value = stuSort;
  const expSortSel = $('exp-stu-sort');
  if (expSortSel && expSortSel.value !== stuSort) expSortSel.value = stuSort;
  renderStudentsTable();
}

function syncModalSort(val) {
  setStudentSort(val);
}

function toggleStudentSort(field) {
  if (field === 'app') {
    stuSort = (stuSort === 'app_desc') ? 'app_asc' : 'app_desc';
  } else if (field === 'name') {
    stuSort = (stuSort === 'name_asc') ? 'name_desc' : 'name_asc';
  } else if (field === 'domain') {
    stuSort = (stuSort === 'domain_asc') ? 'domain_desc' : 'domain_asc';
  } else if (field === 'score') {
    stuSort = (stuSort === 'score_desc') ? 'score_asc' : 'score_desc';
  } else if (field === 'payment') {
    stuSort = (stuSort === 'payment_desc') ? 'payment_asc' : 'payment_desc';
  }
  stuPage = 1;
  const sortSel = $('f-stu-sort');
  if (sortSel) sortSel.value = stuSort;
  renderStudentsTable();
}

async function loadStudents() {
  const [students, batches, mentors] = await Promise.all([
    api('/api/admin/students'),
    api('/api/admin/batches').catch(() => []),
    api('/api/admin/mentors').catch(() => [])
  ]);
  cacheStudents = Array.isArray(students) ? students : [];
  cacheBatches = Array.isArray(batches) ? batches : [];
  cacheMentors = Array.isArray(mentors) ? mentors : [];
  stuPage = 1;

  const domains = [...new Set(cacheStudents.map(s => s.domainName).filter(Boolean))].sort();
  const enrolledCnt = cacheStudents.filter(s => Boolean(s.enrolled)).length;
  const awaitingCnt = cacheStudents.filter(s => !s.enrolled && (s.testStatus === 'not_attempted' || s.score === null || s.score === undefined)).length;
  const testedList = cacheStudents.filter(s => s.score !== null && s.score !== undefined);
  const passedCnt = testedList.filter(s => Number(s.score) >= 30).length;
  const passRatePct = testedList.length ? (Math.round((passedCnt / testedList.length) * 1000) / 10) : 0;
  const gateMetCnt = cacheStudents.filter(s => s.attendance?.meetsCriteria).length;

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">COHORT 2026 REGISTRY</span>
          <span class="adm-sync-note">&bull; Live Synchronization</span>
        </div>
        <h2>Students &amp; Candidates</h2>
        <p>Manage enrolled students, candidate assessment pipelines, and certification eligibility.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="showTab('settings', 'payments')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
          Payment &amp; Invoices
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="openExportStudentsModal()" title="Export students in CSV, Google Sheets, or PDF format">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Export &amp; Download ▾
        </button>
        <button type="button" class="btn btn-green btn-sm" onclick="openAddStudentModal('gpay')" title="Add or enroll a student who paid via GPay or Cash">
          + GPay / Cash Student
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="openAddStudentModal('unpaid')">
          + Add Student
        </button>
        <button type="button" class="btn btn-danger btn-sm" onclick="openRemoveAllStudentsModal()">
          Remove All Student Details
        </button>
      </div>
    </div>

    <div class="kpi-grid">
      ${kpiCard('TOTAL ENROLLED', String(enrolledCnt), `${cacheStudents.length} total candidates · ${gateMetCnt} at 30h gate`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>', 'green')}
      ${kpiCard('AWAITING ASSESSMENT', String(awaitingCnt), 'Active proctor window open', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M9 12l2 2 4-4"/></svg>', 'blue')}
      ${kpiCard('AVG PASS RATE', `${passRatePct}%`, `${passedCnt} of ${testedList.length} tested >= 30% cutoff`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>', 'green')}
    </div>

    <div class="adm-seg-bar">
      <div class="adm-seg-search">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="f-stu-q" type="search" placeholder="Search by candidate name, UID, or email..." oninput="stuPage=1; renderStudentsTable()">
      </div>
      <div class="adm-seg-controls">
        <select id="f-stu-dom" class="adm-seg-select" aria-label="Filter by domain" onchange="stuPage=1; renderStudentsTable()">
          <option value="">All Tracks</option>
          ${domains.map(d => `<option value="${escHtml(d)}">${escHtml(d)}</option>`).join('')}
        </select>
        <select id="f-stu-mode" class="adm-seg-select" aria-label="Filter by mode" onchange="stuPage=1; renderStudentsTable()">
          <option value="">All Modes</option>
          <option value="Online">Online</option>
          <option value="Offline">Offline</option>
        </select>
        <select id="f-stu-date-preset" class="adm-seg-select" aria-label="Date range preset" onchange="setStudentDatePreset(this.value)">
          <option value="all">Date: All Time</option>
          <option value="today">Date: Registered Today</option>
          <option value="yesterday">Date: Yesterday</option>
          <option value="last3">Date: Last 3 Days</option>
          <option value="last7">Date: Last 7 Days</option>
          <option value="last30">Date: Last 30 Days</option>
        </select>
        <div style="display:inline-flex;align-items:center;gap:4px;background:#F8FAFC;border:1px solid var(--adm-line);border-radius:8px;padding:3px 8px;font-size:0.8rem;">
          <span style="font-size:0.75rem;color:var(--adm-muted);font-weight:700;">From:</span>
          <input type="date" id="f-stu-from" value="${stuDateFrom}" style="border:none;background:transparent;font-size:0.78rem;color:var(--adm-navy);padding:1px;" onchange="setStudentDateFilter(this.value, $('f-stu-to')?.value)" title="Registration start date">
          <span style="font-size:0.75rem;color:var(--adm-muted);font-weight:700;">To:</span>
          <input type="date" id="f-stu-to" value="${stuDateTo}" style="border:none;background:transparent;font-size:0.78rem;color:var(--adm-navy);padding:1px;" onchange="setStudentDateFilter($('f-stu-from')?.value, this.value)" title="Registration end date">
          ${stuDateFrom || stuDateTo ? `<button type="button" onclick="setStudentDatePreset('all')" style="border:none;background:none;color:#DC2626;cursor:pointer;font-size:0.85rem;font-weight:800;padding:0 2px;" title="Reset Date Filter">&times;</button>` : ''}
        </div>
        <select id="f-stu-sort" class="adm-seg-select" aria-label="Sort candidates" onchange="setStudentSort(this.value)">
          <option value="app_desc"${stuSort === 'app_desc' ? ' selected' : ''}>Sort: Newest UID First</option>
          <option value="app_asc"${stuSort === 'app_asc' ? ' selected' : ''}>Sort: Oldest UID (0001 First)</option>
          <option value="date_desc"${stuSort === 'date_desc' ? ' selected' : ''}>Sort: Registration Date (Newest)</option>
          <option value="date_asc"${stuSort === 'date_asc' ? ' selected' : ''}>Sort: Registration Date (Oldest)</option>
          <option value="name_asc"${stuSort === 'name_asc' ? ' selected' : ''}>Sort: Name (A &rarr; Z)</option>
          <option value="name_desc"${stuSort === 'name_desc' ? ' selected' : ''}>Sort: Name (Z &rarr; A)</option>
          <option value="score_desc"${stuSort === 'score_desc' ? ' selected' : ''}>Sort: Score (Highest First)</option>
          <option value="payment_desc"${stuSort === 'payment_desc' ? ' selected' : ''}>Sort: Enrolled / Paid First</option>
          <option value="college_asc"${stuSort === 'college_asc' ? ' selected' : ''}>Sort: College (A &rarr; Z)</option>
          <option value="domain_asc"${stuSort === 'domain_asc' ? ' selected' : ''}>Track (A &rarr; Z)</option>
          <option value="att_desc"${stuSort === 'att_desc' ? ' selected' : ''}>Sort: Attendance (Highest First)</option>
        </select>
        <div class="adm-seg-pills" role="group" aria-label="Candidate segments">
          <button type="button" class="adm-seg-pill${stuSegment === 'all' ? ' active' : ''}" data-seg="all" onclick="setStudentSegment('all')">All (${cacheStudents.length})</button>
          <button type="button" class="adm-seg-pill${stuSegment === 'enrolled' ? ' active' : ''}" data-seg="enrolled" onclick="setStudentSegment('enrolled')">Enrolled Students (${enrolledCnt})</button>
          <button type="button" class="adm-seg-pill${stuSegment === 'pending' ? ' active' : ''}" data-seg="pending" onclick="setStudentSegment('pending')">Pending Assessment (${awaitingCnt})</button>
          <button type="button" class="adm-seg-pill${stuSegment === 'gate' ? ' active' : ''}" data-seg="gate" onclick="setStudentSegment('gate')">30h Gate Met (${gateMetCnt})</button>
        </div>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th style="cursor:pointer;user-select:none;" onclick="toggleStudentSort('app')" title="Click to sort by Candidate UID">
              Candidate UID <span id="sort-ind-app" style="font-size:0.75rem;opacity:0.8;">↕</span>
            </th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleStudentSort('name')" title="Click to sort by Student Name">
              Full Name &amp; Contact <span id="sort-ind-name" style="font-size:0.75rem;opacity:0.8;">↕</span>
            </th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleStudentSort('domain')" title="Click to sort by Track">
              Cohort Track <span id="sort-ind-domain" style="font-size:0.75rem;opacity:0.8;">↕</span>
            </th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleStudentSort('score')" title="Click to sort by Assessment Score">
              Assessment Status <span id="sort-ind-score" style="font-size:0.75rem;opacity:0.8;">↕</span>
            </th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleStudentSort('payment')" title="Click to sort by Payment">
              Payment <span id="sort-ind-payment" style="font-size:0.75rem;opacity:0.8;">↕</span>
            </th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="stu-tbody"></tbody>
      </table>
      <div id="stu-table-foot" class="adm-table-foot"></div>
    </div>`;

  renderStudentsTable();
}

function setStudentSegment(seg) {
  stuSegment = seg;
  stuPage = 1;
  document.querySelectorAll('.adm-seg-pill[data-seg]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-seg') === seg);
  });
  renderStudentsTable();
}

function setStudentPage(p) {
  stuPage = Math.max(1, Number(p || 1));
  renderStudentsTable();
}

function getFilteredStudents() {
  const q = ($('f-stu-q')?.value || '').trim().toLowerCase();
  const dom = $('f-stu-dom')?.value || '';
  const mode = ($('f-stu-mode')?.value || '').toLowerCase();
  const dateFrom = $('f-stu-from')?.value || stuDateFrom || '';
  const dateTo = $('f-stu-to')?.value || stuDateTo || '';

  const filtered = cacheStudents.map((s, idx) => ({ s, idx })).filter(({ s }) => {
    if (stuSegment === 'enrolled' && !s.enrolled) return false;
    if (stuSegment === 'pending' && (s.enrolled || (s.score !== null && s.score !== undefined && s.testStatus !== 'not_attempted'))) return false;
    if (stuSegment === 'gate' && !s.attendance?.meetsCriteria) return false;
    if (dom && s.domainName !== dom) return false;
    if (mode && String(s.mode || '').toLowerCase() !== mode) return false;
    if (q) {
      const hay = [s.name, s.email, s.phone, s.applicationId, s.studentId, s.college, s.domainName, s.referralCode, s.receiptNo]
        .filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (dateFrom || dateTo) {
      if (!s.appliedAt) return false;
      const appDate = new Date(s.appliedAt);
      if (isNaN(appDate.getTime())) return false;
      const pad = n => String(n).padStart(2, '0');
      const appDateStr = `${appDate.getFullYear()}-${pad(appDate.getMonth() + 1)}-${pad(appDate.getDate())}`;
      if (dateFrom && appDateStr < dateFrom) return false;
      if (dateTo && appDateStr > dateTo) return false;
    }
    return true;
  });

  return sortStudentRows(filtered, stuSort);
}

function renderStudentsTable() {
  const tbody = $('stu-tbody');
  const foot = $('stu-table-foot');
  if (!tbody) return;

  ['app', 'name', 'domain', 'score', 'payment'].forEach(k => {
    const el = $(`sort-ind-${k}`);
    if (!el) return;
    if (stuSort.startsWith(k)) {
      el.textContent = stuSort.endsWith('_asc') ? ' ▲' : ' ▼';
      el.style.color = 'var(--adm-green)';
      el.style.fontWeight = '800';
    } else {
      el.textContent = ' ↕';
      el.style.color = 'inherit';
      el.style.opacity = '0.5';
      el.style.fontWeight = 'normal';
    }
  });

  const rows = getFilteredStudents();
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / STU_PAGE_SIZE));
  if (stuPage > totalPages) stuPage = totalPages;

  if (!total) {
    tbody.innerHTML = emptyTableRow(6, 'No matching candidates or enrolled students found.');
    if (foot) foot.innerHTML = '<span>Showing 0 candidates</span><span></span>';
    return;
  }

  const startIdx = (stuPage - 1) * STU_PAGE_SIZE;
  const pageRows = rows.slice(startIdx, startIdx + STU_PAGE_SIZE);

  tbody.innerHTML = pageRows.map(({ s, idx }) => {
    const att = s.attendance || { presentDays: 0, absentDays: 0, completedHours: 0, percentage: 0, meetsCriteria: false };
    const uidLabel = s.applicationId || s.studentId || 'PGI-W26';
    const hasScore = s.score !== null && s.score !== undefined;

    let assessBadge = '<span class="adm-dot-pill gray"><i></i>Pending Test</span>';
    if (s.enrolled) {
      assessBadge = `<span class="adm-dot-pill green"><i></i>Enrolled &bull; ${escHtml(String(s.enrolled).charAt(0).toUpperCase() + String(s.enrolled).slice(1))}</span>`;
    } else if (hasScore && Number(s.score) >= 30) {
      assessBadge = `<span class="adm-dot-pill green"><i></i>Passed &bull; ${escHtml(Math.round(Number(s.score)))}%</span>`;
    } else if (hasScore) {
      assessBadge = `<span class="adm-dot-pill yellow"><i></i>Attempted &bull; ${escHtml(Math.round(Number(s.score)))}%</span>`;
    }

    const statusOpts = STUDENT_STATUSES.map(st =>
      `<option value="${escHtml(st)}"${String(s.status || '').toLowerCase() === st ? ' selected' : ''}>${escHtml(st)}</option>`
    ).join('');

    return `
      <tr>
        <td>
          <span class="adm-uid-chip">${escHtml(uidLabel)}</span>
          ${s.studentId && s.studentId !== uidLabel ? `<div style="font-family:'JetBrains Mono',monospace;font-size:0.78rem;color:var(--adm-green);font-weight:700;margin-top:4px;">${escHtml(s.studentId)}</div>` : ''}
          ${s.enrolled && s.portalAccessKey ? `<div style="margin-top:4px;"><button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.72rem;" onclick="copyStudentCredentials(${idx})" title="Copy Student ID &amp; Secret Key">Copy ID &amp; Key</button></div>` : ''}
          ${s.appliedAt ? `<div style="font-size:0.75rem;color:var(--adm-muted);margin-top:3px;" title="Registration Date">${escHtml(formatAppDate(s.appliedAt))}</div>` : ''}
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:11px;min-width:210px;">
            <span class="adm-act-ini" style="width:34px;height:34px;font-size:0.84rem;">${escHtml(getInitials(s.name))}</span>
            <div style="min-width:0;">
              <div style="font-weight:700;color:var(--adm-navy);">${escHtml(s.name)}</div>
              <div style="font-size:0.88rem;color:var(--adm-muted);">${escHtml(s.email)}</div>
              <div style="font-size:0.84rem;color:var(--adm-slate);">${escHtml(s.phone || '—')} · ${escHtml(s.college || '—')}</div>
            </div>
          </div>
        </td>
        <td>
          <div style="font-weight:700;font-size:0.92rem;color:var(--adm-navy);">${escHtml(s.domainName || 'Unassigned Track')}</div>
          <div style="font-size:0.84rem;color:var(--adm-muted);margin-top:2px;">${escHtml(s.assignedBatch || 'Winter Cohort')} &bull; ${escHtml(s.mode || 'Online')} &bull; ${escHtml(s.assignedMentor || 'Unassigned')}</div>
        </td>
        <td>
          <div>${assessBadge}</div>
          <div style="font-size:0.84rem;color:var(--adm-muted);margin-top:4px;">
            ${Number(att.completedHours || 0).toFixed(1)} / 30h (${Number(att.percentage || 0)}%) ${att.meetsCriteria ? '<strong style="color:var(--adm-green);">&bull; Gate Met</strong>' : ''}
          </div>
          ${s.mobileOverride ? '<div style="margin-top:4px;"><span class="pill blue" style="font-size:0.72rem;">Mobile Override ON</span></div>' : ''}
        </td>
        <td>
          ${s.enrolled
            ? `<div style="font-weight:700;font-size:0.92rem;color:var(--adm-navy);">Paid &bull; ${fmtRupees(s.paymentAmount)}</div>
               <div style="font-family:'JetBrains Mono',monospace;font-size:0.82rem;color:var(--adm-muted);">Inv #${escHtml(s.receiptNo || 'PGI-REC')}</div>`
            : `<div style="font-size:0.88rem;color:var(--adm-muted);font-weight:600;">Unpaid</div>
               ${s.coupon ? `<div style="font-family:'JetBrains Mono',monospace;font-size:0.82rem;color:var(--adm-blue);margin-top:2px;">${escHtml(s.coupon)}</div>` : ''}
               <button type="button" class="btn btn-outline btn-sm" style="margin-top:5px;padding:3px 8px;font-size:0.75rem;" onclick="openRecordPaymentModal(${idx})">+ GPay / Cash</button>`}
        </td>
        <td>
          <div class="adm-row-actions">
            <select class="adm-seg-select" aria-label="Status for ${escHtml(s.name)}" onchange="updateStudentStatus(${idx}, this.value)">
              ${statusOpts}
            </select>
            <button type="button" class="btn btn-outline btn-sm" onclick="openStudentModal(${idx})">Manage</button>
            ${s.studentId ? `<button type="button" class="btn btn-green btn-sm" onclick="jumpToStudentAttendance(${idx})">Log Att.</button>` : ''}
            <button type="button" class="btn btn-danger btn-sm${s.studentId ? '' : ' adm-act-span2'}" onclick="openRemoveStudentModal(${idx})" title="Remove this student permanently">Remove</button>
          </div>
        </td>
      </tr>`;
  }).join('');

  if (foot) {
    const fromN = startIdx + 1;
    const toN = startIdx + pageRows.length;
    const pageButtons = Array.from({ length: totalPages }, (_, i) => i + 1)
      .slice(Math.max(0, stuPage - 3), Math.min(totalPages, stuPage + 2))
      .map(p => `<button type="button" class="adm-page-btn${p === stuPage ? ' active' : ''}" onclick="setStudentPage(${p})">${p}</button>`)
      .join('');

    foot.innerHTML = `
      <span>Showing <strong>${fromN}&ndash;${toN}</strong> of <strong>${total}</strong> candidate${total === 1 ? '' : 's'}</span>
      <div class="adm-pager">
        <button type="button" class="adm-page-btn" ${stuPage <= 1 ? 'disabled' : ''} onclick="setStudentPage(${stuPage - 1})">Previous</button>
        ${pageButtons}
        <button type="button" class="adm-page-btn" ${stuPage >= totalPages ? 'disabled' : ''} onclick="setStudentPage(${stuPage + 1})">Next</button>
      </div>`;
  }
}

function openExportStudentsModal() {
  const dom = $('f-stu-dom')?.value || '';
  const mode = $('f-stu-mode')?.value || '';
  const currentFiltered = getFilteredStudents();
  const count = currentFiltered.length;

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">
      <div>
        <span class="adm-hero-pill" style="background:#E0F2FE;color:#0369A1;border-color:#BAE6FD;">EXPORT REGISTRY</span>
        <h3 style="margin:5px 0 2px;font-family:'Space Grotesk',sans-serif;font-size:1.2rem;color:var(--adm-navy);">Export &amp; Download Students</h3>
        <p style="margin:0;font-size:0.86rem;color:var(--adm-slate);">Filter by registration date range, sort order, and export directly to CSV, Google Sheets, or PDF.</p>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>

    <!-- Date Range & Preset Bar -->
    <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:12px;padding:12px 14px;margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <span style="font-size:0.75rem;font-weight:800;letter-spacing:0.05em;color:var(--adm-muted);text-transform:uppercase;">📅 Registration Date Filter</span>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="applyModalDatePreset('all')">All Time</button>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="applyModalDatePreset('today')">Today</button>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="applyModalDatePreset('yesterday')">Yesterday</button>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="applyModalDatePreset('last3')">Last 3 Days</button>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="applyModalDatePreset('last7')">Last 7 Days</button>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="applyModalDatePreset('last30')">Last 30 Days</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div>
          <label class="f-lbl" for="exp-stu-from" style="font-size:0.76rem;margin-bottom:2px;display:block;">From Registration Date:</label>
          <input type="date" id="exp-stu-from" class="f-ctrl" value="${stuDateFrom}" style="padding:5px 8px;font-size:0.84rem;" onchange="updateModalDateFilter(this.value, $('exp-stu-to')?.value)">
        </div>
        <div>
          <label class="f-lbl" for="exp-stu-to" style="font-size:0.76rem;margin-bottom:2px;display:block;">To Registration Date:</label>
          <input type="date" id="exp-stu-to" class="f-ctrl" value="${stuDateTo}" style="padding:5px 8px;font-size:0.84rem;" onchange="updateModalDateFilter($('exp-stu-from')?.value, this.value)">
        </div>
      </div>
      <div id="exp-stu-date-summary" style="font-size:0.8rem;color:var(--adm-green);font-weight:600;margin-top:6px;">
        ${stuDateFrom && stuDateTo ? `✓ Filtered from ${stuDateFrom} to ${stuDateTo}` : (stuDateFrom ? `✓ Filtered from ${stuDateFrom} onwards` : (stuDateTo ? `✓ Filtered up to ${stuDateTo}` : 'Showing all registration dates'))}
      </div>
    </div>

    <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:12px;padding:12px 14px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
      <div>
        <div style="font-size:0.75rem;font-weight:800;letter-spacing:0.05em;color:var(--adm-muted);text-transform:uppercase;">Selected Dataset Scope</div>
        <div id="exp-stu-count" style="font-size:1.05rem;font-weight:700;color:var(--adm-navy);margin-top:2px;">
          <strong>${count}</strong> Candidate Record${count === 1 ? '' : 's'}
        </div>
        <div style="font-size:0.82rem;color:var(--adm-slate);margin-top:2px;">
          Segment: <strong>${escHtml(stuSegment.toUpperCase())}</strong> &bull; Track: <strong>${escHtml(dom || 'All Tracks')}</strong> &bull; Mode: <strong>${escHtml(mode || 'All Modes')}</strong>
        </div>
      </div>
      <div style="min-width:240px;flex:1 1 240px;max-width:320px;">
        <label class="f-lbl" for="exp-stu-sort" style="font-size:0.78rem;margin-bottom:4px;display:block;">Sort Order Before Export:</label>
        <select id="exp-stu-sort" class="f-ctrl" style="padding:6px 10px;font-size:0.86rem;" onchange="syncModalSort(this.value)">
          <option value="app_desc"${stuSort === 'app_desc' ? ' selected' : ''}>Application ID (Newest first)</option>
          <option value="app_asc"${stuSort === 'app_asc' ? ' selected' : ''}>Application ID (Oldest first: 0001)</option>
          <option value="date_desc"${stuSort === 'date_desc' ? ' selected' : ''}>Registration Date (Newest first)</option>
          <option value="date_asc"${stuSort === 'date_asc' ? ' selected' : ''}>Registration Date (Oldest first)</option>
          <option value="name_asc"${stuSort === 'name_asc' ? ' selected' : ''}>Student Name (A &rarr; Z)</option>
          <option value="name_desc"${stuSort === 'name_desc' ? ' selected' : ''}>Student Name (Z &rarr; A)</option>
          <option value="score_desc"${stuSort === 'score_desc' ? ' selected' : ''}>Assessment Score (High to Low)</option>
          <option value="payment_desc"${stuSort === 'payment_desc' ? ' selected' : ''}>Enrolled &amp; Paid First</option>
          <option value="college_asc"${stuSort === 'college_asc' ? ' selected' : ''}>College Name (A &rarr; Z)</option>
          <option value="domain_asc"${stuSort === 'domain_asc' ? ' selected' : ''}>Track / Domain (A &rarr; Z)</option>
          <option value="att_desc"${stuSort === 'att_desc' ? ' selected' : ''}>Attendance % (High to Low)</option>
        </select>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin-bottom:12px;">
      <!-- Card 1: CSV -->
      <div style="border:1px solid var(--adm-line);border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;background:#FFFFFF;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;background:#DCFCE7;color:#166534;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
            </span>
            <h4 style="margin:0;font-size:0.96rem;font-weight:700;color:var(--adm-navy);">CSV Spreadsheet</h4>
          </div>
          <p style="margin:0 0 12px;font-size:0.82rem;color:var(--adm-slate);line-height:1.42;">
            Compatible with <strong>Microsoft Excel</strong> and Numbers. Mobile numbers formatted with text formulas (<code>="1234567890"</code>) to prevent scientific notation (<code>8.44E+09</code>).
          </p>
        </div>
        <button type="button" class="btn btn-green btn-sm" style="width:100%;justify-content:center;" onclick="downloadSortedStudentsCsv()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Download CSV (.csv)
        </button>
      </div>

      <!-- Card 2: Google Sheets -->
      <div style="border:1px solid var(--adm-line);border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;background:#FFFFFF;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;background:#DBEAFE;color:#1E40AF;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>
            </span>
            <h4 style="margin:0;font-size:0.96rem;font-weight:700;color:var(--adm-navy);">Google Sheets</h4>
          </div>
          <p style="margin:0 0 12px;font-size:0.82rem;color:var(--adm-slate);line-height:1.42;">
            Instant clipboard copy! Click below, then paste (Ctrl+V) into Google Sheets. Phone numbers are text-escaped so Google Sheets shows all 10 digits intact.
          </p>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="btn btn-outline btn-sm" style="width:100%;justify-content:center;border-color:#2563EB;color:#2563EB;font-weight:700;" onclick="copyStudentsToClipboard()">
            📋 Copy for Google Sheets
          </button>
          <a href="https://sheets.new" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="width:100%;justify-content:center;text-decoration:none;font-size:0.78rem;">
            Open blank sheets.new ↗
          </a>
        </div>
      </div>

      <!-- Card 3: PDF Document -->
      <div style="border:1px solid var(--adm-line);border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;background:#FFFFFF;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;background:#FEE2E2;color:#991B1B;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
            </span>
            <h4 style="margin:0;font-size:0.96rem;font-weight:700;color:var(--adm-navy);">PDF Report</h4>
          </div>
          <p style="margin:0 0 12px;font-size:0.82rem;color:var(--adm-slate);line-height:1.42;">
            Formatted landscape document with official PGI headers, statistics, and clean printable tables. Prepares your browser to <strong>Save as PDF</strong> or print.
          </p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" style="width:100%;justify-content:center;border-color:#DC2626;color:#DC2626;font-weight:700;" onclick="printStudentsPdfReport()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
          🖨️ Generate &amp; Save as PDF
        </button>
      </div>
    </div>
  `);
}

function downloadSortedStudentsCsv(sortKey) {
  const chosenSort = sortKey || $('exp-stu-sort')?.value || stuSort;
  const filtered = getFilteredStudents();
  const sorted = sortStudentRows(filtered, chosenSort).map(({ s }) => s);
  if (!sorted.length) {
    showToast('No candidate rows to export for the selected date range.', true);
    return;
  }
  const cols = ['Application ID', 'Student ID', 'Applied Date', 'Name', 'Email', 'Phone', 'College', 'Domain Track', 'Mode', 'Batch', 'Mentor', 'Assessment Score (%)', 'Payment (INR)', 'Receipt No', 'Completed Hours', 'Attendance (%)', 'Status'];
  const escCsv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const formatPhoneCsv = raw => {
    if (!raw) return '';
    const str = String(raw).trim();
    const digits = str.replace(/\D/g, '');
    let clean = str;
    if (digits.length === 12 && digits.startsWith('91')) {
      clean = digits.slice(2);
    } else if (digits.length === 10) {
      clean = digits;
    }
    // Wrap as text formula ="..." so spreadsheet apps (Google Sheets, Excel) never distort mobile numbers into scientific notation
    return `="${clean}"`;
  };
  const lines = [cols.map(escCsv).join(',')].concat(sorted.map(s => [
    s.applicationId,
    s.studentId,
    formatAppDate(s.appliedAt),
    s.name,
    s.email,
    formatPhoneCsv(s.phone),
    s.college,
    s.domainName,
    s.mode,
    s.assignedBatch,
    s.assignedMentor,
    s.score ?? '',
    s.enrolled ? s.paymentAmount : 0,
    s.receiptNo || '',
    s.attendance?.completedHours ?? 0,
    s.attendance?.percentage ?? 0,
    s.status
  ].map(escCsv).join(',')));

  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  const dateTag = (stuDateFrom || stuDateTo) ? `-${stuDateFrom || 'start'}_to_${stuDateTo || 'now'}` : '';
  a.download = `pgi-students-${stuSegment}${dateTag}-${chosenSort}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
  showToast(`Exported ${sorted.length} candidate row(s) to CSV (${chosenSort}).`);
}

function exportStudentsCsv() {
  downloadSortedStudentsCsv(stuSort);
}

function copyStudentsToClipboard() {
  const sortKey = $('exp-stu-sort')?.value || stuSort;
  const filtered = getFilteredStudents();
  const sorted = sortStudentRows(filtered, sortKey).map(({ s }) => s);
  if (!sorted.length) {
    showToast('No students to copy for the selected date range.', true);
    return;
  }
  const headers = ['Application ID', 'Student ID', 'Applied Date', 'Name', 'Email', 'Phone', 'College', 'Domain Track', 'Mode', 'Batch', 'Mentor', 'Assessment Score (%)', 'Payment (INR)', 'Receipt No', 'Completed Hours', 'Attendance (%)', 'Status'];
  const cleanPhone = raw => {
    if (!raw) return '';
    const digits = String(raw).replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    return digits || String(raw).trim();
  };

  const lines = [headers.join('\t')].concat(sorted.map(s => [
    s.applicationId || '',
    s.studentId || '',
    formatAppDate(s.appliedAt),
    s.name || '',
    s.email || '',
    "'" + cleanPhone(s.phone),
    s.college || '',
    s.domainName || '',
    s.mode || '',
    s.assignedBatch || '',
    s.assignedMentor || '',
    s.score ?? '',
    s.enrolled ? (s.paymentAmount || 0) : 0,
    s.receiptNo || '',
    s.attendance?.completedHours ?? 0,
    s.attendance?.percentage ?? 0,
    s.status || ''
  ].map(v => String(v ?? '').replace(/[\t\r\n]/g, ' ')).join('\t')));

  const tsv = lines.join('\n');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(tsv).then(() => {
      showToast(`✓ Copied ${sorted.length} student rows to clipboard! Open Google Sheets and press Ctrl+V.`);
    }).catch(() => {
      fallbackCopyText(tsv, sorted.length);
    });
  } else {
    fallbackCopyText(tsv, sorted.length);
  }
}

function fallbackCopyText(text, count) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  showToast(`✓ Copied ${count} student rows to clipboard! Open Google Sheets and press Ctrl+V.`);
}

function printStudentsPdfReport() {
  const sortKey = $('exp-stu-sort')?.value || stuSort;
  const filtered = getFilteredStudents();
  const sorted = sortStudentRows(filtered, sortKey).map(({ s }) => s);
  if (!sorted.length) {
    showToast('No students to print for the selected date range.', true);
    return;
  }

  const cleanPhone = raw => {
    if (!raw) return '—';
    const digits = String(raw).replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    return digits || String(raw).trim();
  };

  const rowsHtml = sorted.map((s, i) => `
    <tr>
      <td style="text-align:center;font-weight:600;font-size:10px;">${i + 1}</td>
      <td style="font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;white-space:nowrap;">
        ${escHtml(s.applicationId || '—')}<br>
        <span style="font-size:9.5px;color:#059669;">${escHtml(s.studentId || '')}</span>
        ${s.appliedAt ? `<br><span style="font-size:9px;color:#64748B;font-weight:normal;">${escHtml(formatAppDate(s.appliedAt))}</span>` : ''}
      </td>
      <td><strong>${escHtml(s.name || '—')}</strong><br><span style="font-size:10px;color:#64748B;">${escHtml(s.email || '')}</span></td>
      <td style="font-family:'JetBrains Mono',monospace;font-size:10.5px;white-space:nowrap;">${escHtml(cleanPhone(s.phone))}</td>
      <td style="font-size:10.5px;">${escHtml(s.college || '—')}</td>
      <td style="font-size:10.5px;"><strong>${escHtml(s.domainName || '—')}</strong><br><span style="font-size:9.5px;color:#64748B;">${escHtml(s.mode || 'Online')}</span></td>
      <td style="text-align:center;font-weight:700;font-size:11px;">${s.score !== null && s.score !== undefined ? `${Math.round(s.score)}%` : '<span style="color:#94A3B8;">—</span>'}</td>
      <td style="text-align:right;font-size:11px;">${s.enrolled ? `₹${s.paymentAmount || 0}` : '<span style="color:#94A3B8;">Unpaid</span>'}</td>
      <td style="text-align:center;font-size:10.5px;">${s.attendance?.percentage ?? 0}%<br><span style="font-size:9.5px;color:#64748B;">${s.attendance?.completedHours ?? 0}h</span></td>
      <td style="text-align:center;"><span class="badge ${s.enrolled ? 'badge-green' : (s.score >= 30 ? 'badge-blue' : 'badge-gray')}">${escHtml(s.status || 'applied')}</span></td>
    </tr>
  `).join('');

  const nowStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const enrolledCount = sorted.filter(s => Boolean(s.enrolled)).length;
  const dateRangeLabel = stuDateFrom || stuDateTo ? `${stuDateFrom || 'Start'} to ${stuDateTo || 'Now'}` : 'All Time';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>PGI Winter Internship 2026 - Student Registry (${sorted.length} records)</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 8mm 10mm 10mm 10mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      margin: 0;
      padding: 12px;
      font-size: 11px;
      line-height: 1.35;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #059669;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .brand h1 {
      margin: 0;
      font-size: 18px;
      color: #064E3B;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .brand p {
      margin: 2px 0 0;
      font-size: 11px;
      color: #475569;
    }
    .meta {
      text-align: right;
      font-size: 10px;
      color: #64748B;
    }
    .kpi-row {
      display: flex;
      gap: 16px;
      margin-bottom: 12px;
    }
    .kpi {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 6px 12px;
      flex: 1;
    }
    .kpi-lbl {
      font-size: 9px;
      text-transform: uppercase;
      font-weight: 700;
      color: #64748B;
      letter-spacing: 0.05em;
    }
    .kpi-val {
      font-size: 15px;
      font-weight: 800;
      color: #064E3B;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.5px;
    }
    thead {
      display: table-header-group;
    }
    tr {
      page-break-inside: avoid;
    }
    th {
      background: #F1F5F9;
      color: #334155;
      font-weight: 700;
      text-align: left;
      padding: 6px 8px;
      border: 1px solid #CBD5E1;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    td {
      padding: 6px 8px;
      border: 1px solid #E2E8F0;
      vertical-align: top;
    }
    tbody tr:nth-child(even) {
      background: #F8FAFC;
    }
    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .badge-green { background: #DCFCE7; color: #166534; }
    .badge-blue { background: #DBEAFE; color: #1E40AF; }
    .badge-gray { background: #F1F5F9; color: #475569; }
    .footer {
      margin-top: 14px;
      font-size: 9.5px;
      color: #94A3B8;
      display: flex;
      justify-content: space-between;
      border-top: 1px solid #E2E8F0;
      padding-top: 6px;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="background:#FEF3C7;border:1px solid #FCD34D;color:#92400E;padding:8px 12px;border-radius:6px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">
    <span><strong>Tip:</strong> In the print preview dialog, set Destination to <strong>Save as PDF</strong> and Layout to <strong>Landscape</strong>.</span>
    <button onclick="window.print()" style="background:#059669;color:white;border:none;padding:5px 12px;border-radius:4px;font-weight:700;cursor:pointer;">Print / Save as PDF</button>
  </div>
  <div class="header">
    <div class="brand">
      <h1>Plant Green Inertia &bull; Winter Internship 2026</h1>
      <p>Official Candidate &amp; Student Registry Dossier (10 Days Training &bull; 20 Days Practical Projects)</p>
    </div>
    <div class="meta">
      <div><strong>Generated:</strong> ${nowStr} (IST)</div>
      <div><strong>Date Range Filter:</strong> ${escHtml(dateRangeLabel)}</div>
      <div><strong>Total Records:</strong> ${sorted.length} | <strong>Enrolled:</strong> ${enrolledCount}</div>
      <div><strong>Sorted By:</strong> ${escHtml(sortKey)}</div>
    </div>
  </div>
  <div class="kpi-row">
    <div class="kpi"><div class="kpi-lbl">Total Candidates</div><div class="kpi-val">${sorted.length}</div></div>
    <div class="kpi"><div class="kpi-lbl">Verified Enrolled</div><div class="kpi-val">${enrolledCount}</div></div>
    <div class="kpi"><div class="kpi-lbl">Active Segment</div><div class="kpi-val">${escHtml(stuSegment.toUpperCase())}</div></div>
    <div class="kpi"><div class="kpi-lbl">Date Window</div><div class="kpi-val">${escHtml(dateRangeLabel)}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:26px;text-align:center;">#</th>
        <th style="width:115px;">Candidate UID &amp; Date</th>
        <th>Student Name &amp; Email</th>
        <th style="width:95px;">Mobile</th>
        <th>College / Institute</th>
        <th>Track &amp; Mode</th>
        <th style="width:55px;text-align:center;">Score</th>
        <th style="width:65px;text-align:right;">Payment</th>
        <th style="width:65px;text-align:center;">Attendance</th>
        <th style="width:75px;text-align:center;">Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div class="footer">
    <span>Plant Green Inertia Pvt. Ltd. &bull; Confidential Administrative Report</span>
    <span>Page auto-paginated by browser print engine</span>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 400);
    };
  <\/script>
</body>
</html>`;

  const printWin = window.open('', '_blank');
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  } else {
    showToast('Pop-up blocked. Please allow pop-ups for this site to generate PDF.', true);
  }
}

function openRecordPaymentModal(idx) {
  const s = cacheStudents[idx];
  if (!s) return;
  openAddStudentModal('gpay', s);
}

function toggleAddStudentPaymentMode(method) {
  const paySection = $('add-pay-section');
  const emailInput = $('add-email');
  const emailLabel = $('add-email-lbl');
  const submitBtn = $('btn-add-stu-submit');
  const isPaid = method === 'gpay' || method === 'cash';

  if (paySection) paySection.style.display = isPaid ? 'block' : 'none';
  if (emailInput) emailInput.required = !isPaid;
  if (emailLabel) {
    emailLabel.textContent = isPaid
      ? 'Email Address (optional for GPay/Cash — links existing applicant)'
      : 'Email Address *';
  }
  if (submitBtn) {
    submitBtn.textContent = isPaid
      ? `Confirm ${method === 'cash' ? 'Cash' : 'GPay'} Payment & Enroll`
      : 'Register Candidate';
  }
  const refInput = $('add-pay-ref');
  if (refInput) {
    refInput.placeholder = method === 'cash'
      ? 'Optional Cash Receipt / Note (auto-generated if blank)'
      : 'Optional GPay / UPI Ref ID (auto-generated if blank)';
  }
}

function setDirectPayAmount(amt) {
  const el = $('add-pay-amount');
  if (el) el.value = String(amt);
}

function showEnrolledCredentialsModal(res) {
  const portalUrl = `https://internship.plantgreeninertia.com/student-login.html?uid=${encodeURIComponent(res.studentId || '')}`;
  const waText = [
    `Welcome to Plant Green Inertia Winter Internship 2026!`,
    ``,
    `Name: ${res.name}`,
    `Track: ${res.domainName} (${res.mode})`,
    `Payment: ${res.paymentMethodLabel || 'Paid'} ₹${res.amountRupees} (${res.receiptNo})`,
    ``,
    `Student Portal Login:`,
    `URL: ${portalUrl}`,
    `Private Key (Student ID): ${res.studentId}`,
    `Secret Key: ${res.secretKey}`
  ].join('\n');

  window.__lastEnrolledWaText = waText;

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
      <div>
        <span class="adm-hero-pill" style="background:#DCFCE7;color:#166534;">ENROLLMENT CONFIRMED</span>
        <h3 style="margin:6px 0 0;font-family:'Space Grotesk',sans-serif;font-size:1.2rem;">${escHtml(res.name)} Enrolled</h3>
        <div style="font-size:0.86rem;color:var(--adm-muted);margin-top:2px;">
          ${escHtml(res.paymentMethodLabel || 'Direct')} &bull; ₹${escHtml(res.amountRupees)} &bull; Receipt #${escHtml(res.receiptNo)}
        </div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>

    <div style="background:#F0FDF4;border:1.5px solid #86EFAC;border-radius:12px;padding:14px 16px;margin-bottom:14px;">
      <div style="font-size:0.78rem;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#166534;margin-bottom:8px;">Student Portal Credentials</div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;font-size:0.9rem;">
        <div>
          <div style="font-size:0.75rem;color:var(--adm-muted);">Private Key (Student ID)</div>
          <strong style="font-family:'JetBrains Mono',monospace;font-size:1rem;color:#0F172A;">${escHtml(res.studentId)}</strong>
        </div>
        <div>
          <div style="font-size:0.75rem;color:var(--adm-muted);">Secret Key</div>
          <strong style="font-family:'JetBrains Mono',monospace;font-size:1rem;color:#166534;">${escHtml(res.secretKey)}</strong>
        </div>
        <div>
          <div style="font-size:0.75rem;color:var(--adm-muted);">Candidate UID</div>
          <span style="font-family:'JetBrains Mono',monospace;">${escHtml(res.applicationId || '—')}</span>
        </div>
        <div>
          <div style="font-size:0.75rem;color:var(--adm-muted);">Track &amp; Mode</div>
          <span>${escHtml(res.domainName)} (${escHtml(res.mode)})</span>
        </div>
      </div>
      <div style="margin-top:10px;font-size:0.8rem;color:#334155;word-break:break-all;">
        <strong>Login URL:</strong> <a href="${escHtml(portalUrl)}" target="_blank" rel="noopener">${escHtml(portalUrl)}</a>
      </div>
    </div>

    <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Done</button>
      <button type="button" class="btn btn-green" onclick="copyEnrolledWhatsAppMsg()">Copy Credentials for WhatsApp</button>
    </div>
  `);
}

function copyStudentCredentials(idx) {
  const s = cacheStudents[idx];
  if (!s) return;
  const sid = s.studentId || s.applicationId || '';
  const key = s.portalAccessKey || 'Not provisioned';
  const url = `https://internship.plantgreeninertia.com/student-login.html?uid=${encodeURIComponent(sid)}`;
  const text = [
    `Student Portal Login (${s.name})`,
    `URL: ${url}`,
    `Private Key (Student ID): ${sid}`,
    `Secret Key: ${key}`
  ].join('\n');
  navigator.clipboard?.writeText(text).then(
    () => showToast(`Copied ID (${sid}) & Secret Key for ${s.name}!`),
    () => showToast(`ID: ${sid} | Key: ${key}`, true)
  );
}

function copyEnrolledWhatsAppMsg() {
  const txt = window.__lastEnrolledWaText || '';
  if (!txt) return;
  navigator.clipboard?.writeText(txt).then(
    () => showToast('Student credentials copied to clipboard!'),
    () => showToast('Could not access clipboard. Copy credentials from the box above.', true)
  );
}

function openAddStudentModal(defaultMethod = 'unpaid', existingStudent = null) {
  const s = existingStudent || null;
  const method = (defaultMethod === 'gpay' || defaultMethod === 'cash') ? defaultMethod : 'unpaid';
  const batchOptions = ['<option value="">-- Default Cohort --</option>'].concat(
    cacheBatches.map(b => `<option value="${escHtml(b.id)}"${s?.assignedBatchId === b.id ? ' selected' : ''}>${escHtml(b.name)}</option>`)
  ).join('');
  const mentorOptions = ['<option value="">-- Assign Later --</option>'].concat(
    cacheMentors.map(m => `<option value="${escHtml(m.id)}"${s?.assignedMentorId === m.id ? ' selected' : ''}>${escHtml(m.name)}</option>`)
  ).join('');

  const isExisting = Boolean(s);
  const titleText = isExisting
    ? `Record GPay / Cash Payment — ${escHtml(s.name)}`
    : 'Add Student / Direct Payment';
  const pillText = isExisting ? escHtml(s.applicationId || 'EXISTING APPLICANT') : 'MANUAL ENTRY / DIRECT PAYMENT';

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <span class="adm-hero-pill">${pillText}</span>
        <h3 style="margin:4px 0 0;font-family:'Space Grotesk',sans-serif;font-size:1.18rem;">${titleText}</h3>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <form onsubmit="event.preventDefault(); submitNewStudent();">
      <input id="add-existing-id" type="hidden" value="${escHtml(s?.id || '')}">
      <input id="add-existing-app-id" type="hidden" value="${escHtml(s?.applicationId || '')}">
      <input id="add-existing-app-rec-id" type="hidden" value="${escHtml(s?.applicationRecordId || '')}">

      <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;margin-bottom:12px;">
        <label class="f-lbl" for="add-pay-method" style="margin-bottom:6px;">Payment Settlement Type *</label>
        <select id="add-pay-method" class="f-ctrl" style="margin-bottom:0;font-weight:700;" onchange="toggleAddStudentPaymentMode(this.value)">
          ${isExisting ? '' : `<option value="unpaid"${method === 'unpaid' ? ' selected' : ''}>Unpaid (Candidate Application Only)</option>`}
          <option value="gpay"${method === 'gpay' ? ' selected' : ''}>Paid via GPay / UPI Direct</option>
          <option value="cash"${method === 'cash' ? ' selected' : ''}>Paid via Cash</option>
        </select>
      </div>

      <div id="add-pay-section" style="display:none;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:12px;margin-bottom:12px;">
        <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
          <div>
            <label class="f-lbl" for="add-pay-amount">Fee Paid (INR) *</label>
            <div style="display:flex;gap:6px;align-items:center;">
              <input id="add-pay-amount" class="f-ctrl" type="number" min="1" step="1" value="999" style="margin-bottom:0;" required>
              <button type="button" class="btn btn-outline btn-sm" onclick="setDirectPayAmount(499)" title="Set ₹499">₹499</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="setDirectPayAmount(999)" title="Set ₹999">₹999</button>
            </div>
          </div>
          <div>
            <label class="f-lbl" for="add-pay-ref">GPay / Cash Reference (Optional)</label>
            <input id="add-pay-ref" class="f-ctrl" type="text" placeholder="Optional UPI Ref / Receipt Note" style="margin-bottom:0;">
          </div>
        </div>
        <div style="margin-top:8px;">
          <label class="f-lbl" for="add-pay-note">Admin Remark / Group Note (Optional)</label>
          <input id="add-pay-note" class="f-ctrl" type="text" placeholder="e.g. Advance payment for 6 Months / Paid at office desk" style="margin-bottom:0;">
        </div>
      </div>

      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
        <div><label class="f-lbl" for="add-name">Full Name *</label><input id="add-name" class="f-ctrl" type="text" value="${escHtml(s?.name || '')}" placeholder="Candidate Full Name" required></div>
        <div><label class="f-lbl" id="add-email-lbl" for="add-email">Email Address *</label><input id="add-email" class="f-ctrl" type="email" value="${escHtml(s?.email || '')}" placeholder="candidate@college.edu" required></div>
        <div><label class="f-lbl" for="add-phone">Mobile Number (10 digits) *</label><input id="add-phone" class="f-ctrl" type="tel" value="${escHtml(s?.phone || '')}" placeholder="9876543210" required></div>
        <div><label class="f-lbl" for="add-college">College / Institution</label><input id="add-college" class="f-ctrl" type="text" value="${escHtml(s?.college || '')}" placeholder="College Name"></div>
        <div>
          <label class="f-lbl" for="add-dom-type">Category</label>
          <select id="add-dom-type" class="f-ctrl">
            <option value="Technical"${s?.domainType !== 'Non-Technical' ? ' selected' : ''}>Technical</option>
            <option value="Non-Technical"${s?.domainType === 'Non-Technical' ? ' selected' : ''}>Non-Technical</option>
          </select>
        </div>
        <div>
          <label class="f-lbl" for="add-dom-name">Cohort Track</label>
          <select id="add-dom-name" class="f-ctrl" required>
            ${[
              { group: 'Technical Tracks', items: [
                'Web Development & Full Stack Development',
                'App Development',
                'Python Programming',
                'Artificial Intelligence & Machine Learning',
                'Data Science & Analytics',
                'UI/UX Design',
                'IoT & Embedded Systems',
                'Cyber Security'
              ]},
              { group: 'Non-Technical Tracks', items: [
                'Human Resource Management',
                'Marketing',
                'Finance & Accounting',
                'Digital Marketing',
                'Business Development',
                'Sales'
              ]}
            ].map(g => `<optgroup label="${g.group}">${g.items.map(t => `<option value="${escHtml(t)}"${(s?.domainName || 'Web Development & Full Stack Development') === t ? ' selected' : ''}>${escHtml(t)}</option>`).join('')}</optgroup>`).join('')}
          </select>
        </div>
        <div>
          <label class="f-lbl" for="add-mode">Mode</label>
          <select id="add-mode" class="f-ctrl">
            <option value="Online"${String(s?.mode || '').toLowerCase() !== 'offline' ? ' selected' : ''}>Online (30 Hours)</option>
            <option value="Offline"${String(s?.mode || '').toLowerCase() === 'offline' ? ' selected' : ''}>Offline (30 Hours)</option>
          </select>
        </div>
        <div>
          <label class="f-lbl" for="add-period">Internship Period</label>
          <select id="add-period" class="f-ctrl">
            <option value="1 month">1 month</option>
            <option value="2 weeks">2 weeks</option>
            <option value="1 week">1 week</option>
            <option value="3 months">3 months</option>
            <option value="6 months">6 months</option>
          </select>
        </div>
        <div><label class="f-lbl" for="add-batch">Batch</label><select id="add-batch" class="f-ctrl">${batchOptions}</select></div>
        <div><label class="f-lbl" for="add-mentor">Mentor</label><select id="add-mentor" class="f-ctrl">${mentorOptions}</select></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" id="btn-add-stu-submit" class="btn btn-green">Register Candidate</button>
      </div>
    </form>`);
  toggleAddStudentPaymentMode(method);
}

async function submitNewStudent() {
  const paymentMethod = $('add-pay-method')?.value || 'unpaid';
  const existingId = ($('add-existing-id')?.value || '').trim();
  const payload = {
    paymentMethod,
    fullName: ($('add-name')?.value || '').trim(),
    email: ($('add-email')?.value || '').trim(),
    phone: ($('add-phone')?.value || '').trim(),
    college: ($('add-college')?.value || '').trim() || 'Engineering College',
    domainType: $('add-dom-type')?.value || 'Technical',
    domainName: ($('add-dom-name')?.value || '').trim(),
    mode: $('add-mode')?.value || 'Online',
    internshipPeriod: $('add-period')?.value || '1 month',
    batchId: $('add-batch')?.value || null,
    mentorId: $('add-mentor')?.value || null
  };

  if (paymentMethod === 'gpay' || paymentMethod === 'cash') {
    payload.amountRupees = Number($('add-pay-amount')?.value || 999);
    payload.paymentRef = ($('add-pay-ref')?.value || '').trim();
    payload.adminNotes = ($('add-pay-note')?.value || '').trim();
    payload.applicationId = ($('add-existing-app-id')?.value || '').trim() || undefined;
    payload.applicationRecordId = ($('add-existing-app-rec-id')?.value || '').trim() || undefined;
  }

  const btn = $('btn-add-stu-submit');
  if (btn) btn.disabled = true;
  try {
    const endpoint = existingId && (paymentMethod === 'gpay' || paymentMethod === 'cash')
      ? `/api/admin/students/${encodeURIComponent(existingId)}/record-payment`
      : '/api/admin/students';
    const res = await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    if (res.enrolled) {
      showToast(`Enrolled ${res.name} (${res.studentId}) via ${res.paymentMethodLabel} ₹${res.amountRupees}.`);
      await loadStudents();
      showEnrolledCredentialsModal(res);
    } else {
      showToast(`Registered ${payload.fullName} (${res.applicationId || 'Saved'}).`);
      closeModal();
      await loadStudents();
    }
  } catch (err) {
    showToast(err.message, true);
    if (btn) btn.disabled = false;
  }
}

async function updateStudentStatus(idx, newStatus) {
  const s = cacheStudents[idx];
  if (!s) return;
  try {
    await api(`/api/admin/students/${encodeURIComponent(s.id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: newStatus })
    });
    s.status = newStatus;
    showToast(`Updated ${s.name} status to ${newStatus}.`);
  } catch (err) {
    showToast(err.message, true);
    loadStudents();
  }
}

function openRemoveAllStudentsModal() {
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div>
        <span class="pill red">DANGER ZONE</span>
        <h3 style="margin:6px 0 0;font-family:'Space Grotesk',sans-serif;font-size:1.18rem;color:var(--adm-red);">Remove All Student Details</h3>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <p style="font-size:0.92rem;color:var(--adm-slate);margin:0 0 12px;">
      This permanently deletes <strong>all ${cacheStudents.length} student &amp; candidate records across all cohorts (including Vijayadashami &amp; Diwali batches)</strong>, including applications, assessment attempts, coupons, payment orders, enrollments, attendance logs, submissions, project reports, certificates, and non-admin student login accounts.
    </p>
    <p style="font-size:0.88rem;color:var(--adm-muted);margin:0 0 12px;">
      Tip: To delete only one student without affecting historical cohorts, click <strong>Remove</strong> on that student's row instead. Admin accounts, mentors, batch definitions, question bank, courses, and platform settings will be preserved.
    </p>
    <form onsubmit="event.preventDefault(); executeRemoveAllStudents();">
      <label class="f-lbl" for="confirm-purge-stu">Type <code>DELETE ALL</code> to confirm permanent removal</label>
      <input id="confirm-purge-stu" class="f-ctrl" type="text" placeholder="DELETE ALL" autocomplete="off" required>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" id="btn-confirm-purge-stu" class="btn btn-danger">Permanently Remove All Students</button>
      </div>
    </form>`);
}

async function executeRemoveAllStudents() {
  const confirmText = ($('confirm-purge-stu')?.value || '').trim().toUpperCase();
  if (confirmText !== 'DELETE ALL') {
    showToast('Please type DELETE ALL to confirm.', true);
    return;
  }
  const btn = $('btn-confirm-purge-stu');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Removing...';
  }
  try {
    const res = await api('/api/admin/students', { method: 'DELETE' });
    cacheStudents = [];
    closeModal();
    showToast(`All student details removed (${res.deletedAuthUsers || 0} student login account(s) deleted).`);
    await loadStudents();
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Permanently Remove All Students';
    }
    showToast(err.message, true);
  }
}

function openRemoveStudentModal(idx) {
  const s = cacheStudents[idx];
  if (!s) return;
  const uidLabel = escHtml(s.studentId || s.applicationId || s.id || 'Student');
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div>
        <span class="pill red">REMOVE CANDIDATE</span>
        <h3 style="margin:6px 0 0;font-family:'Space Grotesk',sans-serif;font-size:1.15rem;color:var(--adm-red);">Remove Particular Student</h3>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <div style="background:#FFF5F5;border:1px solid #FECACA;border-radius:10px;padding:12px 14px;margin-bottom:12px;font-size:0.9rem;">
      <div style="font-weight:800;color:var(--adm-navy);">${escHtml(s.name || 'Candidate')} <span class="pill blue" style="margin-left:6px;">${uidLabel}</span></div>
      <div style="color:var(--adm-slate);margin-top:4px;">${escHtml(s.email || '—')} &bull; ${escHtml(s.assignedBatch || 'Cohort')}</div>
    </div>
    <p style="font-size:0.9rem;color:var(--adm-slate);margin:0 0 14px;">
      This permanently removes <strong>only this student's</strong> application, assessment attempts, coupon, payment orders, enrollment, attendance logs, project report, certificate, and login account. All other students (including Vijayadashami &amp; Diwali cohorts) stay completely untouched.
    </p>
    <div style="display:flex;justify-content:flex-end;gap:10px;">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" id="btn-confirm-remove-stu" class="btn btn-danger" onclick="executeRemoveStudent(${idx})">Permanently Remove Student</button>
    </div>`);
}

async function executeRemoveStudent(idx) {
  const s = cacheStudents[idx];
  if (!s) return;
  const btn = $('btn-confirm-remove-stu');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Removing...';
  }
  try {
    const qs = new URLSearchParams({
      email: s.email || '',
      studentId: s.studentId || '',
      applicationId: s.applicationId || '',
      applicationRecordId: s.applicationRecordId || ''
    });
    const targetKey = encodeURIComponent(s.id || s.applicationRecordId || s.applicationId || s.email || 'student');
    await api(`/api/admin/students/${targetKey}?${qs.toString()}`, { method: 'DELETE' });
    cacheStudents.splice(idx, 1);
    closeModal();
    showToast(`Removed ${s.name || s.email || 'student'} cleanly.`);
    await loadStudents();
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Permanently Remove Student';
    }
    showToast(err.message, true);
  }
}

function jumpToStudentAttendance(idx) {
  const s = cacheStudents[idx];
  window.__prefillStudentId = s?.studentId || '';
  showTab('submissions', 'attendance');
}

function openStudentModal(idx) {
  const s = cacheStudents[idx];
  if (!s) return;

  const batchOptions = ['<option value="">-- Unassigned --</option>'].concat(
    cacheBatches.map(b => {
      const sel = (s.assignedBatchId && String(s.assignedBatchId) === String(b.id)) || (!s.assignedBatchId && s.assignedBatch === b.name);
      return `<option value="${escHtml(b.id)}"${sel ? ' selected' : ''}>${escHtml(b.name)} (${escHtml(b.mode || 'Online & Offline')})</option>`;
    })
  ).join('');

  const mentorOptions = ['<option value="">-- Unassigned --</option>'].concat(
    cacheMentors.map(m => {
      const sel = (s.assignedMentorId && String(s.assignedMentorId) === String(m.id)) || (!s.assignedMentorId && s.assignedMentor === m.name);
      const roleDesc = m.domain || m.title || m.specialization;
      return `<option value="${escHtml(m.id)}"${sel ? ' selected' : ''}>${escHtml(m.name)}${roleDesc ? ' — ' + escHtml(roleDesc) : ''}</option>`;
    })
  ).join('');

  const isTech = !s.domainType || s.domainType === 'Technical' || s.domainType === 'Core';
  const domainType = isTech ? 'Technical' : 'Non-Technical';

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
      <div>
        <span class="pill blue" style="margin-bottom:6px;">${escHtml(s.studentId || s.applicationId || 'Applicant')}</span>
        <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;font-size:1.18rem;">${escHtml(s.name)}</h3>
        <div style="font-size:0.9rem;color:var(--adm-muted);margin-top:2px;">${escHtml(s.email)} · ${escHtml(s.phone || 'No phone')}</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>

    <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:11px;padding:12px 14px;margin-bottom:16px;font-size:0.9rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;">
      <div><strong>College:</strong><br>${escHtml(s.college || '—')} (${escHtml(s.department || '—')})</div>
      <div><strong>Period / Duration:</strong><br>${escHtml(s.internshipPeriod || s.duration || '30 Hours')}</div>
      <div><strong>Payment Ref / Receipt:</strong><br>${escHtml(s.paymentRef || '—')} / ${escHtml(s.receiptNo || '—')}</div>
      <div><strong>Address:</strong><br>${escHtml(s.address || '—')}</div>
    </div>
    ${s.enrolled ? `
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:11px;padding:12px 14px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:0.76rem;font-weight:800;text-transform:uppercase;color:#166534;margin-bottom:4px;">Student Portal Login Credentials</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:0.86rem;color:#0F172A;">
            <strong>ID:</strong> ${escHtml(s.studentId || '—')} &nbsp;|&nbsp; <strong>Key:</strong> ${escHtml(s.portalAccessKey || 'Not provisioned')}
          </div>
        </div>
        <button type="button" class="btn btn-green btn-sm" onclick="copyStudentCredentials(${idx})">Copy ID &amp; Key</button>
      </div>
    ` : ''}
    ${!s.enrolled ? `
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:11px;padding:12px 14px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong style="font-size:0.92rem;color:#166534;">Paid via GPay or Cash?</strong>
          <div style="font-size:0.82rem;color:#334155;">Record their direct payment, assign a Student ID, and generate portal login keys immediately.</div>
        </div>
        <button type="button" class="btn btn-green btn-sm" onclick="openRecordPaymentModal(${idx})">Record GPay / Cash Payment</button>
      </div>
    ` : ''}
    ${s.whyHire && s.whyHire !== '—' ? `<div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;margin-bottom:16px;font-size:0.9rem;"><strong>Statement of Purpose:</strong> ${escHtml(s.whyHire)}</div>` : ''}

    <form onsubmit="event.preventDefault(); submitStudentAssignment(${idx});">
      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
        <div>
          <label class="f-lbl" for="m-dom-type">Track Category</label>
          <select id="m-dom-type" class="f-ctrl">
            <option value="Technical"${domainType === 'Technical' ? ' selected' : ''}>Technical Track</option>
            <option value="Non-Technical"${domainType === 'Non-Technical' ? ' selected' : ''}>Non-Technical Track</option>
          </select>
        </div>
        <div>
          <label class="f-lbl" for="m-dom-name">Assigned Domain / Track</label>
          <input id="m-dom-name" class="f-ctrl" type="text" value="${escHtml(s.domainName || '')}" placeholder="e.g. Web Development">
        </div>
        <div>
          <label class="f-lbl" for="m-batch">Assign Cohort Batch</label>
          <select id="m-batch" class="f-ctrl">${batchOptions}</select>
        </div>
        <div>
          <label class="f-lbl" for="m-mentor">Assign Mentor</label>
          <select id="m-mentor" class="f-ctrl">${mentorOptions}</select>
        </div>
      </div>

      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">Save Track, Batch &amp; Mentor</button>
      </div>
    </form>

    <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--adm-line);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <div>
          <strong style="font-size:0.94rem;color:var(--adm-navy);">Assessment Device Override</strong>
          <div style="font-size:0.82rem;color:var(--adm-muted);">Allow this student to take the assessment on a mobile phone or tablet.</div>
        </div>
        ${pillBadge(s.mobileOverride ? 'Mobile Allowed' : 'Desktop Only', s.mobileOverride ? 'blue' : 'gray')}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input id="m-mobile-reason" class="f-ctrl" style="flex:1;min-width:210px;margin-bottom:0;" type="text" value="${escHtml(s.mobileOverrideReason || '')}" placeholder="Reason (e.g. Student has no computer)">
        <button type="button" class="btn ${s.mobileOverride ? 'btn-danger' : 'btn-outline'} btn-sm" onclick="submitStudentMobileOverride(${idx}, ${s.mobileOverride ? 'false' : 'true'})">
          ${s.mobileOverride ? 'Revoke Mobile Override' : 'Allow Mobile Assessment'}
        </button>
      </div>
    </div>

    <div style="margin-top:16px;padding-top:14px;border-top:1px solid #FECACA;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <div style="font-size:0.84rem;color:var(--adm-muted);">Permanently delete only this student's records &amp; login account.</div>
      <button type="button" class="btn btn-danger btn-sm" onclick="openRemoveStudentModal(${idx})">Remove This Student</button>
    </div>`);
}

async function submitStudentMobileOverride(idx, allow) {
  const s = cacheStudents[idx];
  if (!s) return;
  const reason = ($('m-mobile-reason')?.value || '').trim();
  if (allow && reason.length < 3) {
    showToast('Enter a short reason for allowing mobile assessment (min 3 chars).', true);
    return;
  }
  try {
    const res = await api(`/api/admin/students/${encodeURIComponent(s.id)}/mobile-override`, {
      method: 'POST',
      body: JSON.stringify({
        allowed: Boolean(allow),
        reason: reason || (allow ? 'Approved by admin' : 'Revoked by admin'),
        email: s.email,
        applicationId: s.applicationId
      })
    });
    showToast(res.message || 'Mobile assessment override updated.');
    closeModal();
    await loadStudents();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function submitStudentAssignment(idx) {
  const s = cacheStudents[idx];
  if (!s) return;
  try {
    await api(`/api/admin/students/${encodeURIComponent(s.id)}/assign`, {
      method: 'POST',
      body: JSON.stringify({
        domainType: $('m-dom-type')?.value || s.domainType,
        domainName: $('m-dom-name')?.value.trim() || s.domainName,
        batchId: $('m-batch')?.value || null,
        mentorId: $('m-mentor')?.value || null,
        applicationId: s.applicationId,
        applicationRecordId: s.applicationRecordId,
        email: s.email
      })
    });
    showToast(`Saved cohort assignments for ${s.name}.`);
    closeModal();
    await loadStudents();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ----------------------------------------------------------------------------
// VIEW 3: Assessment & Proctoring (Stitch Surveillance + Question Bank)
// ----------------------------------------------------------------------------
let attpSegment = 'all';
let attpPage = 1;
const ATTP_PAGE_SIZE = 8;

let qSegment = 'all';
let qPage = 1;
const Q_PAGE_SIZE = 15;

async function loadAssessments() {
  const sub = curSubTab.assessments || 'attempts';
  const tabsHtml = renderSubTabs('assessments', [
    { key: 'attempts', label: 'Active Assessment Streams & Logs' },
    { key: 'questions', label: 'Question Bank' }
  ]);

  if (sub === 'questions') {
    cacheQuestions = await api('/api/admin/questions');
    qPage = 1;

    const totalQ = cacheQuestions.length;
    const techCount = cacheQuestions.filter(q => String(q.category || 'tech').toLowerCase() === 'tech').length;
    const nonTechCount = cacheQuestions.filter(q => String(q.category || '').toLowerCase() === 'non-tech').length;
    const sets = Array.from(new Set(cacheQuestions.map(q => Number(q.question_set ?? 1)))).sort((a, b) => a - b);

    $('admin-view').innerHTML = `
      <div class="adm-stu-hero">
        <div>
          <div><span class="adm-hero-pill">ITEM REPOSITORY &bull; LIVE BANK</span></div>
          <h2>Assessment &amp; Proctoring</h2>
          <p>Curate randomized scholarship MCQs across question sets, mark weights, and active pool controls.</p>
        </div>
        <div class="adm-hero-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="showTab('settings', 'exam')">Proctoring Rules / Settings</button>
          <button type="button" class="btn btn-green btn-sm" onclick="openQuestionModal(-1)">+ Add Question</button>
        </div>
      </div>
      ${tabsHtml}
      <div class="adm-panel">
        <div class="adm-panel-head">
          <div>
            <h3 id="q-head-title" style="margin:0;">Assessment Question Bank (${totalQ})</h3>
            <span style="font-size:0.82rem;color:var(--adm-muted);margin-top:2px;display:block;">
              Technical &amp; Non-Technical track MCQ repositories
            </span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="pill blue">Randomized Set Mixing Active</span>
          </div>
        </div>

        <div class="adm-seg-bar">
          <div class="adm-seg-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input id="f-q-search" type="search" placeholder="Search questions by text or answer option..." oninput="qPage=1; renderQuestionsTable()">
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select id="f-q-set" class="f-ctrl" style="padding:7px 12px;font-size:0.86rem;border-radius:8px;font-weight:600;min-width:120px;" onchange="qPage=1; renderQuestionsTable()">
              <option value="all">All Sets</option>
              ${sets.map(s => `<option value="${s}">Set ${s}</option>`).join('')}
            </select>
            <div class="adm-seg-pills" role="group" aria-label="Question track filters">
              <button type="button" class="adm-seg-pill${qSegment === 'all' ? ' active' : ''}" data-qseg="all" onclick="setQuestionSegment('all')">All Questions (${totalQ})</button>
              <button type="button" class="adm-seg-pill${qSegment === 'tech' ? ' active' : ''}" data-qseg="tech" onclick="setQuestionSegment('tech')"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:5px;vertical-align:-1px;" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>Technical Questions (${techCount})</button>
              <button type="button" class="adm-seg-pill${qSegment === 'non-tech' ? ' active' : ''}" data-qseg="non-tech" onclick="setQuestionSegment('non-tech')"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:5px;vertical-align:-1px;" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>Non-Tech Questions (${nonTechCount})</button>
            </div>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:46px;">#</th>
                <th>Question</th>
                <th>Track</th>
                <th>Set &amp; Marks</th>
                <th>Correct Answer</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="q-tbody"></tbody>
          </table>
          <div id="q-table-foot" class="adm-table-foot"></div>
        </div>
      </div>`;

    renderQuestionsTable();
    return;
  }

  const [attempts, settings, blockedLogs] = await Promise.all([
    api('/api/admin/attempts'),
    api('/api/admin/settings').catch(() => cacheSettings || {}),
    api('/api/admin/audit-logs?action=ASSESSMENT_DEVICE_BLOCKED').catch(() => [])
  ]);
  cacheAttempts = Array.isArray(attempts) ? attempts : [];
  cacheSettings = settings || {};
  const blockedArr = Array.isArray(blockedLogs) ? blockedLogs : [];
  cacheBlockedDeviceCount = blockedArr.length;
  cacheBlockedDevices = blockedArr.slice(0, 30).map(b => ({
    id: b.id,
    applicationId: b.details?.application_id || b.target_id || 'UNKNOWN',
    email: b.details?.email || b.admin_email || '',
    time: b.details?.time || b.created_at,
    userAgent: b.details?.user_agent || '',
    reason: b.details?.reason || 'device_not_allowed',
    endpoint: b.details?.endpoint || ''
  }));
  const desktopOnlyOn = cacheSettings.desktop_only !== false;
  attpPage = 1;

  const total = cacheAttempts.length;
  const inProgressCnt = cacheAttempts.filter(a => a.status === 'in_progress').length;
  const flaggedCnt = cacheAttempts.filter(a => Number(a.strikes || 0) > 0 || Number(a.violationEvents || 0) > 0 || a.status === 'auto_submitted').length;
  const completedCnt = cacheAttempts.filter(a => a.status === 'submitted' || a.status === 'auto_submitted').length;
  const avgScore = total
    ? (Math.round((cacheAttempts.reduce((acc, x) => acc + Number(x.scorePercent || 0), 0) / total) * 10) / 10)
    : 0;
  const passMark = Number(cacheSettings.pass_mark ?? 30);
  const passedCnt = cacheAttempts.filter(a => Number(a.scorePercent || 0) >= passMark).length;
  const passRatePct = total ? (Math.round((passedCnt / total) * 1000) / 10) : 0;

  // Aggregate live violation breakdown across all attempts
  const typeTotals = {};
  let totalViolCount = 0;
  for (const a of cacheAttempts) {
    const br = a.violationBreakdown || {};
    for (const [k, v] of Object.entries(br)) {
      typeTotals[k] = (typeTotals[k] || 0) + Number(v || 0);
      totalViolCount += Number(v || 0);
    }
  }
  const topTypes = Object.entries(typeTotals).sort((a, b) => b[1] - a[1]).slice(0, 4);

  const flaggedAttempts = cacheAttempts
    .map((a, idx) => ({ a, idx }))
    .filter(({ a }) => Number(a.strikes || 0) > 0 || Number(a.violationEvents || 0) > 0);

  const durMins = Math.max(1, Math.round(Number(cacheSettings.duration_seconds ?? 1200) / 60));

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div><span class="adm-hero-pill">&bull; LIVE SURVEILLANCE &amp; LOGS &bull; ACTIVE SESSION</span></div>
        <h2>Assessment &amp; Proctoring</h2>
        <p>Monitor live and completed candidate assessment sessions, review proctoring integrity flags, and manage rules.</p>
      </div>
      <div class="adm-hero-actions">
        <label style="display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border:1px solid var(--adm-line);border-radius:9px;background:#fff;font-size:0.84rem;font-weight:700;cursor:pointer;">
          <input id="assm-desktop-only-toggle" type="checkbox"${desktopOnlyOn ? ' checked' : ''} onchange="toggleDesktopOnlySetting(this.checked)">
          <span>Desktop only</span>
          ${pillBadge(desktopOnlyOn ? 'ON' : 'OFF', desktopOnlyOn ? 'green' : 'gray')}
        </label>
        <button type="button" class="btn btn-outline btn-sm" onclick="showTab('settings', 'exam')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/></svg>
          Proctoring Rules / Settings
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="refreshCurrentTab()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          Force Refresh
        </button>
        <button type="button" class="btn btn-green btn-sm" onclick="downloadWithAuth('/api/admin/attempts/export.csv', 'assessment-results.csv')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Export Proctor Logs
        </button>
      </div>
    </div>

    ${tabsHtml}

    <div class="kpi-grid">
      ${kpiCard('ACTIVE LIVE TESTS', String(inProgressCnt), `${inProgressCnt > 0 ? 'Sessions running now' : 'No candidate in live exam'}`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v22M4.93 4.93l14.14 14.14M1 12h22M4.93 19.07l14.14-14.14"/></svg>', 'green', '', total ? Math.round((inProgressCnt / total) * 100) : 8, '')}
      ${kpiCard('FLAGGED INFRACTIONS', String(flaggedCnt), `${flaggedCnt > 0 ? 'Requiring admin review' : 'Zero integrity warnings'}`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>', flaggedCnt > 0 ? 'red' : 'green', "setAttemptSegment('flagged')", total ? Math.round((flaggedCnt / total) * 100) : 4, flaggedCnt > 0 ? 'red' : '')}
      ${kpiCard('BLOCKED MOBILE ATTEMPTS', String(cacheBlockedDeviceCount), `${desktopOnlyOn ? 'Phones & tablets rejected' : 'Desktop-only disabled'} · View log`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/></svg>', cacheBlockedDeviceCount > 0 ? 'red' : 'blue', 'openBlockedDevicesModal()', '', cacheBlockedDeviceCount > 0 ? 'red' : '')}
      ${kpiCard('TESTS COMPLETED', String(completedCnt), `Avg. Score: ${avgScore}%`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/></svg>', 'blue', "setAttemptSegment('completed')", total ? Math.round((completedCnt / total) * 100) : 10, 'slate')}
      ${kpiCard('QUALIFIED PASS RATE', `${passRatePct}%`, `${passedCnt} of ${total} >= ${passMark}% threshold`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>', 'green', '', passRatePct, '')}
    </div>

    <div class="adm-seg-bar">
      <div class="adm-seg-search">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="f-attp-q" type="search" placeholder="Search candidate by name, email, UID, or voucher..." oninput="attpPage=1; renderAttemptsTable()">
      </div>
      <div class="adm-seg-pills" role="group" aria-label="Assessment stream filters">
        <button type="button" class="adm-seg-pill${attpSegment === 'all' ? ' active' : ''}" data-aseg="all" onclick="setAttemptSegment('all')">All Sessions (${total})</button>
        <button type="button" class="adm-seg-pill${attpSegment === 'flagged' ? ' active' : ''}" data-aseg="flagged" onclick="setAttemptSegment('flagged')">Flagged Only (${flaggedCnt})</button>
        <button type="button" class="adm-seg-pill${attpSegment === 'completed' ? ' active' : ''}" data-aseg="completed" onclick="setAttemptSegment('completed')">Completed (${completedCnt})</button>
        <button type="button" class="adm-seg-pill${attpSegment === 'live' ? ' active' : ''}" data-aseg="live" onclick="setAttemptSegment('live')">In Progress (${inProgressCnt})</button>
      </div>
    </div>

    <div class="table-wrap">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--adm-line);background:#fff;">
        <div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:0.9rem;color:var(--adm-navy);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
          Active &amp; Completed Assessment Streams
        </div>
        <span style="font-size:0.78rem;font-weight:800;letter-spacing:0.06em;color:var(--adm-green);">&bull; REAL-TIME DB SYNC</span>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Candidate</th>
            <th>Score &amp; Voucher</th>
            <th>Integrity Status</th>
            <th>Feed Status</th>
            <th>Strikes / Events</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="attp-tbody"></tbody>
      </table>
      <div id="attp-table-foot" class="adm-table-foot"></div>
    </div>

    <div class="adm-grid-3">
      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Flag Detection Breakdown</h3>
          <span class="pill blue">${totalViolCount} Events</span>
        </div>
        ${topTypes.length ? topTypes.map(([tKey, cnt]) => {
          const pct = totalViolCount ? Math.round((cnt / totalViolCount) * 100) : 0;
          return `
            <div style="margin-bottom:12px;">
              <div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:4px;">
                <strong style="text-transform:uppercase;color:var(--adm-slate);">${escHtml(tKey.replace(/_/g, ' '))}</strong>
                <span style="font-weight:700;">${pct}% (${cnt})</span>
              </div>
              <div class="adm-prog-track"><div class="adm-prog-fill" style="width:${Math.max(4, pct)}%;background:${cnt >= 3 ? 'var(--adm-red)' : 'var(--adm-green)'};"></div></div>
            </div>`;
        }).join('') : '<p style="color:var(--adm-muted);font-size:0.92rem;margin:0;">No proctoring infractions detected across recorded attempts.</p>'}
      </section>

      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Active Integrity Alerts</h3>
          ${pillBadge(flaggedAttempts.length ? `${flaggedAttempts.length} PRIORITY` : 'CLEAN', flaggedAttempts.length ? 'red' : 'gray')}
        </div>
        ${flaggedAttempts.length ? `
          <div style="display:grid;gap:10px;max-height:300px;overflow-y:auto;padding-right:4px;">
            ${flaggedAttempts.map(({ a, idx }) => `
              <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div style="min-width:0;">
                  <strong style="display:block;font-size:0.9rem;color:var(--adm-navy);">${escHtml(a.topViolationLabel || 'Proctoring Event')} (${escHtml(a.name)})</strong>
                  <span style="font-size:0.84rem;color:var(--adm-muted);">${a.strikes ?? 0} strikes &bull; ${a.violationEvents ?? 0} logged events</span>
                </div>
                <button type="button" class="btn btn-outline btn-sm" onclick="openViolationModal(${idx})">Inspect</button>
              </div>`).join('')}
          </div>` : '<p style="color:var(--adm-muted);font-size:0.92rem;margin:0;">Clean proctoring window &mdash; no flagged integrity alerts.</p>'}
      </section>

      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Proctor &amp; Exam Policy</h3>
          <span style="font-size:0.82rem;font-weight:800;color:var(--adm-green);">&bull; OPERATIONAL</span>
        </div>
        <div style="display:grid;gap:10px;font-size:0.92rem;">
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--adm-muted);">Assessment Duration</span>
            <strong>${durMins} mins (${escHtml(cacheSettings.question_count ?? 25)} MCQs)</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--adm-muted);">Auto-Submit Strike Guard</span>
            <strong>After 3 Strikes</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--adm-muted);">Qualifying Cutoff</span>
            <strong>${passMark} / ${escHtml(cacheSettings.total_marks ?? 100)} Marks</strong>
          </div>
        </div>
      </section>
    </div>`;

  renderAttemptsTable();
}

function setAttemptSegment(seg) {
  attpSegment = seg;
  attpPage = 1;
  document.querySelectorAll('.adm-seg-pill[data-aseg]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-aseg') === seg);
  });
  renderAttemptsTable();
}

function setAttemptPage(p) {
  attpPage = Math.max(1, Number(p || 1));
  renderAttemptsTable();
}

function renderAttemptsTable() {
  const tbody = $('attp-tbody');
  const foot = $('attp-table-foot');
  if (!tbody) return;
  const q = ($('f-attp-q')?.value || '').trim().toLowerCase();

  const rows = cacheAttempts.map((a, idx) => ({ a, idx })).filter(({ a }) => {
    if (attpSegment === 'flagged' && !(Number(a.strikes || 0) > 0 || Number(a.violationEvents || 0) > 0 || a.status === 'auto_submitted')) return false;
    if (attpSegment === 'completed' && !['submitted', 'auto_submitted'].includes(String(a.status || '').toLowerCase())) return false;
    if (attpSegment === 'live' && a.status !== 'in_progress') return false;
    if (q) {
      const hay = [a.name, a.email, a.applicationId, a.couponCode, a.topViolationLabel].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / ATTP_PAGE_SIZE));
  if (attpPage > totalPages) attpPage = totalPages;

  if (!total) {
    tbody.innerHTML = emptyTableRow(6, 'No matching assessment sessions found.');
    if (foot) foot.innerHTML = '<span>Showing 0 sessions</span><span></span>';
    return;
  }

  const startIdx = (attpPage - 1) * ATTP_PAGE_SIZE;
  const pageRows = rows.slice(startIdx, startIdx + ATTP_PAGE_SIZE);

  tbody.innerHTML = pageRows.map(({ a, idx }) => {
    const strikes = Number(a.strikes || 0);
    const evts = Number(a.violationEvents || 0);
    const isFlagged = strikes >= 2 || a.status === 'auto_submitted';
    const isWarn = !isFlagged && (strikes > 0 || evts > 0);

    let integrityHtml = `<span class="adm-integrity-box flag-green">CLEAN &bull; NO FLAGS</span>`;
    if (isFlagged) {
      integrityHtml = `<span class="adm-integrity-box flag-red">FLAGGED: ${escHtml((a.topViolationLabel || 'VIOLATION').slice(0, 26))}</span>`;
    } else if (isWarn) {
      integrityHtml = `<span class="adm-integrity-box flag-amber">NOTICE: ${escHtml((a.topViolationLabel || 'EVENT').slice(0, 26))}</span>`;
    }

    const feedHtml = isFlagged
      ? `<span style="color:var(--adm-red);font-weight:700;font-size:0.88rem;">&bull; Alert (${evts} evt)</span>`
      : (a.status === 'in_progress'
        ? `<span style="color:var(--adm-green);font-weight:700;font-size:0.88rem;">&bull; Camera Active</span>`
        : `<span style="color:var(--adm-slate);font-weight:600;font-size:0.88rem;">&bull; Feed Clear</span>`);

    const iniBg = isFlagged ? 'background:#FEE2E2;color:#991B1B;' : (isWarn ? 'background:#FEF3C7;color:#92400E;' : '');

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;min-width:190px;">
            <span class="adm-act-ini" style="width:34px;height:34px;font-size:0.84rem;${iniBg}">${escHtml(getInitials(a.name))}</span>
            <div style="min-width:0;">
              <strong style="display:block;color:var(--adm-navy);">${escHtml(a.name)}</strong>
              <span style="font-family:'JetBrains Mono',monospace;font-size:0.84rem;color:var(--adm-muted);">${escHtml(a.applicationId || a.email || '—')}</span>
            </div>
          </div>
        </td>
        <td>
          <div style="font-weight:700;font-size:0.92rem;">${escHtml(a.scorePercent ?? 0)}% <span style="font-weight:500;color:var(--adm-muted);">(${escHtml(a.correctCount ?? 0)}/${escHtml(a.totalQuestions ?? 25)})</span></div>
          <div style="font-size:0.84rem;color:var(--adm-muted);">${escHtml(a.status || 'in_progress')} &bull; ${fmtDate(a.submittedAt || a.startedAt, true)}</div>
          ${a.couponCode ? `<div style="font-family:'JetBrains Mono',monospace;font-size:0.82rem;color:var(--adm-green);font-weight:700;margin-top:2px;">${escHtml(a.couponCode)} (${escHtml(a.couponDiscount ?? 0)}%)</div>` : ''}
        </td>
        <td>${integrityHtml}</td>
        <td>${feedHtml}</td>
        <td>
          ${pillBadge(`${strikes} strike${strikes === 1 ? '' : 's'}`, strikes >= 3 ? 'red' : (strikes > 0 ? 'yellow' : 'green'))}
          <div style="font-size:0.82rem;color:var(--adm-muted);margin-top:3px;">${evts} total event${evts === 1 ? '' : 's'}</div>
        </td>
        <td>
          <button type="button" class="btn ${strikes > 0 || evts > 0 ? 'btn-green' : 'btn-outline'} btn-sm" onclick="openViolationModal(${idx})">
            ${strikes > 0 || evts > 0 ? 'Review Feed' : 'View Log'}
          </button>
        </td>
      </tr>`;
  }).join('');

  if (foot) {
    const fromN = startIdx + 1;
    const toN = startIdx + pageRows.length;
    const pageButtons = Array.from({ length: totalPages }, (_, i) => i + 1)
      .slice(Math.max(0, attpPage - 3), Math.min(totalPages, attpPage + 2))
      .map(p => `<button type="button" class="adm-page-btn${p === attpPage ? ' active' : ''}" onclick="setAttemptPage(${p})">${p}</button>`)
      .join('');
    foot.innerHTML = `
      <span>Showing <strong>${fromN}&ndash;${toN}</strong> of <strong>${total}</strong> candidate session${total === 1 ? '' : 's'}</span>
      <div class="adm-pager">
        <button type="button" class="adm-page-btn" ${attpPage <= 1 ? 'disabled' : ''} onclick="setAttemptPage(${attpPage - 1})">Previous</button>
        ${pageButtons}
        <button type="button" class="adm-page-btn" ${attpPage >= totalPages ? 'disabled' : ''} onclick="setAttemptPage(${attpPage + 1})">Next</button>
      </div>`;
  }
}

async function openViolationModal(idx) {
  const a = cacheAttempts[idx];
  if (!a) return;
  openModal('<div class="hub-loader-center" style="min-height:180px;"><div class="hub-loader-ring"></div><p class="hub-loader-text">Loading proctoring evidence...</p></div>');
  try {
    const viols = await api(`/api/admin/attempts/${encodeURIComponent(a.id)}/violations`);
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div>
          <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;">Proctoring Evidence Timeline</h3>
          <div style="font-size:0.9rem;color:var(--adm-muted);">${escHtml(a.name)} · ${escHtml(a.email)} · Score ${escHtml(a.scorePercent)}%</div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
      </div>
      ${viols.length ? `
        <div style="display:grid;gap:12px;">
          ${viols.map((v, i) => {
            const imgSrc = safeImageSrc(v.snapshot);
            return `
              <div style="border:1px solid var(--adm-line);border-radius:11px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;background:#F8FAFC;">
                <div>
                  <div style="font-weight:700;">#${i + 1} · ${escHtml(v.label || v.type)} ${v.counted ? pillBadge('Strike Counted', 'red') : pillBadge('Logged Notice', 'gray')}</div>
                  <div style="font-size:0.88rem;color:var(--adm-muted);margin-top:4px;">${fmtDate(v.occurred_at, true)}</div>
                </div>
                ${imgSrc ? `<img src="${imgSrc}" alt="Proctor capture" style="width:140px;height:79px;object-fit:cover;border-radius:8px;border:1px solid var(--adm-line);">` : '<span style="font-size:0.84rem;color:var(--adm-muted);">No snapshot attached</span>'}
              </div>`;
          }).join('')}
        </div>` : '<p style="color:var(--adm-muted);margin:12px 0;">Clean session — zero proctoring violations recorded.</p>'}`);
  } catch (err) {
    closeModal();
    showToast(err.message, true);
  }
}

function setQuestionSegment(seg) {
  qSegment = seg;
  qPage = 1;
  document.querySelectorAll('.adm-seg-pill[data-qseg]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-qseg') === seg);
  });
  renderQuestionsTable();
}

function setQuestionPage(p) {
  qPage = Math.max(1, Number(p || 1));
  renderQuestionsTable();
}

function renderQuestionsTable() {
  const tbody = $('q-tbody');
  const foot = $('q-table-foot');
  if (!tbody) return;

  const qSearch = ($('f-q-search')?.value || '').trim().toLowerCase();
  const setFilter = $('f-q-set')?.value || 'all';

  const filtered = cacheQuestions.map((q, originalIdx) => ({ q, originalIdx })).filter(({ q }) => {
    const cat = String(q.category || 'tech').toLowerCase();
    if (qSegment === 'tech' && cat !== 'tech') return false;
    if (qSegment === 'non-tech' && cat !== 'non-tech') return false;
    if (setFilter !== 'all' && String(q.question_set ?? 1) !== setFilter) return false;

    if (qSearch) {
      const prompt = String(q.text || q.question || '').toLowerCase();
      const opts = (Array.isArray(q.options) ? q.options : []).map(o => String(o?.text || o || '')).join(' ').toLowerCase();
      if (!prompt.includes(qSearch) && !opts.includes(qSearch)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / Q_PAGE_SIZE));
  if (qPage > totalPages) qPage = totalPages;

  const titleEl = $('q-head-title');
  if (titleEl) {
    const trackLabel = qSegment === 'tech' ? 'Technical Questions' : (qSegment === 'non-tech' ? 'Non-Tech Questions' : 'Assessment Question Bank');
    titleEl.textContent = `${trackLabel} (${total})`;
  }

  if (!total) {
    tbody.innerHTML = emptyTableRow(7, 'No matching questions found for this filter.');
    if (foot) foot.innerHTML = '<span>Showing 0 questions</span><span></span>';
    return;
  }

  const startIdx = (qPage - 1) * Q_PAGE_SIZE;
  const pageRows = filtered.slice(startIdx, startIdx + Q_PAGE_SIZE);

  tbody.innerHTML = pageRows.map(({ q, originalIdx }, rowI) => {
    const rawText = String(q.text || q.question || q.prompt || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const opts = Array.isArray(q.options) ? q.options : [];
    const corrId = String(q.correct_option_id || 'a').toLowerCase();
    const matchedOpt = opts.find(o => String(o?.id || '').toLowerCase() === corrId);
    const optLabel = matchedOpt
      ? `${corrId.toUpperCase()}: ${matchedOpt.text || ''}`
      : corrId.toUpperCase();
    const active = q.active !== false && q.is_active !== false;
    const isTech = String(q.category || 'tech').toLowerCase() !== 'non-tech';
    const catBadge = isTech
      ? `<span class="pill blue" style="font-weight:700;">Technical</span>`
      : `<span class="pill" style="background:#F3E8FF;color:#6B21A8;border:1px solid #E9D5FF;font-weight:700;">Non-Tech</span>`;

    return `
      <tr>
        <td style="font-family:'JetBrains Mono',monospace;color:var(--adm-muted);font-size:0.82rem;">${startIdx + rowI + 1}</td>
        <td style="max-width:440px;">
          <div style="font-weight:700;color:var(--adm-navy);line-height:1.4;">${escHtml(rawText.slice(0, 180))}${rawText.length > 180 ? '...' : ''}</div>
        </td>
        <td>${catBadge}</td>
        <td>${pillBadge('Set ' + (q.question_set ?? 1), 'blue')} <span style="font-size:0.88rem;color:var(--adm-muted);margin-left:4px;">${escHtml(q.marks ?? 4)} marks</span></td>
        <td style="font-size:0.88rem;color:var(--adm-green);font-weight:700;max-width:220px;">${escHtml(optLabel)}</td>
        <td>${pillBadge(active ? 'active' : 'inactive', active ? 'green' : 'gray')}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="openQuestionModal(${originalIdx})">Edit</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="toggleQuestion(${originalIdx})">${active ? 'Disable' : 'Enable'}</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteQuestion(${originalIdx})">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');

  if (foot) {
    const fromN = startIdx + 1;
    const toN = startIdx + pageRows.length;
    const pageButtons = Array.from({ length: totalPages }, (_, i) => i + 1)
      .slice(Math.max(0, qPage - 3), Math.min(totalPages, qPage + 2))
      .map(p => `<button type="button" class="adm-page-btn${p === qPage ? ' active' : ''}" onclick="setQuestionPage(${p})">${p}</button>`)
      .join('');
    foot.innerHTML = `
      <span>Showing <strong>${fromN}&ndash;${toN}</strong> of <strong>${total}</strong> question${total === 1 ? '' : 's'}</span>
      <div class="adm-pager">
        <button type="button" class="adm-page-btn" ${qPage <= 1 ? 'disabled' : ''} onclick="setQuestionPage(${qPage - 1})">Previous</button>
        ${pageButtons}
        <button type="button" class="adm-page-btn" ${qPage >= totalPages ? 'disabled' : ''} onclick="setQuestionPage(${qPage + 1})">Next</button>
      </div>`;
  }
}

function openQuestionModal(idx) {
  const q = idx >= 0 ? cacheQuestions[idx] : null;
  const opts = q && Array.isArray(q.options) ? q.options : [];
  const optVal = (letter, i) => {
    const found = opts.find(o => String(o?.id || '').toLowerCase() === letter) || opts[i];
    return typeof found === 'object' && found !== null ? (found.text || '') : (found || '');
  };
  const corr = String(q?.correct_option_id || 'a').toLowerCase();
  const cat = String(q?.category || 'tech').toLowerCase();

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;">${q ? 'Edit Question' : 'Add Assessment Question'}</h3>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <form onsubmit="event.preventDefault(); saveQuestion(${idx});">
      <label class="f-lbl" for="q-prompt">Question Text *</label>
      <textarea id="q-prompt" class="f-ctrl" rows="3" required>${escHtml(q?.text || q?.question || '')}</textarea>
      <div class="adm-form-2col" style="display:grid;grid-template-columns:1.2fr 1fr 1fr 1fr;gap:10px;">
        <div>
          <label class="f-lbl" for="q-cat">Track / Stream *</label>
          <select id="q-cat" class="f-ctrl">
            <option value="tech"${cat === 'tech' ? ' selected' : ''}>Technical Track</option>
            <option value="non-tech"${cat === 'non-tech' ? ' selected' : ''}>Non-Technical Track</option>
          </select>
        </div>
        <div><label class="f-lbl" for="q-set">Question Set #</label><input id="q-set" class="f-ctrl" type="number" min="1" max="20" value="${escHtml(q?.question_set ?? 1)}"></div>
        <div><label class="f-lbl" for="q-marks">Marks</label><input id="q-marks" class="f-ctrl" type="number" min="1" max="25" value="${escHtml(q?.marks ?? 5)}"></div>
        <div>
          <label class="f-lbl" for="q-corr">Correct Option</label>
          <select id="q-corr" class="f-ctrl">
            <option value="a"${corr === 'a' ? ' selected' : ''}>Option A</option>
            <option value="b"${corr === 'b' ? ' selected' : ''}>Option B</option>
            <option value="c"${corr === 'c' ? ' selected' : ''}>Option C</option>
            <option value="d"${corr === 'd' ? ' selected' : ''}>Option D</option>
          </select>
        </div>
      </div>
      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
        <div><label class="f-lbl" for="q-o0">Option A *</label><input id="q-o0" class="f-ctrl" type="text" value="${escHtml(optVal('a', 0))}" required></div>
        <div><label class="f-lbl" for="q-o1">Option B *</label><input id="q-o1" class="f-ctrl" type="text" value="${escHtml(optVal('b', 1))}" required></div>
        <div><label class="f-lbl" for="q-o2">Option C *</label><input id="q-o2" class="f-ctrl" type="text" value="${escHtml(optVal('c', 2))}" required></div>
        <div><label class="f-lbl" for="q-o3">Option D *</label><input id="q-o3" class="f-ctrl" type="text" value="${escHtml(optVal('d', 3))}" required></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">Save Question</button>
      </div>
    </form>`);
}

async function saveQuestion(idx) {
  const existing = idx >= 0 ? cacheQuestions[idx] : null;
  const payload = {
    text: ($('q-prompt')?.value || '').trim(),
    category: $('q-cat')?.value || 'tech',
    question_set: Number($('q-set')?.value || 1),
    marks: Number($('q-marks')?.value || 5),
    options: [
      { id: 'a', text: $('q-o0')?.value.trim() || '' },
      { id: 'b', text: $('q-o1')?.value.trim() || '' },
      { id: 'c', text: $('q-o2')?.value.trim() || '' },
      { id: 'd', text: $('q-o3')?.value.trim() || '' }
    ],
    correct_option_id: $('q-corr')?.value || 'a'
  };
  try {
    const endpoint = existing ? `/api/admin/questions/${encodeURIComponent(existing.id)}` : '/api/admin/questions';
    await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    showToast(existing ? 'Updated question.' : 'Created new question.');
    closeModal();
    await loadAssessments();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function toggleQuestion(idx) {
  const q = cacheQuestions[idx];
  if (!q) return;
  try {
    const res = await api(`/api/admin/questions/${encodeURIComponent(q.id)}/toggle`, { method: 'POST' });
    q.active = res?.active ?? !q.active;
    showToast('Updated question active state.');
    renderQuestionsTable();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function deleteQuestion(idx) {
  const q = cacheQuestions[idx];
  if (!q || !confirm('Delete this assessment question?')) return;
  try {
    await api(`/api/admin/questions/${encodeURIComponent(q.id)}`, { method: 'DELETE' });
    showToast('Deleted question.');
    await loadAssessments();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ----------------------------------------------------------------------------
// VIEW 4: Submissions & Grading + Daily 30h Attendance Ledger
// ----------------------------------------------------------------------------
async function loadSubmissionsView() {
  const sub = curSubTab.submissions || 'submissions';
  const tabsHtml = renderSubTabs('submissions', [
    { key: 'submissions', label: 'Submissions & Grading' },
    { key: 'attendance', label: 'Daily 3h Attendance Ledger' }
  ]);

  if (sub === 'attendance') {
    const [attRows, stuRows] = await Promise.all([
      api('/api/admin/attendance'),
      cacheStudents.length ? Promise.resolve(cacheStudents) : api('/api/admin/students').catch(() => [])
    ]);
    cacheAttendance = Array.isArray(attRows) ? attRows : [];
    if (Array.isArray(stuRows)) cacheStudents = stuRows;

    const enrolledOptions = cacheStudents
      .filter(s => s.studentId)
      .map(s => `<option value="${escHtml(s.studentId)}">${escHtml(s.studentId)} — ${escHtml(s.name)} (${escHtml(s.mode || 'Online')})</option>`)
      .join('');

    const today = new Date().toISOString().slice(0, 10);
    const prefillId = window.__prefillStudentId || '';
    window.__prefillStudentId = '';

    $('admin-view').innerHTML = `
      ${tabsHtml}
      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Log or Update Daily Session Attendance (30-Hour / 75% Gate)</h3>
          <span class="pill blue">3.0h Standard Session</span>
        </div>
        <form onsubmit="event.preventDefault(); submitAttendanceForm();">
          <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;">
            <div>
              <label class="f-lbl" for="att-sid">Student ID *</label>
              <input id="att-sid" class="f-ctrl" list="att-student-list" value="${escHtml(prefillId)}" placeholder="PGI-S26-1001" required>
              <datalist id="att-student-list">${enrolledOptions}</datalist>
            </div>
            <div>
              <label class="f-lbl" for="att-day">Cohort Day (1–30)</label>
              <input id="att-day" class="f-ctrl" type="number" min="1" max="30" value="1" required>
            </div>
            <div>
              <label class="f-lbl" for="att-date">Session Date</label>
              <input id="att-date" class="f-ctrl" type="date" value="${today}" required>
            </div>
            <div>
              <label class="f-lbl" for="att-status">Status &amp; Mode</label>
              <div style="display:flex;gap:6px;">
                <select id="att-status" class="f-ctrl" onchange="syncAttHoursDefault(this.value)">
                  <option value="present">Present (3h)</option>
                  <option value="late">Late (2h)</option>
                  <option value="absent">Absent (0h)</option>
                  <option value="excused">Excused</option>
                  <option value="holiday">Holiday</option>
                </select>
                <select id="att-mode" class="f-ctrl">
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                </select>
              </div>
            </div>
          </div>
          <div class="adm-form-2col" style="display:grid;grid-template-columns:140px 1fr 1fr;gap:12px;align-items:end;">
            <div>
              <label class="f-lbl" for="att-hrs">Hours Logged</label>
              <input id="att-hrs" class="f-ctrl" type="number" min="0" max="12" step="0.5" value="3.0">
            </div>
            <div>
              <label class="f-lbl" for="att-title">Session Topic / Title</label>
              <input id="att-title" class="f-ctrl" type="text" placeholder="Day 1 Cohort Session">
            </div>
            <div>
              <label class="f-lbl" for="att-remarks">Remarks (Optional)</label>
              <input id="att-remarks" class="f-ctrl" type="text" placeholder="Lab verification / notes">
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-green">Save Attendance Record</button>
          </div>
        </form>
      </section>

      <div class="filter-bar">
        <input id="f-att-q" class="f-ctrl" type="search" value="${escHtml(prefillId)}" placeholder="Filter by Student ID, session title, remarks..." oninput="renderAttendanceTable()">
        <select id="f-att-status" class="f-ctrl" onchange="renderAttendanceTable()">
          <option value="">All Statuses</option>
          <option value="present">Present</option>
          <option value="late">Late</option>
          <option value="absent">Absent</option>
          <option value="excused">Excused</option>
        </select>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Student ID</th>
              <th>Day &amp; Date</th>
              <th>Session Title</th>
              <th>Mode</th>
              <th>Hours</th>
              <th>Status</th>
              <th>Remarks</th>
              <th>Edit</th>
            </tr>
          </thead>
          <tbody id="att-tbody"></tbody>
        </table>
      </div>`;

    renderAttendanceTable();
    return;
  }

  const [subs, mentors, students] = await Promise.all([
    api('/api/admin/submissions'),
    api('/api/admin/mentors').catch(() => []),
    cacheStudents.length ? Promise.resolve(cacheStudents) : api('/api/admin/students').catch(() => [])
  ]);
  cacheSubmissions = Array.isArray(subs) ? subs : [];
  cacheMentors = Array.isArray(mentors) ? mentors : [];
  if (Array.isArray(students)) cacheStudents = students;
  subPage = 1;

  const total = cacheSubmissions.length;
  const submittedCnt = cacheSubmissions.filter(x => x.status === 'submitted').length;
  const reviewedList = cacheSubmissions.filter(x => x.status === 'reviewed');
  const reviewedCnt = reviewedList.length;
  const draftPendingCnt = cacheSubmissions.filter(x => x.status !== 'submitted' && x.status !== 'reviewed').length;
  const gradedWithScore = reviewedList.filter(x => x.score !== null && x.score !== undefined);
  const avgGradePct = gradedWithScore.length
    ? (Math.round((gradedWithScore.reduce((acc, x) => acc + Number(x.score || 0), 0) / gradedWithScore.length) * 10) / 10)
    : null;

  const tracks = [...new Set(cacheSubmissions.map(x => x.track).filter(Boolean))].sort();
  const activeMentors = cacheMentors.filter(m => m.active !== false);

  const subLoadByMentor = {};
  for (const st of cacheStudents) {
    if (st.assignedMentorId) subLoadByMentor[st.assignedMentorId] = (subLoadByMentor[st.assignedMentorId] || 0) + 1;
  }

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">&bull; COHORT 2026 EVALUATION // BATCH ACTIVE</span>
          <span class="adm-sync-note">GRADING &amp; RUBRIC SYNC</span>
        </div>
        <h2>Submissions &amp; Grading</h2>
        <p>Review student code submissions, GitHub repositories, deployed demo links, and assign rubric scores.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="exportSubmissionsCsv()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Export Grades CSV
        </button>
        <button type="button" class="btn btn-green btn-sm" ${submittedCnt === 0 ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''} onclick="batchApproveSubmissions()">
          &#10003; Batch Approve Submitted (${submittedCnt})
        </button>
      </div>
    </div>

    ${tabsHtml}

    <div class="kpi-grid">
      ${kpiCard('TOTAL SUBMISSIONS', String(total), `Cohort deliverables · ${reviewedCnt} graded so far`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>', 'blue')}
      ${kpiCard('PENDING GRADING', String(submittedCnt), 'Submitted for manual evaluation', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>', 'green', "setSubSegment('submitted')", total ? Math.round((submittedCnt / total) * 100) : 6, '')}
      ${kpiCard('AVG GRADED SCORE', avgGradePct !== null ? `${avgGradePct}%` : '—', `${gradedWithScore.length} scored by faculty`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>', 'green')}
      ${kpiCard('DRAFTS / INCOMPLETE', String(draftPendingCnt), 'Saved drafts or awaiting upload', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>', 'blue')}
    </div>

    <div class="adm-seg-bar">
      <div class="adm-seg-pills" role="group" aria-label="Submission status filters">
        <button type="button" class="adm-seg-pill${subSegment === 'all' ? ' active' : ''}" data-sseg="all" onclick="setSubSegment('all')">All Submissions <span class="adm-count-badge">${total}</span></button>
        <button type="button" class="adm-seg-pill${subSegment === 'submitted' ? ' active' : ''}" data-sseg="submitted" onclick="setSubSegment('submitted')">Pending Review <span class="adm-count-badge">${submittedCnt}</span></button>
        <button type="button" class="adm-seg-pill${subSegment === 'reviewed' ? ' active' : ''}" data-sseg="reviewed" onclick="setSubSegment('reviewed')">Graded <span class="adm-count-badge">${reviewedCnt}</span></button>
        <button type="button" class="adm-seg-pill${subSegment === 'pending' ? ' active' : ''}" data-sseg="pending" onclick="setSubSegment('pending')">Drafts / Incomplete <span class="adm-count-badge">${draftPendingCnt}</span></button>
      </div>
      <div class="adm-seg-controls" style="flex:1 1 280px;justify-content:flex-end;">
        <input id="f-sub-q" class="adm-seg-select" style="flex:1 1 170px;background:#fff;" type="search" placeholder="Search intern, title, repo..." oninput="subPage=1; renderSubmissionsTable()">
        <select id="f-sub-track" class="adm-seg-select" aria-label="Filter by track" onchange="subPage=1; renderSubmissionsTable()">
          <option value="">All Tracks</option>
          ${tracks.map(t => `<option value="${escHtml(t)}">${escHtml(t)}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Student / Candidate</th>
            <th>Assignment / Module</th>
            <th>Submitted Assets</th>
            <th>Evaluation Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody id="sub-tbody"></tbody>
      </table>
      <div id="sub-table-foot" class="adm-table-foot"></div>
    </div>

    <div class="adm-grid-7-5">
      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Evaluation Rubric Breakdown</h3>
          <span class="adm-sync-note">COHORT STANDARD</span>
        </div>
        <div style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;font-size:0.92rem;margin-bottom:5px;">
            <strong>Functionality &amp; Repository Discipline</strong><strong style="color:var(--adm-green);">40%</strong>
          </div>
          <div class="adm-prog-track"><div class="adm-prog-fill" style="width:40%;"></div></div>
          <div style="font-size:0.84rem;color:var(--adm-muted);margin-top:4px;">Working feature implementation, clean commits, and verifiable repository structure.</div>
        </div>
        <div style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;font-size:0.92rem;margin-bottom:5px;">
            <strong>Code Architecture &amp; Technical Execution</strong><strong style="color:var(--adm-green);">30%</strong>
          </div>
          <div class="adm-prog-track"><div class="adm-prog-fill" style="width:30%;"></div></div>
          <div style="font-size:0.84rem;color:var(--adm-muted);margin-top:4px;">Modular code design, error handling, and adherence to selected domain standards.</div>
        </div>
        <div style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;font-size:0.92rem;margin-bottom:5px;">
            <strong>Documentation &amp; Live Deployment</strong><strong style="color:var(--adm-green);">30%</strong>
          </div>
          <div class="adm-prog-track"><div class="adm-prog-fill" style="width:30%;"></div></div>
          <div style="font-size:0.84rem;color:var(--adm-muted);margin-top:4px;">Deployed preview URL, README instructions, and 1-page capstone report readiness.</div>
        </div>
        <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:0.88rem;">
          <span style="color:var(--adm-muted);">30-hour curriculum aligned across 10 cohort modules.</span>
          <button type="button" class="btn btn-outline btn-sm" onclick="showTab('curriculum')">View Track Curriculum &rarr;</button>
        </div>
      </section>

      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Active Cohort Mentors</h3>
          <span class="pill green">${activeMentors.length} ACTIVE</span>
        </div>
        <p style="margin:0 0 12px;font-size:0.9rem;color:var(--adm-muted);">Assigned track mentors overseeing milestone submissions and reviews.</p>
        <div style="display:grid;gap:10px;">
          ${activeMentors.length ? activeMentors.slice(0, 4).map(m => {
            const cnt = subLoadByMentor[m.id] || 0;
            return `
              <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <span class="adm-act-ini" style="width:32px;height:32px;font-size:0.84rem;">${escHtml(getInitials(m.name))}</span>
                  <div style="min-width:0;">
                    <strong style="display:block;font-size:0.92rem;">${escHtml(m.name)}</strong>
                    <span style="display:block;font-size:0.84rem;color:var(--adm-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(m.domain || m.title || 'Track Mentor')}</span>
                  </div>
                </div>
                ${pillBadge(`${cnt} assigned`, cnt > 0 ? 'green' : 'gray')}
              </div>`;
          }).join('') : '<p style="color:var(--adm-muted);font-size:0.92rem;">No active mentors configured.</p>'}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:10px;border-top:1px solid #F1F5F9;font-size:0.88rem;">
          <span style="color:var(--adm-muted);">Mentor roster synced with student assignments</span>
          <button type="button" class="btn btn-outline btn-sm" onclick="showTab('mentors')">Manage Mentors</button>
        </div>
      </section>
    </div>`;

  renderSubmissionsTable();
}

let subSegment = 'all';
let subPage = 1;
const SUB_PAGE_SIZE = 8;

function setSubSegment(seg) {
  subSegment = seg;
  subPage = 1;
  document.querySelectorAll('.adm-seg-pill[data-sseg]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-sseg') === seg);
  });
  renderSubmissionsTable();
}

function setSubPage(p) {
  subPage = Math.max(1, Number(p || 1));
  renderSubmissionsTable();
}

async function batchApproveSubmissions() {
  const ready = cacheSubmissions.filter(x => x.status === 'submitted' && x.submission_url);
  if (!ready.length) {
    showToast('No submitted pending assignments ready for batch approval.', true);
    return;
  }
  if (!confirm(`Approve and assign default score 90/100 to ${ready.length} submitted assignment(s)?`)) return;
  try {
    const res = await api('/api/admin/submissions/batch-approve', {
      method: 'POST',
      body: JSON.stringify({ defaultScore: 90 })
    });
    showToast(res.message || `Approved ${res.approvedCount || 0} submissions.`);
    await loadSubmissionsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

function exportSubmissionsCsv() {
  if (!cacheSubmissions.length) {
    showToast('No submission records to export.', true);
    return;
  }
  const cols = ['Student ID', 'Student Name', 'Student Email', 'Assignment Title', 'Track', 'Status', 'Score', 'Max Score', 'Submission URL', 'Feedback', 'Submitted At'];
  const escCsv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.map(escCsv).join(',')].concat(cacheSubmissions.map(x => [
    x.student_id || '',
    x.studentName || '',
    x.studentEmail || '',
    x.title || '',
    x.track || '',
    x.status || 'pending',
    x.score ?? '',
    x.max_score ?? 100,
    x.submission_url || '',
    x.feedback || '',
    x.submitted_at || ''
  ].map(escCsv).join(',')));

  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = 'pgi-submissions-grades.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
  showToast(`Exported ${cacheSubmissions.length} submission record(s).`);
}

function syncAttHoursDefault(st) {
  const el = $('att-hrs');
  if (!el) return;
  if (st === 'present') el.value = '3.0';
  else if (st === 'late') el.value = '2.0';
  else el.value = '0';
}

function renderAttendanceTable() {
  const tbody = $('att-tbody');
  if (!tbody) return;
  const q = ($('f-att-q')?.value || '').trim().toLowerCase();
  const st = ($('f-att-status')?.value || '').toLowerCase();

  const list = cacheAttendance.map((r, idx) => ({ r, idx })).filter(({ r }) => {
    if (st && String(r.status || '').toLowerCase() !== st) return false;
    if (q) {
      const hay = [r.student_id, r.session_title, r.remarks, r.mode].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!list.length) {
    tbody.innerHTML = emptyTableRow(8, 'No attendance records found yet.');
    return;
  }

  tbody.innerHTML = list.map(({ r, idx }) => `
    <tr>
      <td><strong style="font-family:'JetBrains Mono',monospace;">${escHtml(r.student_id)}</strong></td>
      <td>Day ${escHtml(r.day_number)}<br><span style="font-size:0.86rem;color:var(--adm-muted);">${escHtml(r.date || '—')}</span></td>
      <td>${escHtml(r.session_title || 'Cohort Session')}</td>
      <td>${pillBadge(r.mode || 'Online', 'blue')}</td>
      <td><strong>${Number(r.hours_logged || 0).toFixed(1)}h</strong></td>
      <td>${pillBadge(r.status || 'present')}</td>
      <td style="font-size:0.88rem;color:var(--adm-slate);">${escHtml(r.remarks || '—')}</td>
      <td><button type="button" class="btn btn-outline btn-sm" onclick="prefillAttendanceRow(${idx})">Edit</button></td>
    </tr>`).join('');
}

function prefillAttendanceRow(idx) {
  const r = cacheAttendance[idx];
  if (!r) return;
  if ($('att-sid')) $('att-sid').value = r.student_id || '';
  if ($('att-day')) $('att-day').value = r.day_number || 1;
  if ($('att-date') && r.date) $('att-date').value = r.date;
  if ($('att-status')) $('att-status').value = r.status || 'present';
  if ($('att-mode')) $('att-mode').value = r.mode || 'Online';
  if ($('att-hrs')) $('att-hrs').value = r.hours_logged ?? 3.0;
  if ($('att-title')) $('att-title').value = r.session_title || '';
  if ($('att-remarks')) $('att-remarks').value = r.remarks || '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function submitAttendanceForm() {
  const payload = {
    studentId: ($('att-sid')?.value || '').trim().toUpperCase(),
    dayNumber: Number($('att-day')?.value || 1),
    date: $('att-date')?.value || undefined,
    status: $('att-status')?.value || 'present',
    mode: $('att-mode')?.value || 'Online',
    hoursLogged: Number($('att-hrs')?.value || 0),
    sessionTitle: ($('att-title')?.value || '').trim() || undefined,
    remarks: ($('att-remarks')?.value || '').trim() || undefined
  };
  try {
    await api('/api/admin/attendance', { method: 'POST', body: JSON.stringify(payload) });
    showToast(`Saved Day ${payload.dayNumber} attendance for ${payload.studentId}.`);
    await loadSubmissionsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

function parseSubmissionMeta(rawNotes) {
  if (!rawNotes) return { meta: null, text: '' };
  const str = String(rawNotes).trim();
  if (str.startsWith('{')) {
    try {
      const m = JSON.parse(str);
      if (m && m.__pgiMeta) return { meta: m, text: m.notes || '' };
    } catch {}
  }
  return { meta: null, text: str };
}

function shortLinkLabel(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '') + (u.pathname !== '/' ? u.pathname : '');
  } catch {
    return url;
  }
}

function renderSubmissionsTable() {
  const tbody = $('sub-tbody');
  const foot = $('sub-table-foot');
  if (!tbody) return;

  const q = ($('f-sub-q')?.value || '').trim().toLowerCase();
  const track = $('f-sub-track')?.value || '';

  const rows = cacheSubmissions.map((item, idx) => ({ item, idx })).filter(({ item }) => {
    if (subSegment === 'submitted' && item.status !== 'submitted') return false;
    if (subSegment === 'reviewed' && item.status !== 'reviewed') return false;
    if (subSegment === 'pending' && ['submitted', 'reviewed'].includes(item.status)) return false;
    if (track && item.track !== track) return false;
    if (q) {
      const hay = [item.studentName, item.studentEmail, item.student_id, item.title, item.track, item.submission_url, item.submission_notes]
        .filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / SUB_PAGE_SIZE));
  if (subPage > totalPages) subPage = totalPages;

  if (!total) {
    tbody.innerHTML = emptyTableRow(5, 'No matching assignment submissions found.');
    if (foot) foot.innerHTML = '<span>Showing 0 submissions</span><span></span>';
    return;
  }

  const startIdx = (subPage - 1) * SUB_PAGE_SIZE;
  const pageRows = rows.slice(startIdx, startIdx + SUB_PAGE_SIZE);

  tbody.innerHTML = pageRows.map(({ item, idx }) => {
    const repoHref = safeHref(item.submission_url);
    const { meta, text: noteText } = parseSubmissionMeta(item.submission_notes);
    const demoHref = meta?.demoUrl ? safeHref(meta.demoUrl) : '#';
    const isReviewed = item.status === 'reviewed';
    const isSubmitted = item.status === 'submitted';

    const avatarStyle = isReviewed || isSubmitted
      ? 'background:var(--adm-green);color:#fff;border-radius:8px;'
      : (meta?.isDraft ? 'background:#FEF3C7;color:#92400E;border-radius:8px;' : 'background:#EEF2FA;color:#334155;border-radius:8px;');

    let evalCard = '<span class="adm-integrity-box flag-amber">AWAITING UPLOAD</span>';
    if (isReviewed) {
      evalCard = `<span class="adm-integrity-box flag-green">&#10003; GRADED: ${escHtml(item.score ?? 0)} / ${escHtml(item.max_score || 100)}</span>`;
    } else if (isSubmitted) {
      evalCard = `<span class="adm-integrity-box flag-amber">&bull; READY FOR REVIEW</span>`;
    } else if (meta?.isDraft) {
      evalCard = `<span class="adm-integrity-box flag-amber">&#9719; DRAFT SAVED</span>`;
    }

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;min-width:190px;">
            <span class="adm-act-ini" style="width:34px;height:34px;font-size:0.84rem;${avatarStyle}">${escHtml(getInitials(item.studentName || 'ST'))}</span>
            <div style="min-width:0;">
              <strong style="display:block;color:var(--adm-navy);">${escHtml(item.studentName || 'Student')}</strong>
              <span style="font-family:'JetBrains Mono',monospace;font-size:0.82rem;color:var(--adm-muted);">${escHtml(item.student_id || '')}${item.student_id && item.studentEmail ? ' · ' : ''}${escHtml(item.studentEmail || '')}</span>
            </div>
          </div>
        </td>
        <td>
          <div style="font-weight:700;color:var(--adm-navy);">${escHtml(item.title || 'Module Assignment')}</div>
          <div style="font-size:0.86rem;color:var(--adm-muted);margin-top:2px;">${escHtml(item.track || 'Track')} &bull; ${item.submitted_at ? 'Submitted ' + fmtDate(item.submitted_at, true) : 'Due ' + fmtDate(item.due_date)}</div>
        </td>
        <td>
          <div style="display:flex;flex-direction:column;gap:5px;align-items:flex-start;">
            ${repoHref !== '#'
              ? `<a href="${repoHref}" target="_blank" rel="noopener noreferrer" class="adm-asset-chip">&lt;/&gt; ${escHtml(shortLinkLabel(item.submission_url))}</a>`
              : '<span style="font-size:0.86rem;color:var(--adm-muted);">No repository link</span>'}
            ${demoHref !== '#'
              ? `<a href="${demoHref}" target="_blank" rel="noopener noreferrer" class="adm-asset-chip">&#127760; ${escHtml(shortLinkLabel(meta.demoUrl))}</a>`
              : ''}
            ${meta?.branch || meta?.commitRef || noteText
              ? `<div style="font-size:0.84rem;color:var(--adm-slate);">${meta?.branch ? `Branch: <code>${escHtml(meta.branch)}</code> ` : ''}${meta?.commitRef ? `Commit: <code>${escHtml(meta.commitRef)}</code> ` : ''}${escHtml(noteText)}</div>`
              : ''}
          </div>
        </td>
        <td>
          <div>${evalCard}</div>
          ${item.feedback ? `<div style="font-size:0.84rem;color:var(--adm-blue);margin-top:4px;max-width:220px;">${escHtml(item.feedback)}</div>` : ''}
        </td>
        <td>
          <button type="button" class="btn ${isSubmitted ? 'btn-green' : 'btn-outline'} btn-sm" onclick="openSubmissionModal(${idx})">
            ${isReviewed ? 'Edit Grade' : 'Review'}
          </button>
        </td>
      </tr>`;
  }).join('');

  if (foot) {
    const fromN = startIdx + 1;
    const toN = startIdx + pageRows.length;
    const pageButtons = Array.from({ length: totalPages }, (_, i) => i + 1)
      .slice(Math.max(0, subPage - 3), Math.min(totalPages, subPage + 2))
      .map(p => `<button type="button" class="adm-page-btn${p === subPage ? ' active' : ''}" onclick="setSubPage(${p})">${p}</button>`)
      .join('');
    foot.innerHTML = `
      <span>Showing <strong>${fromN}&ndash;${toN}</strong> of <strong>${total}</strong> submission${total === 1 ? '' : 's'}</span>
      <div class="adm-pager">
        <button type="button" class="adm-page-btn" ${subPage <= 1 ? 'disabled' : ''} onclick="setSubPage(${subPage - 1})">Previous</button>
        ${pageButtons}
        <button type="button" class="adm-page-btn" ${subPage >= totalPages ? 'disabled' : ''} onclick="setSubPage(${subPage + 1})">Next</button>
      </div>`;
  }
}

function openSubmissionModal(idx) {
  const item = cacheSubmissions[idx];
  if (!item) return;
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;">Review Submission</h3>
        <div style="font-size:0.9rem;color:var(--adm-muted);">${escHtml(item.studentName)} · ${escHtml(item.title)}</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <form onsubmit="event.preventDefault(); submitSubmissionReview(${idx});">
      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
        <div>
          <label class="f-lbl" for="rev-status">Review Status</label>
          <select id="rev-status" class="f-ctrl">
            <option value="reviewed"${item.status === 'reviewed' ? ' selected' : ''}>Reviewed (Graded)</option>
            <option value="submitted"${item.status === 'submitted' ? ' selected' : ''}>Submitted (Keep Pending)</option>
            <option value="pending"${item.status === 'pending' ? ' selected' : ''}>Pending Re-upload</option>
          </select>
        </div>
        <div>
          <label class="f-lbl" for="rev-score">Score (0–${escHtml(item.max_score || 100)})</label>
          <input id="rev-score" class="f-ctrl" type="number" min="0" max="100" value="${item.score ?? 90}">
        </div>
      </div>
      <label class="f-lbl" for="rev-feedback">Mentor Feedback</label>
      <textarea id="rev-feedback" class="f-ctrl" rows="3" placeholder="Constructive review notes for intern...">${escHtml(item.feedback || '')}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">Save Review &amp; Score</button>
      </div>
    </form>`);
}

async function submitSubmissionReview(idx) {
  const item = cacheSubmissions[idx];
  if (!item) return;
  try {
    await api(`/api/admin/submissions/${encodeURIComponent(item.id)}/review`, {
      method: 'POST',
      body: JSON.stringify({
        status: $('rev-status')?.value || 'reviewed',
        score: $('rev-score')?.value,
        feedback: $('rev-feedback')?.value || ''
      })
    });
    showToast(`Saved grade for ${item.studentName}.`);
    closeModal();
    if (curTab === 'overview') await loadOverview();
    else await loadSubmissionsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ----------------------------------------------------------------------------
// VIEW 5: Certificates & Issuance (Stitch Credential Console + 30h Gate)
// ----------------------------------------------------------------------------
let certSegment = 'all';
let certPage = 1;
const CERT_PAGE_SIZE = 8;
let cacheCertRows = [];

function buildCertRegistryRows(certs, students) {
  const certBySid = new Map();
  for (const c of (certs || [])) {
    if (c.student_id) certBySid.set(String(c.student_id).toUpperCase(), c);
  }
  const seenSids = new Set();
  const rows = [];

  for (const c of (certs || [])) {
    const sid = String(c.student_id || '').toUpperCase();
    seenSids.add(sid);
    rows.push({
      kind: 'issued',
      studentId: c.student_id || sid,
      name: c.student_name || 'Student',
      domain: c.domain || 'Winter Internship Program',
      college: c.college || '—',
      mode: c.mode || 'Online (30 Hours)',
      hours: Number(c.completed_hours ?? 30),
      attPct: Number(c.attendance_percentage ?? 100),
      score: null,
      certId: c.certificate_id,
      issuedAt: c.issued_at,
      verifyUrl: c.verification_url || ''
    });
  }

  for (const s of (students || [])) {
    const sid = String(s.studentId || '').toUpperCase();
    if (!sid || seenSids.has(sid)) continue;
    seenSids.add(sid);
    const att = s.attendance || { completedHours: 0, percentage: 0, meetsCriteria: false };
    rows.push({
      kind: att.meetsCriteria ? 'ready' : 'pending',
      studentId: s.studentId,
      name: s.name || 'Candidate',
      domain: s.domainName || 'Winter Internship Program',
      college: s.college || '—',
      mode: String(s.mode || '').toLowerCase() === 'offline' ? 'Offline (30 Hours)' : 'Online (30 Hours)',
      hours: Number(att.completedHours || 0),
      attPct: Number(att.percentage || 0),
      score: s.score ?? null,
      certId: null,
      issuedAt: null,
      verifyUrl: ''
    });
  }

  const order = { ready: 0, issued: 1, pending: 2 };
  rows.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9));
  return rows;
}

async function loadCertificates() {
  const [certs, students] = await Promise.all([
    api('/api/admin/certificates'),
    cacheStudents.length ? Promise.resolve(cacheStudents) : api('/api/admin/students').catch(() => [])
  ]);
  cacheCertificates = Array.isArray(certs) ? certs : [];
  if (Array.isArray(students)) cacheStudents = students;

  cacheCertRows = buildCertRegistryRows(cacheCertificates, cacheStudents);
  certPage = 1;

  const issuedCnt = cacheCertRows.filter(r => r.kind === 'issued').length;
  const readyCnt = cacheCertRows.filter(r => r.kind === 'ready').length;
  const pendingCnt = cacheCertRows.filter(r => r.kind === 'pending').length;
  const eligibleTotal = issuedCnt + readyCnt;
  const tracks = [...new Set(cacheCertRows.map(r => r.domain).filter(Boolean))].sort();
  const preSid = window.__prefillCertSid || '';
  window.__prefillCertSid = '';

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">CERTIFICATION ENGINE // 30H &amp; 75% GATE</span>
          <span class="adm-sync-note">&bull; Winter Cohort 2026 Registry</span>
        </div>
        <h2>Certificates &amp; Issuance</h2>
        <p>Enforce 30-hour &amp; &ge;75% attendance gates, issue signed PDF credentials, and dispatch directly to student portals.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="openSingleCertModal('')">
          + Generate Single Certificate
        </button>
        <button type="button" class="btn btn-green btn-sm" ${readyCnt === 0 ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''} onclick="batchDispatchCertificates()">
          Batch Dispatch Eligible (${readyCnt})
        </button>
      </div>
    </div>

    <div class="kpi-grid">
      ${kpiCard('TOTAL ELIGIBLE', String(eligibleTotal), `${cacheCertRows.length ? Math.round((eligibleTotal / cacheCertRows.length) * 100) : 0}% meet 30h / >=75% gate`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>', 'blue')}
      ${kpiCard('ISSUED & DISPATCHED', String(issuedCnt), 'Live on student portals with QR seal', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2L11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>', 'green')}
      ${kpiCard('AWAITING APPROVAL', String(readyCnt), `${pendingCnt} student(s) still logging 30h`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><polyline points="9 12 11 14 15 10"/></svg>', 'blue')}
      ${kpiCard('GATE COMPLIANCE', '100%', 'Strict 30.0h & >=75% enforcement', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>', 'green')}
    </div>

    <div class="adm-seg-bar">
      <div class="adm-seg-pills" role="group" aria-label="Certificate filters">
        <button type="button" class="adm-seg-pill${certSegment === 'all' ? ' active' : ''}" data-cseg="all" onclick="setCertSegment('all')">All (${cacheCertRows.length})</button>
        <button type="button" class="adm-seg-pill${certSegment === 'ready' ? ' active' : ''}" data-cseg="ready" onclick="setCertSegment('ready')">Ready to Dispatch (${readyCnt})</button>
        <button type="button" class="adm-seg-pill${certSegment === 'issued' ? ' active' : ''}" data-cseg="issued" onclick="setCertSegment('issued')">Dispatched (${issuedCnt})</button>
        <button type="button" class="adm-seg-pill${certSegment === 'pending' ? ' active' : ''}" data-cseg="pending" onclick="setCertSegment('pending')">Hours Pending (${pendingCnt})</button>
      </div>
      <div class="adm-seg-controls" style="flex:1 1 320px;justify-content:flex-end;">
        <input id="f-cert-q" class="adm-seg-select" style="flex:1 1 170px;background:#fff;" type="search" placeholder="Search student name, UID, cert #..." oninput="certPage=1; renderCertificatesTable()">
        <select id="f-cert-track" class="adm-seg-select" aria-label="Filter by track" onchange="certPage=1; renderCertificatesTable()">
          <option value="">All Cohort Tracks</option>
          ${tracks.map(t => `<option value="${escHtml(t)}">${escHtml(t)}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-outline btn-sm" onclick="exportCertificatesCsv()">Export Issuance Registry</button>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Student</th>
            <th>Completion &amp; Gate</th>
            <th>Certificate Number</th>
            <th>Verification</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="cert-tbody"></tbody>
      </table>
      <div id="cert-table-foot" class="adm-table-foot"></div>
    </div>

    <div class="adm-grid-2" style="margin-top:18px;">
      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Certificate Template &amp; Signatory Config</h3>
          <span class="pill gray">PDFKIT LANDSCAPE</span>
        </div>
        <div style="display:flex;gap:16px;align-items:stretch;flex-wrap:wrap;">
          <div style="width:136px;min-height:170px;border:2px solid #D8E2EC;border-radius:10px;background:linear-gradient(180deg,#F5FAFF 0%,#FFFFFF 100%);padding:12px 10px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;flex-shrink:0;">
            <div style="font-size:0.56rem;font-weight:800;letter-spacing:0.08em;color:var(--adm-green);">PGI ACADEMY</div>
            <div>
              <div style="font-size:0.62rem;font-weight:800;color:var(--adm-navy);">CERTIFICATE</div>
              <div style="font-size:0.52rem;color:var(--adm-muted);">OF INTERNSHIP</div>
              <div style="margin:8px 0 4px;border-top:1px solid #E2E8F0;padding-top:6px;font-size:0.58rem;font-weight:700;">[Candidate Name]</div>
            </div>
            <div style="font-size:0.5rem;color:var(--adm-green);font-weight:700;">&#9733; VERIFIED SEAL &#9733;</div>
          </div>
          <div style="flex:1 1 220px;min-width:0;">
            <span style="font-size:0.76rem;font-weight:800;letter-spacing:0.06em;color:var(--adm-green);">ACTIVE PDF LAYOUT</span>
            <h4 style="margin:2px 0 6px;font-family:'Space Grotesk',sans-serif;font-size:1rem;">Winter 2026 Verified Landscape Certificate</h4>
            <p style="margin:0 0 10px;font-size:0.88rem;color:var(--adm-slate);line-height:1.45;">Structured PDFKit credential with attendance hours summary, official PGI verification seal, and public verification URL.</p>
            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:9px;padding:9px 11px;font-size:0.86rem;">
              <div style="font-size:0.76rem;font-weight:800;color:var(--adm-muted);margin-bottom:3px;">AUTHORIZED SIGNATORIES ON PDF</div>
              <div><strong>Founder</strong> &bull; Plant Green Inertia</div>
              <div style="color:var(--adm-slate);"><strong>Director of Operations</strong> &bull; Executive Governing Board</div>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
          <button type="button" class="btn btn-outline btn-sm" onclick="openSingleCertModal('')">Verify Candidate 30h Gate</button>
          <button type="button" class="btn btn-green btn-sm" onclick="openSingleCertModal('')">Issue Credential PDF</button>
        </div>
      </section>

      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Direct Student Portal Delivery Status</h3>
          <span style="font-size:0.82rem;font-weight:800;color:var(--adm-green);">&bull; PORTAL SYNC</span>
        </div>
        <p style="margin:0 0 12px;font-size:0.9rem;color:var(--adm-slate);">Once issued, certificates unlock immediately on the student's dashboard under <strong>Certificates</strong> with instant PDF download and verification URLs.</p>
        <div style="font-size:0.76rem;font-weight:800;letter-spacing:0.06em;color:var(--adm-muted);margin-bottom:8px;">RECENTLY DISPATCHED CREDENTIALS</div>
        <div style="display:grid;gap:8px;">
          ${cacheCertificates.length ? cacheCertificates.slice(0, 3).map(c => `
            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:9px;padding:9px 11px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.88rem;">
              <span>&#9729; <strong>${escHtml(c.student_name)}</strong> (${escHtml(c.certificate_id)})</span>
              <span style="color:var(--adm-green);font-weight:700;">Issued ${fmtDate(c.issued_at)}</span>
            </div>`).join('') : `
            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:9px;padding:12px;font-size:0.88rem;color:var(--adm-muted);">
              No credentials dispatched yet &mdash; log 30.0h attendance (&ge;75%) to unlock eligible students.
            </div>`}
        </div>
        <div style="margin-top:14px;text-align:right;">
          <button type="button" class="btn btn-outline btn-sm" onclick="showTab('settings', 'audit')">View complete issuance audit log &rarr;</button>
        </div>
      </section>
    </div>`;

  renderCertificatesTable();
  if (preSid) openSingleCertModal(preSid);
}

function setCertSegment(seg) {
  certSegment = seg;
  certPage = 1;
  document.querySelectorAll('.adm-seg-pill[data-cseg]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-cseg') === seg);
  });
  renderCertificatesTable();
}

function setCertPage(p) {
  certPage = Math.max(1, Number(p || 1));
  renderCertificatesTable();
}

function getFilteredCertRows() {
  const q = ($('f-cert-q')?.value || '').trim().toLowerCase();
  const track = $('f-cert-track')?.value || '';
  return cacheCertRows.map((r, idx) => ({ r, idx })).filter(({ r }) => {
    if (certSegment !== 'all' && r.kind !== certSegment) return false;
    if (track && r.domain !== track) return false;
    if (q) {
      const hay = [r.name, r.studentId, r.certId, r.domain, r.college].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderCertificatesTable() {
  const tbody = $('cert-tbody');
  const foot = $('cert-table-foot');
  if (!tbody) return;

  const rows = getFilteredCertRows();
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / CERT_PAGE_SIZE));
  if (certPage > totalPages) certPage = totalPages;

  if (!total) {
    tbody.innerHTML = emptyTableRow(6, 'No matching student credential records found.');
    if (foot) foot.innerHTML = '<span>Showing 0 credentials</span><span></span>';
    return;
  }

  const startIdx = (certPage - 1) * CERT_PAGE_SIZE;
  const pageRows = rows.slice(startIdx, startIdx + CERT_PAGE_SIZE);

  tbody.innerHTML = pageRows.map(({ r, idx }) => {
    const iniTone = r.kind === 'ready' || r.kind === 'issued'
      ? 'background:#DCFCE7;color:#166534;border-radius:8px;'
      : 'background:#EEF2FA;color:#334155;border-radius:8px;';

    let statusPill = '<span class="adm-dot-pill gray"><i></i>Hours Pending</span>';
    if (r.kind === 'ready') statusPill = '<span class="adm-dot-pill green"><i></i>Ready to Dispatch</span>';
    else if (r.kind === 'issued') statusPill = `<span class="adm-dot-pill gray"><i></i>Dispatched ${fmtDate(r.issuedAt)}</span>`;

    let actionBtns = `<button type="button" class="btn btn-outline btn-sm" onclick="openSingleCertModal('${escHtml(r.studentId)}')">Verify Gate</button>
                      <button type="button" class="btn btn-green btn-sm" onclick="window.__prefillStudentId='${escHtml(r.studentId)}'; showTab('submissions','attendance')">Log Att.</button>`;
    if (r.kind === 'ready') {
      actionBtns = `<button type="button" class="btn btn-green btn-sm" onclick="quickIssueCert(${idx})">Dispatch to Portal</button>
                    <button type="button" class="btn btn-outline btn-sm" onclick="openSingleCertModal('${escHtml(r.studentId)}')">Gate</button>`;
    } else if (r.kind === 'issued') {
      actionBtns = `<button type="button" class="btn btn-outline btn-sm" onclick="downloadCertPdfById('${escHtml(r.certId)}')">Download PDF</button>`;
    }

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;min-width:210px;">
            <span class="adm-act-ini" style="width:34px;height:34px;font-size:0.84rem;${iniTone}">${escHtml(getInitials(r.name))}</span>
            <div style="min-width:0;">
              <strong style="display:block;color:var(--adm-navy);">${escHtml(r.name)}</strong>
              <span style="font-size:0.84rem;color:var(--adm-muted);">UID: <code>${escHtml(r.studentId)}</code> &bull; ${escHtml(r.domain)}</span>
            </div>
          </div>
        </td>
        <td>
          <div style="font-weight:700;font-size:0.9rem;">${Number(r.hours || 0).toFixed(1)} / 30.0h (${Number(r.attPct || 0)}%)</div>
          <div style="font-size:0.84rem;color:var(--adm-muted);">${r.college && r.college !== '—' ? escHtml(r.college) : escHtml(r.mode)}</div>
        </td>
        <td>
          ${r.certId
            ? `<div style="display:inline-flex;align-items:center;gap:6px;">
                 <span class="adm-uid-chip">${escHtml(r.certId)}</span>
                 <button type="button" class="btn btn-outline btn-sm" style="padding:3px 7px;font-size:0.82rem;" onclick="copyCertId('${escHtml(r.certId)}')" title="Copy Certificate ID">Copy</button>
               </div>`
            : `<span style="font-size:0.86rem;color:var(--adm-muted);">Pending 30h issuance</span>`}
        </td>
        <td>
          ${r.kind === 'issued'
            ? `<span class="adm-dot-pill green"><i></i>Signed PDF</span>`
            : `<span class="adm-dot-pill gray"><i></i>30h / 75% Gate</span>`}
        </td>
        <td>${statusPill}</td>
        <td><div style="display:flex;gap:6px;flex-wrap:wrap;">${actionBtns}</div></td>
      </tr>`;
  }).join('');

  if (foot) {
    const fromN = startIdx + 1;
    const toN = startIdx + pageRows.length;
    const pageButtons = Array.from({ length: totalPages }, (_, i) => i + 1)
      .slice(Math.max(0, certPage - 3), Math.min(totalPages, certPage + 2))
      .map(p => `<button type="button" class="adm-page-btn${p === certPage ? ' active' : ''}" onclick="setCertPage(${p})">${p}</button>`)
      .join('');
    foot.innerHTML = `
      <span>Showing <strong>${fromN}&ndash;${toN}</strong> of <strong>${total}</strong> credential record${total === 1 ? '' : 's'}</span>
      <div class="adm-pager">
        <button type="button" class="adm-page-btn" ${certPage <= 1 ? 'disabled' : ''} onclick="setCertPage(${certPage - 1})">Previous</button>
        ${pageButtons}
        <button type="button" class="adm-page-btn" ${certPage >= totalPages ? 'disabled' : ''} onclick="setCertPage(${certPage + 1})">Next</button>
      </div>`;
  }
}

function openSingleCertModal(prefillSid = '') {
  const enrolledList = cacheStudents.filter(s => s.studentId);
  const stuSelectOpts = ['<option value="">-- Select Intern (optional) --</option>'].concat(
    enrolledList.map((s, i) => `<option value="${i}"${prefillSid && s.studentId === prefillSid ? ' selected' : ''}>${escHtml(s.studentId)} — ${escHtml(s.name)} (${escHtml(s.domainName || '')})</option>`)
  ).join('');

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <span class="adm-hero-pill">30H &amp; 75% GATE VERIFIER</span>
        <h3 style="margin:4px 0 0;font-family:'Space Grotesk',sans-serif;">Generate &amp; Issue Certificate PDF</h3>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>

    <label class="f-lbl" for="cert-pick-stu">Auto-fill from Cohort Roster</label>
    <select id="cert-pick-stu" class="f-ctrl" onchange="fillCertificateStudent(this.value)">
      ${stuSelectOpts}
    </select>

    <form onsubmit="event.preventDefault(); issueCertificateSubmit();">
      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
        <div><label class="f-lbl" for="cert-sid">Student ID *</label><input id="cert-sid" class="f-ctrl" type="text" placeholder="PGI-S26-1001" required></div>
        <div><label class="f-lbl" for="cert-name">Student Full Name *</label><input id="cert-name" class="f-ctrl" type="text" placeholder="Candidate Full Name" required></div>
        <div><label class="f-lbl" for="cert-domain">Domain / Track</label><input id="cert-domain" class="f-ctrl" type="text" placeholder="Web Development"></div>
        <div><label class="f-lbl" for="cert-college">College / Institution</label><input id="cert-college" class="f-ctrl" type="text" placeholder="Institution Name"></div>
      </div>
      <label class="f-lbl" for="cert-mode">Training Mode</label>
      <select id="cert-mode" class="f-ctrl" onchange="if(($('cert-sid')?.value || '').trim()) checkCertEligibility();">
        <option value="Online (30 Hours)">Online (30 Hours)</option>
        <option value="Offline (30 Hours)">Offline (30 Hours)</option>
        <option value="Completed Offline (30 Hours)">Completed Offline (30 Hours)</option>
      </select>
      <div id="cert-gate-result" style="margin-bottom:12px;"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" onclick="checkCertEligibility()">Check 30h / 75% Gate</button>
        <button type="submit" class="btn btn-green">Issue &amp; Dispatch Certificate</button>
      </div>
    </form>`);

  if (prefillSid) {
    const idx = enrolledList.findIndex(s => s.studentId === prefillSid);
    if (idx >= 0) fillCertificateStudent(String(idx));
  }
}

async function quickIssueCert(rowIdx) {
  const r = cacheCertRows[rowIdx];
  if (!r) return;
  try {
    const res = await api('/api/admin/certificates/issue', {
      method: 'POST',
      body: JSON.stringify({
        studentId: r.studentId,
        studentName: r.name,
        domain: r.domain,
        college: r.college,
        mode: r.mode
      })
    });
    showToast(`Issued & dispatched ${res.certificate?.certificate_id || ''} to ${r.name}.`);
    await loadCertificates();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function batchDispatchCertificates() {
  const ready = cacheCertRows.filter(r => r.kind === 'ready');
  if (!ready.length) {
    showToast('No pending students have completed the 30h & 75% gate yet.', true);
    return;
  }
  if (!confirm(`Issue and dispatch signed PDF certificates to ${ready.length} eligible student(s)?`)) return;
  let issued = 0;
  for (const r of ready) {
    try {
      await api('/api/admin/certificates/issue', {
        method: 'POST',
        body: JSON.stringify({
          studentId: r.studentId,
          studentName: r.name,
          domain: r.domain,
          college: r.college,
          mode: r.mode
        })
      });
      issued++;
    } catch (err) {
      showToast(`${r.studentId}: ${err.message}`, true);
    }
  }
  showToast(`Dispatched ${issued} certificate(s) to student portals.`);
  await loadCertificates();
}

function copyCertId(certId) {
  if (!certId) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(certId).then(() => showToast(`Copied ${certId}`)).catch(() => showToast(certId));
  } else {
    showToast(`Certificate ID: ${certId}`);
  }
}

function exportCertificatesCsv() {
  const rows = getFilteredCertRows().map(({ r }) => r);
  if (!rows.length) {
    showToast('No certificate registry rows to export.', true);
    return;
  }
  const cols = ['Student ID', 'Name', 'Domain Track', 'College', 'Mode', 'Completed Hours', 'Attendance (%)', 'Gate Status', 'Certificate ID', 'Issued At'];
  const escCsv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.map(escCsv).join(',')].concat(rows.map(r => [
    r.studentId,
    r.name,
    r.domain,
    r.college,
    r.mode,
    r.hours,
    r.attPct,
    r.kind,
    r.certId || '',
    r.issuedAt || ''
  ].map(escCsv).join(',')));

  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = 'pgi-certificates-registry.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
  showToast(`Exported ${rows.length} credential record(s).`);
}

function fillCertificateStudent(indexStr) {
  if (indexStr === '') return;
  const enrolledList = cacheStudents.filter(s => s.studentId);
  const s = enrolledList[Number(indexStr)];
  if (!s) return;
  if ($('cert-sid')) $('cert-sid').value = s.studentId || '';
  if ($('cert-name')) $('cert-name').value = s.name || '';
  if ($('cert-domain')) $('cert-domain').value = s.domainName || '';
  if ($('cert-college')) $('cert-college').value = s.college || '';
  if ($('cert-mode')) $('cert-mode').value = String(s.mode || '').toLowerCase() === 'offline' ? 'Offline (30 Hours)' : 'Online (30 Hours)';
  checkCertEligibility();
}

async function checkCertEligibility() {
  const sid = ($('cert-sid')?.value || '').trim().toUpperCase();
  const mode = ($('cert-mode')?.value || 'Online (30 Hours)').trim();
  const box = $('cert-gate-result');
  if (!sid) {
    showToast('Enter a Student ID first.', true);
    return;
  }
  if (box) box.innerHTML = '<div style="font-size:0.9rem;color:var(--adm-muted);">Checking attendance logs...</div>';
  try {
    const r = await api(`/api/admin/certificates/eligibility/${encodeURIComponent(sid)}?mode=${encodeURIComponent(mode)}`);
    const ok = Boolean(r.eligible);
    const offlineVerified = Boolean(r.completedOffline);
    if (box) {
      box.innerHTML = `
        <div style="border:1px solid ${ok ? '#A7F3D0' : '#FECACA'};background:${ok ? '#ECFDF5' : '#FEF2F2'};border-radius:10px;padding:10px 12px;font-size:0.92rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:8px;flex-wrap:wrap;">
            <strong style="color:${ok ? 'var(--adm-green)' : '#991B1B'};">${offlineVerified ? 'Eligible via Completed Offline Mode' : (ok ? 'Eligible for Official Certificate' : 'Gate Requirements Not Yet Met')}</strong>
            ${pillBadge(`${Number(r.completedHours || 0).toFixed(1)}/30h · ${r.attendancePercentage ?? 0}%`, ok ? 'green' : 'red')}
          </div>
          <div style="color:var(--adm-slate);">${offlineVerified ? 'Completed Offline (30 Hours) selected — portal attendance gate bypassed for direct certificate issuance.' : `Present ${r.presentDays ?? 0}/${r.totalDays ?? 0} days · Min 30.0h &amp; 75% required`}</div>
        </div>`;
    }
  } catch (err) {
    if (box) box.innerHTML = `<div style="color:var(--adm-red);font-size:0.9rem;">${escHtml(err.message)}</div>`;
  }
}

async function issueCertificateSubmit() {
  const payload = {
    studentId: ($('cert-sid')?.value || '').trim().toUpperCase(),
    studentName: ($('cert-name')?.value || '').trim(),
    domain: ($('cert-domain')?.value || '').trim() || 'Winter Internship Program',
    college: ($('cert-college')?.value || '').trim() || '—',
    mode: $('cert-mode')?.value || 'Online (30 Hours)'
  };
  try {
    const res = await api('/api/admin/certificates/issue', { method: 'POST', body: JSON.stringify(payload) });
    showToast(`Issued certificate ${res.certificate?.certificate_id || ''}.`);
    closeModal();
    await loadCertificates();
  } catch (err) {
    showToast(err.message, true);
  }
}

function downloadCertPdfById(certId) {
  if (!certId) return;
  downloadWithAuth(`/api/admin/certificates/${encodeURIComponent(certId)}/download.pdf`, `${certId}.pdf`);
}

// ----------------------------------------------------------------------------
// VIEW 6: Modules & Curriculum + Cohort Batches (Stitch Course Engine)
// ----------------------------------------------------------------------------
let currTrackId = 'tech-web';
let currSegment = 'all';
let currFocusDay = 1;

async function loadCurriculumView() {
  const sub = curSubTab.curriculum || 'syllabus';
  const tabsHtml = renderSubTabs('curriculum', [
    { key: 'syllabus', label: '30-Hour Syllabus & Modules' },
    { key: 'videos', label: 'Recorded Videos (YouTube)' },
    { key: 'batches', label: 'Cohort Batches & Schedule' }
  ]);

  if (sub === 'videos') {
    const videos = await api('/api/admin/videos').catch(() => []);
    cacheVideos = Array.isArray(videos) ? videos : [];
    const domainFilter = (window.__adminVidDomainFilter || '').trim();
    const visibleVideos = domainFilter
      ? cacheVideos.filter(v => String(v.track || '').toLowerCase() === domainFilter.toLowerCase())
      : cacheVideos;
    const uniqueDomainsCnt = new Set(cacheVideos.map(v => v.track).filter(Boolean)).size;
    const onlineOnlyCnt = cacheVideos.filter(v => v.mode === 'Online').length;
    const latestVid = visibleVideos[0] || cacheVideos[0] || null;

    $('admin-view').innerHTML = `
      <div class="adm-stu-hero">
        <div>
          <div>
            <span class="adm-hero-pill">VIDEO LIBRARY // DOMAIN-LOCKED YOUTUBE LECTURES</span>
            <span class="adm-sync-note">&bull; Published Only to Selected Domain</span>
          </div>
          <h2>Recorded Videos</h2>
          <p>Assign recorded YouTube lectures to a specific internship domain. Students can watch only videos belonging to the domain they chose.</p>
        </div>
        <div class="adm-hero-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="refreshCurrentTab()">Refresh</button>
          <button type="button" class="btn btn-green btn-sm" onclick="openAddVideoModal()">+ Add Recorded Video</button>
        </div>
      </div>

      ${tabsHtml}

      <div class="kpi-grid">
        ${kpiCard('TOTAL VIDEOS', String(cacheVideos.length), 'YouTube recordings uploaded', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>', 'green')}
        ${kpiCard('DOMAINS COVERED', `${uniqueDomainsCnt} / ${WINTER_VIDEO_TRACKS.length}`, 'Strict per-domain student access', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/></svg>', 'blue')}
        ${kpiCard('MODE FILTERED', String(onlineOnlyCnt), 'Online-only cohort recordings', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/></svg>', 'blue')}
        ${kpiCard('LATEST UPLOAD', latestVid ? (latestVid.session_number || 'NEW') : 'NONE', latestVid ? escHtml(latestVid.title) : 'Upload your first YouTube lecture', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>', 'green')}
      </div>

      <div class="adm-seg-bar">
        <span style="font-size:0.86rem;font-weight:700;color:var(--adm-navy);">Showing ${visibleVideos.length} recording${visibleVideos.length === 1 ? '' : 's'}</span>
        <div class="adm-seg-controls">
          <select class="adm-seg-select" aria-label="Filter recorded videos by domain" onchange="window.__adminVidDomainFilter=this.value; loadCurriculumView();">
            <option value="">All 13 Domains (Admin View)</option>
            ${WINTER_VIDEO_TRACKS.map(t => `<option value="${escHtml(t)}"${domainFilter === t ? ' selected' : ''}>${escHtml(t)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Preview &amp; Title</th>
              <th>Assigned Domain &amp; Mode</th>
              <th>Session &amp; Instructor</th>
              <th>Uploaded</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${visibleVideos.length ? visibleVideos.map(v => {
              const origIdx = cacheVideos.indexOf(v);
              return `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:12px;min-width:260px;">
                    <a href="${safeHref(v.youtube_url)}" target="_blank" rel="noopener noreferrer" style="display:block;width:96px;height:54px;border-radius:8px;overflow:hidden;border:1px solid var(--adm-line);flex-shrink:0;background:#0F172A;">
                      ${v.thumbnail_url ? `<img src="${escHtml(v.thumbnail_url)}" alt="${escHtml(v.title)}" style="width:100%;height:100%;object-fit:cover;">` : ''}
                    </a>
                    <div style="min-width:0;">
                      <strong style="display:block;color:var(--adm-navy);">${escHtml(v.title)}</strong>
                      <div style="font-size:0.82rem;color:var(--adm-muted);">${escHtml(v.summary || v.youtube_id || '')}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <div>${pillBadge(v.track || 'Unassigned', 'blue')}</div>
                  <div style="font-size:0.82rem;color:var(--adm-muted);margin-top:4px;">Mode: ${escHtml(v.mode === 'all' ? 'Online & Offline' : v.mode)}</div>
                </td>
                <td>
                  <strong style="font-size:0.88rem;">${escHtml(v.session_number || 'SESSION')}</strong>
                  <div style="font-size:0.82rem;color:var(--adm-muted);">${escHtml(v.duration || 'YouTube')} &bull; ${escHtml(v.instructor || 'Mentor')}</div>
                </td>
                <td style="font-size:0.84rem;white-space:nowrap;">${fmtDate(v.created_at)}</td>
                <td>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <a href="${safeHref(v.youtube_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">Open YouTube</a>
                    <button type="button" class="btn btn-danger btn-sm" onclick="deleteAdminVideo(${origIdx})">Delete</button>
                  </div>
                </td>
              </tr>`;
            }).join('') : emptyTableRow(5, 'No recorded videos uploaded for this filter yet. Click "+ Add Recorded Video" to attach a YouTube link.')}
          </tbody>
        </table>
      </div>`;
    return;
  }

  if (sub === 'batches') {
    cacheBatches = await api('/api/admin/batches');
    $('admin-view').innerHTML = `
      <div class="adm-stu-hero">
        <div>
          <div><span class="adm-hero-pill">COHORT SCHEDULING // LIVE BATCHES</span></div>
          <h2>Modules &amp; Curriculum</h2>
          <p>Manage active Winter Cohort 2026 batches, training mode capacities, and live session schedules.</p>
        </div>
        <div class="adm-hero-actions">
          <button type="button" class="btn btn-green btn-sm" onclick="openBatchModal(-1)">+ Create Batch</button>
        </div>
      </div>
      ${tabsHtml}
      <div class="adm-panel">
        <div class="adm-panel-head">
          <h3>Cohort Batches (${cacheBatches.length})</h3>
          <span class="pill blue">Online &amp; Offline Capacity Tracking</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Batch Name</th>
                <th>Schedule Dates</th>
                <th>Mode &amp; Timings</th>
                <th>Enrollment / Seats</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${cacheBatches.length ? cacheBatches.map((b, idx) => `
                <tr>
                  <td><strong>${escHtml(b.name)}</strong><div style="font-family:'JetBrains Mono',monospace;font-size:0.84rem;color:var(--adm-muted);">${escHtml(b.slug || '')}</div></td>
                  <td style="font-size:0.88rem;">${fmtDate(b.starts_on)} &rarr; ${fmtDate(b.ends_on)}</td>
                  <td>${pillBadge(b.mode || 'Hybrid', 'blue')}<div style="font-size:0.84rem;color:var(--adm-muted);margin-top:3px;">${escHtml(b.timings || 'Standard Cohort Timings')}</div></td>
                  <td><strong>${escHtml(b.enrolled_count ?? 0)} / ${escHtml(b.seats_limit ?? 60)}</strong> seats${Number(b.test_enrolled_count || 0) > 0 ? `<div style="font-size:0.78rem;color:var(--adm-muted);margin-top:2px;">+${Number(b.test_enrolled_count)} test enrollment${Number(b.test_enrolled_count) === 1 ? '' : 's'}</div>` : ''}</td>
                  <td>${pillBadge(b.status || 'upcoming')}</td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-outline btn-sm" onclick="openBatchModal(${idx})">Edit</button>
                      <button type="button" class="btn btn-outline btn-sm" onclick="toggleBatchStatus(${idx})">${b.status === 'active' ? 'Set Upcoming' : 'Set Active'}</button>
                    </div>
                  </td>
                </tr>`).join('') : emptyTableRow(6, 'No cohort batches created yet.')}
            </tbody>
          </table>
        </div>
      </div>`;
    return;
  }

  const [currData, batches] = await Promise.all([
    api('/api/admin/curriculum'),
    api('/api/admin/batches').catch(() => [])
  ]);
  cacheCurriculum = currData || { tracks: [], courses: [] };
  if (Array.isArray(batches)) cacheBatches = batches;

  const tracks = cacheCurriculum.tracks || [];
  const courses = cacheCurriculum.courses || [];
  const track = tracks.find(t => t.id === currTrackId) || tracks[0] || { id: 'tech-web', title: 'Track Syllabus', modules: [] };
  currTrackId = track.id;

  const mods = track.modules || [];
  const totalHours = mods.reduce((s, m) => s + Number(m.hours || 3), 0);
  const focusMod = mods.find(m => Number(m.day) === Number(currFocusDay)) || mods[0] || { day: 1, hours: 3, title: 'Module 01' };
  const focusPct = mods.length ? Math.round((Number(focusMod.day || 1) / mods.length) * 100) : 10;
  const activeBatches = cacheBatches.filter(b => b.status === 'active' || b.is_active);
  const totalSeats = cacheBatches.reduce((sum, b) => sum + Number(b.seats_limit || 40), 0);

  const fndCnt = mods.filter(m => Number(m.day) <= 4).length;
  const coreCnt = mods.filter(m => Number(m.day) >= 5 && Number(m.day) <= 8).length;
  const capCnt = mods.filter(m => Number(m.day) >= 9).length;

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">CURRICULUM ENGINE // SYLLABUS &amp; 30H MODULES</span>
          <span class="adm-sync-note">&bull; Student Portal Synced</span>
        </div>
        <h2>Modules &amp; Curriculum</h2>
        <p>Manage 30-hour cohort syllabus structure, pacing milestones, recorded resources, and batch schedules.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="openAddVideoModal()">+ Add Recorded Video</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="openModuleModal(-1)">+ Add New Module</button>
        <a href="/static/pdf/PGI_Winter_Internship_Complete_Syllabus.pdf" target="_blank" rel="noopener noreferrer" class="btn btn-green btn-sm" style="text-decoration:none;">
          Open Syllabus Handbook PDF &rarr;
        </a>
      </div>
    </div>

    ${tabsHtml}

    <div class="kpi-grid">
      ${kpiCard('TRACK MODULES', String(mods.length), `${totalHours} total contact hours (${track.domainType || 'Technical'})`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>', 'blue')}
      ${kpiCard('ACTIVE COHORT PACING', `Module ${String(focusMod.day).padStart(2, '0')}`, `Day ${focusMod.day} of ${mods.length} · ${focusPct}% sequence`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>', 'green', '', focusPct, '')}
      ${kpiCard('CURRICULUM TRACKS', String(tracks.length), `${courses.length} DB courses configured`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/></svg>', 'blue')}
      ${kpiCard('ACTIVE BATCHES', `${activeBatches.length} / ${cacheBatches.length}`, `${totalSeats} seats across cohort schedules`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>', 'green', "switchSubTab('curriculum','batches')")}
    </div>

    <div class="adm-seg-bar">
      <div class="adm-seg-pills" role="group" aria-label="Curriculum module segments">
        <button type="button" class="adm-seg-pill${currSegment === 'all' ? ' active' : ''}" data-mseg="all" onclick="setCurrSegment('all')">All Modules (${mods.length})</button>
        <button type="button" class="adm-seg-pill${currSegment === 'foundations' ? ' active' : ''}" data-mseg="foundations" onclick="setCurrSegment('foundations')">Foundations (${fndCnt})</button>
        <button type="button" class="adm-seg-pill${currSegment === 'core' ? ' active' : ''}" data-mseg="core" onclick="setCurrSegment('core')">Core Modules (${coreCnt})</button>
        <button type="button" class="adm-seg-pill${currSegment === 'capstone' ? ' active' : ''}" data-mseg="capstone" onclick="setCurrSegment('capstone')">Capstone (${capCnt})</button>
      </div>
      <div class="adm-seg-controls" style="flex:1 1 320px;justify-content:flex-end;">
        <input id="f-curr-q" class="adm-seg-select" style="flex:1 1 160px;background:#fff;" type="search" placeholder="Search module titles or topics..." oninput="renderCurriculumModules()">
        <select class="adm-seg-select" aria-label="Select track syllabus" onchange="selectCurrTrack(this.value)">
          ${tracks.map(t => `<option value="${escHtml(t.id)}"${t.id === track.id ? ' selected' : ''}>${escHtml(t.title)}</option>`).join('')}
        </select>
      </div>
    </div>

    ${track.overview || (track.toolsCovered && track.toolsCovered.length) ? `
      <div class="adm-panel" style="margin-bottom:14px;padding:14px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div style="flex:1 1 420px;">
            <div style="font-size:0.78rem;font-weight:800;letter-spacing:0.06em;color:var(--adm-green);text-transform:uppercase;margin-bottom:4px;">${escHtml(track.domainType || 'Technical')} Track &bull; 10-Day Training + 20-Day Project Outline</div>
            <strong style="display:block;font-size:1.02rem;color:var(--adm-navy);margin-bottom:4px;">${escHtml(track.title)}</strong>
            ${track.overview ? `<p style="margin:0;font-size:0.88rem;color:var(--adm-slate);line-height:1.45;">${escHtml(track.overview)}</p>` : ''}
          </div>
          ${track.toolsCovered && track.toolsCovered.length ? `
            <div style="flex:0 1 360px;">
              <div style="font-size:0.76rem;font-weight:800;letter-spacing:0.05em;color:var(--adm-muted);text-transform:uppercase;margin-bottom:6px;">Tools Covered</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${track.toolsCovered.map(tl => `<span class="pill blue">${escHtml(tl)}</span>`).join('')}
              </div>
            </div>` : ''}
        </div>
      </div>` : ''}

    <div id="curr-modules-list" class="adm-mod-stack"></div>

    <div class="adm-grid-2">
      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Cohort Batches &amp; Session Pacing</h3>
          <button type="button" class="btn btn-outline btn-sm" onclick="showTab('batches')">Manage Batches &rarr;</button>
        </div>
        <div style="display:grid;gap:9px;">
          ${cacheBatches.length ? cacheBatches.map(b => `
            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <div>
                <strong style="font-size:0.92rem;">${escHtml(b.name)}</strong>
                <div style="font-size:0.84rem;color:var(--adm-muted);">${escHtml(b.timings || 'Online: 4-6 PM | Offline: 9 AM-6 PM')}</div>
              </div>
              <div style="text-align:right;">
                ${pillBadge(b.status || 'upcoming')}
                <div style="font-size:0.82rem;color:var(--adm-slate);margin-top:3px;">${escHtml(b.enrolled_count ?? 0)}/${escHtml(b.seats_limit ?? 60)} seats</div>
              </div>
            </div>`).join('') : '<p style="color:var(--adm-muted);font-size:0.92rem;">No batches configured yet.</p>'}
        </div>
      </section>

      <section class="adm-panel">
        <div class="adm-panel-head">
          <h3>Program Asset Catalog &amp; Classroom Links</h3>
          <span class="pill green">${courses.length} DB COURSES</span>
        </div>
        ${courses.length ? `
          <div style="display:grid;gap:9px;margin-bottom:12px;">
            ${courses.map(c => `
              <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div style="min-width:0;">
                  <strong style="display:block;font-size:0.92rem;">${escHtml(c.title)}</strong>
                  <span style="font-size:0.84rem;color:var(--adm-muted);">${escHtml(c.domain_type || 'Track')} &bull; ${escHtml(c.duration || '30 Hours')}</span>
                </div>
                ${safeHref(c.access_url) !== '#' ? `<a href="${safeHref(c.access_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">Open Link</a>` : pillBadge('Synced', 'gray')}
              </div>`).join('')}
          </div>` : `<p style="color:var(--adm-muted);font-size:0.92rem;margin:0 0 12px;">All ${tracks.length} internship tracks map automatically to the official 30-hour syllabus handbook.</p>`}
        <a href="/static/pdf/PGI_Winter_Internship_Complete_Syllabus.pdf" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">
          Download Official 30-Hour Syllabus PDF
        </a>
      </section>
    </div>`;

  renderCurriculumModules();
}

function selectCurrTrack(trackId) {
  currTrackId = trackId;
  currFocusDay = 1;
  loadCurriculumView();
}

function setCurrSegment(seg) {
  currSegment = seg;
  document.querySelectorAll('.adm-seg-pill[data-mseg]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-mseg') === seg);
  });
  renderCurriculumModules();
}

function setFocusedModule(dayNum) {
  currFocusDay = Number(dayNum || 1);
  loadCurriculumView();
}

function renderCurriculumModules() {
  const wrap = $('curr-modules-list');
  if (!wrap) return;
  const tracks = cacheCurriculum.tracks || [];
  const track = tracks.find(t => t.id === currTrackId) || tracks[0];
  const mods = track?.modules || [];
  const q = ($('f-curr-q')?.value || '').trim().toLowerCase();

  const filtered = mods.map((m, idx) => ({ m, idx })).filter(({ m }) => {
    const d = Number(m.day || 1);
    if (currSegment === 'foundations' && d > 4) return false;
    if (currSegment === 'core' && (d < 5 || d > 8)) return false;
    if (currSegment === 'capstone' && d < 9) return false;
    if (q) {
      const hay = [m.title, ...(m.topics || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    wrap.innerHTML = '<div class="adm-panel" style="text-align:center;color:var(--adm-muted);">No matching syllabus modules found.</div>';
    return;
  }

  wrap.innerHTML = filtered.map(({ m, idx }) => {
    const d = Number(m.day || 1);
    const isFocus = d === Number(currFocusDay);
    const computedStatus = m.status || (d < currFocusDay ? 'completed' : (isFocus ? 'active' : 'scheduled'));
    const statusLabel = computedStatus === 'active'
      ? 'ACTIVE • IN PROGRESS'
      : (computedStatus === 'completed' ? 'COMPLETED • RELEASED' : `SCHEDULED • DAY ${String(d).padStart(2, '0')}`);

    return `
      <article class="adm-mod-card${isFocus ? ' is-focus' : ''}">
        <div class="adm-mod-num">
          <small>MOD</small>
          <span>${String(d).padStart(2, '0')}</span>
        </div>
        <div class="adm-mod-main">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            ${pillBadge(statusLabel, isFocus ? 'green' : (computedStatus === 'completed' ? 'blue' : 'gray'))}
            <span style="font-size:0.84rem;font-weight:700;color:var(--adm-muted);">${escHtml(m.hours || 3)}.0 Hours</span>
          </div>
          <strong style="display:block;font-size:0.98rem;color:var(--adm-navy);">Day ${d} &mdash; ${escHtml(m.title)}</strong>
          ${m.description ? `<p style="margin:5px 0 6px;font-size:0.86rem;color:var(--adm-slate);line-height:1.42;">${escHtml(m.description)}</p>` : ''}
          ${m.project ? `<div style="margin:0 0 6px;font-size:0.84rem;color:var(--adm-navy);"><strong>Project / application:</strong> ${escHtml(m.project)}</div>` : ''}
          <div class="adm-mod-topic-bar">
            <strong style="font-size:0.78rem;letter-spacing:0.05em;color:var(--adm-slate);">KEY TOPICS:</strong>
            ${(m.topics || []).map(escHtml).join(' &bull; ')}
          </div>
        </div>
        <div class="adm-mod-actions">
          ${isFocus ? pillBadge('Cohort Focus', 'green') : `<button type="button" class="btn btn-outline btn-sm" onclick="setFocusedModule(${d})">Set Focus</button>`}
          <button type="button" class="btn ${isFocus ? 'btn-green' : 'btn-outline'} btn-sm" onclick="openModuleModal(${idx})">Edit Syllabus</button>
        </div>
      </article>`;
  }).join('');
}

function openModuleModal(modIdx) {
  const tracks = cacheCurriculum.tracks || [];
  const track = tracks.find(t => t.id === currTrackId) || tracks[0];
  const m = modIdx >= 0 && track?.modules?.[modIdx] ? track.modules[modIdx] : null;
  const nextDay = (track?.modules?.length || 0) + 1;

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <span class="adm-hero-pill">${escHtml(track?.title || 'TRACK SYLLABUS')}</span>
        <h3 style="margin:4px 0 0;font-family:'Space Grotesk',sans-serif;">${m ? `Edit Module ${String(m.day).padStart(2, '0')}` : 'Add Curriculum Module'}</h3>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <form onsubmit="event.preventDefault(); saveCurriculumModule(${modIdx});">
      <div class="adm-form-2col" style="display:grid;grid-template-columns:120px 120px 1fr;gap:10px;">
        <div><label class="f-lbl" for="mod-day">Day #</label><input id="mod-day" class="f-ctrl" type="number" min="1" max="30" value="${escHtml(m?.day ?? nextDay)}" required></div>
        <div><label class="f-lbl" for="mod-hrs">Hours</label><input id="mod-hrs" class="f-ctrl" type="number" min="0.5" max="12" step="0.5" value="${escHtml(m?.hours ?? 3)}" required></div>
        <div>
          <label class="f-lbl" for="mod-status">Status</label>
          <select id="mod-status" class="f-ctrl">
            <option value="">Auto Pacing</option>
            <option value="completed"${m?.status === 'completed' ? ' selected' : ''}>Completed / Released</option>
            <option value="active"${m?.status === 'active' ? ' selected' : ''}>Active / In Progress</option>
            <option value="scheduled"${m?.status === 'scheduled' ? ' selected' : ''}>Scheduled</option>
          </select>
        </div>
      </div>
      <label class="f-lbl" for="mod-title">Module Title *</label>
      <input id="mod-title" class="f-ctrl" type="text" value="${escHtml(m?.title || '')}" placeholder="e.g. Introduction to Web Development &amp; HTML" required>
      <label class="f-lbl" for="mod-desc">Lesson Description</label>
      <textarea id="mod-desc" class="f-ctrl" rows="2" placeholder="What students learn on this day...">${escHtml(m?.description || '')}</textarea>
      <label class="f-lbl" for="mod-project">Project / Application</label>
      <input id="mod-project" class="f-ctrl" type="text" value="${escHtml(m?.project || '')}" placeholder="e.g. Create a simple personal profile webpage.">
      <label class="f-lbl" for="mod-topics">Key Topics &amp; Lab Goals (comma separated)</label>
      <textarea id="mod-topics" class="f-ctrl" rows="2" placeholder="Topic 1, Topic 2, Lab objective">${escHtml((m?.topics || []).join(', '))}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">Save Module Syllabus</button>
      </div>
    </form>`);
}

async function saveCurriculumModule(modIdx) {
  try {
    await api('/api/admin/curriculum/module', {
      method: 'POST',
      body: JSON.stringify({
        trackId: currTrackId,
        index: modIdx,
        day: Number($('mod-day')?.value || 1),
        hours: Number($('mod-hrs')?.value || 3),
        status: $('mod-status')?.value || undefined,
        title: ($('mod-title')?.value || '').trim(),
        description: ($('mod-desc')?.value || '').trim(),
        project: ($('mod-project')?.value || '').trim(),
        topics: $('mod-topics')?.value || ''
      })
    });
    showToast('Saved curriculum module updates.');
    closeModal();
    await loadCurriculumView();
  } catch (err) {
    showToast(err.message, true);
  }
}

const WINTER_VIDEO_TRACKS = [
  'Web Development & Full Stack Development',
  'App Development',
  'Python Programming',
  'Artificial Intelligence & Machine Learning',
  'Data Science & Analytics',
  'UI/UX Design',
  'IoT & Embedded Systems',
  'Cyber Security',
  'Human Resource Management',
  'Marketing',
  'Finance & Accounting',
  'Digital Marketing',
  'Business Development',
  'Sales'
];

function extractYtPreviewId(raw) {
  const m = String(raw || '').trim().match(/(?:youtu\.be\/|[?&]v=|youtube\.com\/(?:embed|shorts|live|v)\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

function updateVideoModalPreview() {
  const ytId = extractYtPreviewId($('vid-yt-url')?.value || '');
  const box = $('vid-yt-preview');
  if (!box) return;
  if (!ytId) {
    box.innerHTML = '<span style="font-size:0.82rem;color:var(--adm-muted);">Paste a YouTube watch, Shorts, live, or youtu.be link to preview thumbnail</span>';
    return;
  }
  box.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;">
      <img src="https://i.ytimg.com/vi/${escHtml(ytId)}/hqdefault.jpg" alt="YouTube thumbnail" style="width:112px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--adm-line);">
      <div>
        <span class="pill green" style="font-size:0.74rem;">VALID YOUTUBE ID</span>
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.84rem;color:var(--adm-navy);margin-top:4px;">${escHtml(ytId)}</div>
      </div>
    </div>`;
}

function openAddVideoModal() {
  const activeTrackTitle = (cacheCurriculum.tracks || []).find(t => t.id === currTrackId)?.title || '';
  const defaultDomain = window.__adminVidDomainFilter || activeTrackTitle || WINTER_VIDEO_TRACKS[0];
  const trackOptions = ['<option value="">-- Select Student Domain --</option>']
    .concat(WINTER_VIDEO_TRACKS.map(t => `<option value="${escHtml(t)}"${defaultDomain === t ? ' selected' : ''}>${escHtml(t)}</option>`))
    .join('');

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <span class="adm-hero-pill">RECORDED SESSIONS // DOMAIN-LOCKED YOUTUBE UPLOAD</span>
        <h3 style="margin:4px 0 0;font-family:'Space Grotesk',sans-serif;">Add Recorded Video</h3>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <form onsubmit="event.preventDefault(); saveAdminVideo();">
      <label class="f-lbl" for="vid-title">Session / Video Title *</label>
      <input id="vid-title" class="f-ctrl" type="text" placeholder="e.g. Day 01 — Orientation & Fundamentals" required>

      <label class="f-lbl" for="vid-yt-url">YouTube Video Link *</label>
      <input id="vid-yt-url" class="f-ctrl" type="url" placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..." oninput="updateVideoModalPreview()" required>

      <div id="vid-yt-preview" style="background:#F8FAFC;border:1px dashed var(--adm-line);border-radius:10px;padding:10px 12px;margin-bottom:12px;">
        <span style="font-size:0.82rem;color:var(--adm-muted);">Paste a YouTube watch, Shorts, live, or youtu.be link to preview thumbnail</span>
      </div>

      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
        <div>
          <label class="f-lbl" for="vid-track">Student Domain *</label>
          <select id="vid-track" class="f-ctrl" required>${trackOptions}</select>
        </div>
        <div>
          <label class="f-lbl" for="vid-mode">Batch Mode</label>
          <select id="vid-mode" class="f-ctrl">
            <option value="all">All Modes (Online &amp; Offline)</option>
            <option value="Online">Online Cohort Only</option>
            <option value="Offline">Offline Cohort Only</option>
          </select>
        </div>
        <div>
          <label class="f-lbl" for="vid-session">Session / Module Label</label>
          <input id="vid-session" class="f-ctrl" type="text" value="Module 01" placeholder="e.g. Module 01">
        </div>
        <div>
          <label class="f-lbl" for="vid-duration">Duration</label>
          <input id="vid-duration" class="f-ctrl" type="text" placeholder="e.g. 45 mins">
        </div>
      </div>

      <p style="margin:0 0 12px;font-size:0.8rem;color:var(--adm-muted);">Only students who chose this selected domain will see and watch this video.</p>

      <label class="f-lbl" for="vid-instructor">Mentor / Speaker</label>
      <input id="vid-instructor" class="f-ctrl" type="text" value="Plant Green Inertia Mentor" placeholder="Instructor name">

      <label class="f-lbl" for="vid-summary">Session Summary / Notes</label>
      <textarea id="vid-summary" class="f-ctrl" rows="2" placeholder="Key topics covered in this recorded session"></textarea>

      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">Publish YouTube Video</button>
      </div>
    </form>`);
}

async function saveAdminVideo() {
  try {
    const res = await api('/api/admin/videos', {
      method: 'POST',
      body: JSON.stringify({
        title: ($('vid-title')?.value || '').trim(),
        youtubeUrl: ($('vid-yt-url')?.value || '').trim(),
        track: $('vid-track')?.value || 'all',
        mode: $('vid-mode')?.value || 'all',
        sessionNumber: ($('vid-session')?.value || 'SESSION').trim(),
        duration: ($('vid-duration')?.value || 'YouTube').trim(),
        instructor: ($('vid-instructor')?.value || 'Plant Green Inertia Mentor').trim(),
        summary: ($('vid-summary')?.value || '').trim()
      })
    });
    showToast(res.message || 'Recorded YouTube video uploaded.');
    closeModal();
    curSubTab.curriculum = 'videos';
    await loadCurriculumView();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function deleteAdminVideo(idx) {
  const v = cacheVideos[idx];
  if (!v) return;
  if (!confirm(`Delete "${v.title}" from Recorded Videos?`)) return;
  try {
    await api(`/api/admin/videos/${encodeURIComponent(v.id)}`, { method: 'DELETE' });
    showToast(`Deleted "${v.title}".`);
    await loadCurriculumView();
  } catch (err) {
    showToast(err.message, true);
  }
}

function openBatchModal(idx) {
  const b = idx >= 0 ? cacheBatches[idx] : null;
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;">${b ? 'Edit Cohort Batch' : 'Create Cohort Batch'}</h3>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <form onsubmit="event.preventDefault(); saveBatch(${idx});">
      <label class="f-lbl" for="b-name">Batch Name *</label>
      <input id="b-name" class="f-ctrl" type="text" value="${escHtml(b?.name || '')}" placeholder="Winter 2026 — Batch 2" required>
      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
        <div><label class="f-lbl" for="b-start">Starts On</label><input id="b-start" class="f-ctrl" type="date" value="${escHtml((b?.starts_on || '').slice(0, 10))}"></div>
        <div><label class="f-lbl" for="b-end">Ends On</label><input id="b-end" class="f-ctrl" type="date" value="${escHtml((b?.ends_on || '').slice(0, 10))}"></div>
        <div>
          <label class="f-lbl" for="b-mode">Mode</label>
          <select id="b-mode" class="f-ctrl">
            <option value="Online & Offline"${b?.mode === 'Online & Offline' || b?.mode === 'Hybrid' ? ' selected' : ''}>Online &amp; Offline</option>
            <option value="Online"${b?.mode === 'Online' ? ' selected' : ''}>Online Live</option>
            <option value="Offline"${b?.mode === 'Offline' ? ' selected' : ''}>Offline (In-Person)</option>
          </select>
        </div>
        <div><label class="f-lbl" for="b-seats">Seat Limit</label><input id="b-seats" class="f-ctrl" type="number" min="1" max="500" value="${escHtml(b?.seats_limit ?? 60)}"></div>
      </div>
      <label class="f-lbl" for="b-timings">Session Timings</label>
      <input id="b-timings" class="f-ctrl" type="text" value="${escHtml(b?.timings || 'Online: 4-6 PM | Offline: 9 AM-6 PM')}">
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">${b ? 'Save Changes' : 'Create Batch'}</button>
      </div>
    </form>`);
}

// ----------------------------------------------------------------------------
// DEDICATED VIEW: Cohort Batches (Left Sidebar Tab)
// ----------------------------------------------------------------------------
let batchSegment = 'all';

async function loadBatchesView() {
  const [batches, students] = await Promise.all([
    api('/api/admin/batches'),
    cacheStudents.length ? Promise.resolve(cacheStudents) : api('/api/admin/students').catch(() => [])
  ]);
  cacheBatches = Array.isArray(batches) ? batches : [];
  if (Array.isArray(students)) cacheStudents = students;

  const activeCnt = cacheBatches.filter(b => b.status === 'active' || b.is_active).length;
  const upcomingCnt = cacheBatches.filter(b => b.status === 'upcoming').length;
  const completedCnt = cacheBatches.filter(b => b.status === 'completed').length;
  const totalSeats = cacheBatches.reduce((sum, b) => sum + Number(b.seats_limit || 60), 0);
  const totalEnrolled = cacheBatches.reduce((sum, b) => sum + Number(b.enrolled_count || 0), 0);

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">COHORT SCHEDULING // INTAKE MANAGEMENT</span>
          <span class="adm-sync-note">&bull; Winter Cohort 2026</span>
        </div>
        <h2>Batches</h2>
        <p>Create and manage internship batches, start/end dates, training modes, session timings, and seat capacity.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="showTab('students')">Assign Students &rarr;</button>
        <button type="button" class="btn btn-green btn-sm" onclick="openBatchModal(-1)">+ Create Batch</button>
      </div>
    </div>

    <div class="kpi-grid">
      ${kpiCard('TOTAL BATCHES', String(cacheBatches.length), 'Across Winter & archival cohorts', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>', 'blue')}
      ${kpiCard('ACTIVE COHORTS', String(activeCnt), 'Currently running live intakes', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>', 'green')}
      ${kpiCard('UPCOMING / COMPLETED', `${upcomingCnt} / ${completedCnt}`, 'Scheduled vs concluded cohorts', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>', 'blue')}
      ${kpiCard('SEAT CAPACITY', `${totalEnrolled} / ${totalSeats}`, 'Enrolled students vs seat limit', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>', 'green')}
    </div>

    <div class="adm-seg-bar">
      <div class="adm-seg-pills" role="group" aria-label="Batch status filters">
        <button type="button" class="adm-seg-pill${batchSegment === 'all' ? ' active' : ''}" data-bseg="all" onclick="setBatchSegment('all')">All (${cacheBatches.length})</button>
        <button type="button" class="adm-seg-pill${batchSegment === 'active' ? ' active' : ''}" data-bseg="active" onclick="setBatchSegment('active')">Active (${activeCnt})</button>
        <button type="button" class="adm-seg-pill${batchSegment === 'upcoming' ? ' active' : ''}" data-bseg="upcoming" onclick="setBatchSegment('upcoming')">Upcoming (${upcomingCnt})</button>
        <button type="button" class="adm-seg-pill${batchSegment === 'completed' ? ' active' : ''}" data-bseg="completed" onclick="setBatchSegment('completed')">Completed (${completedCnt})</button>
      </div>
      <div class="adm-seg-controls" style="flex:1 1 260px;justify-content:flex-end;">
        <input id="f-bat-q" class="adm-seg-select" style="flex:1 1 180px;background:#fff;" type="search" placeholder="Search batch name, slug, timings..." oninput="renderBatchesTable()">
        <select id="f-bat-mode" class="adm-seg-select" aria-label="Filter by mode" onchange="renderBatchesTable()">
          <option value="">All Modes</option>
          <option value="Online & Offline">Online &amp; Offline</option>
          <option value="Online">Online</option>
          <option value="Offline">Offline</option>
        </select>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Batch Name &amp; Slug</th>
            <th>Schedule Dates</th>
            <th>Mode &amp; Timings</th>
            <th>Enrollment &amp; Capacity</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="bat-tbody"></tbody>
      </table>
    </div>`;

  renderBatchesTable();
}

function setBatchSegment(seg) {
  batchSegment = seg;
  document.querySelectorAll('.adm-seg-pill[data-bseg]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-bseg') === seg);
  });
  renderBatchesTable();
}

function renderBatchesTable() {
  const tbody = $('bat-tbody');
  if (!tbody) return;
  const q = ($('f-bat-q')?.value || '').trim().toLowerCase();
  const mode = ($('f-bat-mode')?.value || '').toLowerCase();

  const rows = cacheBatches.map((b, idx) => ({ b, idx })).filter(({ b }) => {
    const st = String(b.status || (b.is_active ? 'active' : 'upcoming')).toLowerCase();
    if (batchSegment !== 'all' && st !== batchSegment) return false;
    if (mode && String(b.mode || '').toLowerCase() !== mode) return false;
    if (q) {
      const hay = [b.name, b.slug, b.mode, b.timings].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!rows.length) {
    tbody.innerHTML = emptyTableRow(6, 'No matching cohort batches found.');
    return;
  }

  tbody.innerHTML = rows.map(({ b, idx }) => {
    const seats = Number(b.seats_limit || 60);
    const enrolled = Number(b.enrolled_count || 0);
    const testEnrolled = Number(b.test_enrolled_count || 0);
    const pct = seats ? Math.min(100, Math.round((enrolled / seats) * 100)) : 0;
    const isAct = b.status === 'active' || b.is_active;

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="adm-act-ini" style="width:34px;height:34px;border-radius:8px;${isAct ? 'background:var(--adm-green);color:#fff;' : ''}">${escHtml(getInitials(b.name))}</span>
            <div>
              <strong style="display:block;color:var(--adm-navy);">${escHtml(b.name)}</strong>
              <span class="adm-uid-chip" style="padding:2px 6px;margin-top:2px;">${escHtml(b.slug || 'batch')}</span>
            </div>
          </div>
        </td>
        <td style="font-size:0.88rem;">
          ${b.starts_on || b.ends_on ? `${fmtDate(b.starts_on)} &rarr; ${fmtDate(b.ends_on)}` : '<span style="color:var(--adm-muted);">Flexible Cohort Dates</span>'}
        </td>
        <td>
          ${pillBadge(b.mode || 'Online & Offline', 'blue')}
          <div style="font-size:0.84rem;color:var(--adm-muted);margin-top:4px;">${escHtml(b.timings || 'Standard Cohort Timings')}</div>
        </td>
        <td style="min-width:150px;">
          <div style="font-size:0.9rem;font-weight:700;margin-bottom:4px;">${enrolled} / ${seats} seats (${pct}%)</div>
          <div class="adm-prog-track"><div class="adm-prog-fill" style="width:${Math.max(4, pct)}%;"></div></div>
          ${testEnrolled > 0 ? `<div style="font-size:0.78rem;color:var(--adm-muted);margin-top:4px;">+${testEnrolled} test enrollment${testEnrolled === 1 ? '' : 's'} excluded</div>` : ''}
        </td>
        <td>${pillBadge(b.status || (isAct ? 'active' : 'upcoming'))}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="openBatchModal(${idx})">Edit</button>
            <button type="button" class="btn ${isAct ? 'btn-outline' : 'btn-green'} btn-sm" onclick="toggleBatchStatus(${idx})">${isAct ? 'Set Upcoming' : 'Set Active'}</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

async function saveBatch(idx) {
  const b = idx >= 0 ? cacheBatches[idx] : null;
  const payload = {
    name: ($('b-name')?.value || '').trim(),
    starts_on: $('b-start')?.value || null,
    ends_on: $('b-end')?.value || null,
    mode: $('b-mode')?.value || 'Online & Offline',
    seats_limit: Number($('b-seats')?.value || 60),
    timings: ($('b-timings')?.value || '').trim()
  };
  try {
    const endpoint = b ? `/api/admin/batches/${encodeURIComponent(b.id)}` : '/api/admin/batches';
    await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    showToast(b ? `Updated ${payload.name}.` : `Created ${payload.name}.`);
    closeModal();
    if (curTab === 'batches') await loadBatchesView();
    else await loadCurriculumView();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function toggleBatchStatus(idx) {
  const b = cacheBatches[idx];
  if (!b) return;
  const next = b.status === 'active' ? 'upcoming' : 'active';
  try {
    await api(`/api/admin/batches/${encodeURIComponent(b.id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: next })
    });
    showToast(`Batch ${b.name} is now ${next}.`);
    if (curTab === 'batches') await loadBatchesView();
    else await loadCurriculumView();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ----------------------------------------------------------------------------
// VIEW 7: Mentors, Student Queries & Cohort Broadcasts (Stitch Dispatch)
// ----------------------------------------------------------------------------
async function loadMentorsView() {
  const sub = curSubTab.mentors || 'queries';
  const [mentors, queries, notifs, students] = await Promise.all([
    api('/api/admin/mentors'),
    api('/api/admin/queries').catch(() => []),
    api('/api/admin/notifications').catch(() => []),
    api('/api/admin/students').catch(() => cacheStudents || [])
  ]);
  cacheMentors = Array.isArray(mentors) ? mentors : [];
  cacheQueries = Array.isArray(queries) ? queries : [];
  if (Array.isArray(students)) cacheStudents = students;

  const activeMentors = cacheMentors.filter(m => m.active !== false);
  const openQueries = cacheQueries.filter(q => String(q.status || '').toLowerCase() !== 'resolved');
  const unassignedOpen = openQueries.filter(q => !q.assignedMentorId);
  const highQueries = openQueries.filter(q => ['high', 'urgent'].includes(String(q.priority || '').toLowerCase()));
  const assignedStudentsCnt = cacheStudents.filter(s => Boolean(s.assignedMentorId) || (s.assignedMentor && s.assignedMentor !== 'Unassigned')).length;
  const distinctDomains = new Set(activeMentors.map(m => m.domain || m.specialization).filter(Boolean)).size;

  const tabsHtml = renderSubTabs('mentors', [
    { key: 'queries', label: `Active Queries Queue (${cacheQueries.length})` },
    { key: 'directory', label: `Assigned Mentors (${cacheMentors.length})` },
    { key: 'broadcasts', label: `Cohort Broadcasts (${notifs.length})` }
  ]);

  const heroHtml = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">&bull; LIVE DISPATCH ACTIVE / MENTOR NETWORK &amp; SUPPORT</span>
          <span class="adm-sync-note">${activeMentors.length} FACULTY MENTORS ACTIVE</span>
        </div>
        <h2>Mentors &amp; Queries</h2>
        <p>Oversee cohort faculty mentors, route student technical queries, assign students, and broadcast announcements.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="openMentorModal()">+ Onboard New Mentor</button>
        <button type="button" class="btn btn-green btn-sm" ${unassignedOpen.length === 0 ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''} onclick="autoAssignQueries()">
          &#9889; Auto-Assign Unresolved (${unassignedOpen.length})
        </button>
      </div>
    </div>
    ${tabsHtml}
    <div class="kpi-grid">
      ${kpiCard('ACTIVE MENTORS', String(activeMentors.length), `Active across ${distinctDomains || 1} tracks`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>', 'blue', "switchSubTab('mentors','directory')")}
      ${kpiCard('OPEN QUERIES', String(openQueries.length), highQueries.length ? `${highQueries.length} High-priority open` : 'Support queue clear', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', openQueries.length ? 'red' : 'green', "switchSubTab('mentors','queries')")}
      ${kpiCard('ASSIGNED INTERNS', `${assignedStudentsCnt} / ${cacheStudents.length}`, 'Students mapped to cohort mentors', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>', 'green')}
      ${kpiCard('COHORT BROADCASTS', String(notifs.length), 'Announcements live in Student Portal', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>', 'blue', "switchSubTab('mentors','broadcasts')")}
    </div>`;

  if (sub === 'directory') {
    $('admin-view').innerHTML = `
      ${heroHtml}
      <div class="adm-panel">
        <div class="adm-panel-head">
          <h3>Cohort Mentors Directory (${cacheMentors.length})</h3>
          <button type="button" class="btn btn-green btn-sm" onclick="openMentorModal()">+ Add Mentor</button>
        </div>
        <div class="adm-grid-auto">
          ${cacheMentors.length ? cacheMentors.map((m, mIdx) => {
            const stuCnt = cacheStudents.filter(s => s.assignedMentorId === m.id || s.assignedMentor === m.name).length;
            const qCnt = cacheQueries.filter(q => q.assignedMentorId === m.id && q.status !== 'Resolved').length;
            return `
              <div style="border:1px solid var(--adm-line);border-radius:12px;padding:15px;background:#F8FAFC;cursor:pointer;transition:all 0.15s ease;"
                   class="adm-mentor-card"
                   onclick="openMentorStudentsModal(${mIdx})"
                   onmouseover="this.style.background='#F1F5F9';this.style.borderColor='var(--adm-green)'"
                   onmouseout="this.style.background='#F8FAFC';this.style.borderColor='var(--adm-line)'">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                    <span class="adm-act-ini" style="width:38px;height:38px;background:var(--adm-green);color:#fff;border-radius:9px;font-weight:700;">${escHtml(getInitials(m.name))}</span>
                    <div style="min-width:0;">
                      <strong style="display:block;font-size:0.95rem;color:var(--adm-navy);">${escHtml(m.name)}</strong>
                      ${m.title ? `<span style="font-size:0.84rem;color:var(--adm-slate);">${escHtml(m.title)}</span>` : ''}
                    </div>
                  </div>
                  <div style="flex-shrink:0;">
                    ${pillBadge(m.active !== false ? 'ONLINE' : 'INACTIVE', m.active !== false ? 'green' : 'gray')}
                  </div>
                </div>
                <div style="font-size:0.88rem;color:var(--adm-green);font-weight:700;margin-bottom:6px;">${escHtml(m.domain || m.specialization || 'Technical Mentor')}</div>
                ${m.bio ? `<div style="font-size:0.85rem;color:var(--adm-slate);margin-bottom:10px;line-height:1.4;">${escHtml(m.bio)}</div>` : ''}
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1px solid #E2E8F0;font-size:0.84rem;color:var(--adm-muted);">
                  <span style="font-size:0.82rem;">${escHtml(m.email || '')}${m.phone ? ' &bull; ' + escHtml(m.phone) : ''}</span>
                  <div style="display:flex;align-items:center;gap:8px;" onclick="event.stopPropagation()">
                    <button type="button" class="btn btn-outline btn-sm" style="font-weight:700;color:var(--adm-navy);background:#fff;display:inline-flex;align-items:center;gap:5px;" onclick="openMentorStudentsModal(${mIdx})">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> ${stuCnt} Student${stuCnt === 1 ? '' : 's'} &bull; ${qCnt} Open
                    </button>
                    <button type="button" class="btn btn-danger btn-sm" onclick="removeMentor(${mIdx})">Remove</button>
                  </div>
                </div>
              </div>`;
          }).join('') : '<p style="color:var(--adm-muted);">No mentors added yet.</p>'}
        </div>
      </div>`;
    return;
  }

  if (sub === 'broadcasts') {
    $('admin-view').innerHTML = `
      ${heroHtml}
      <div class="adm-grid-2">
        <section class="adm-panel">
          <div class="adm-panel-head">
            <h3>Publish Cohort Announcement</h3>
            <span class="pill blue">Visible in Student Portal</span>
          </div>
          <form onsubmit="event.preventDefault(); sendNotificationSubmit();">
            <div style="margin-bottom:12px;">
              <label class="f-lbl" for="n-title">Announcement Title *</label>
              <input id="n-title" class="f-ctrl" type="text" placeholder="e.g. Week 2 Live Project Review Schedule" required style="line-height:1.5;">
            </div>
            <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:12px;">
              <div>
                <label class="f-lbl" for="n-target">Target Cohort / Track</label>
                <select id="n-target" class="f-ctrl" style="margin-bottom:0;line-height:1.5;">
                  <option value="All">All Interns</option>
                  <option value="Online">Online Track</option>
                  <option value="Offline">Offline Track</option>
                  <option value="Technical">Technical Tracks</option>
                  <option value="Non-Technical">Non-Technical Tracks</option>
                </select>
              </div>
              <div>
                <label class="f-lbl" for="n-prio">Priority</label>
                <select id="n-prio" class="f-ctrl" style="margin-bottom:0;line-height:1.5;">
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div style="margin-bottom:14px;">
              <label class="f-lbl" for="n-msg">Message *</label>
              <textarea id="n-msg" class="f-ctrl" rows="6" placeholder="Write announcement details for candidates..." required style="min-height:140px;line-height:1.6;resize:vertical;"></textarea>
            </div>
            <button type="submit" class="btn btn-green">Send Broadcast</button>
          </form>
        </section>

        <section class="adm-panel">
          <div class="adm-panel-head">
            <h3>Published Broadcast History (${notifs.length})</h3>
          </div>
          <div style="display:grid;gap:12px;max-height:520px;overflow-y:auto;padding-right:4px;">
            ${notifs.length ? notifs.map(n => `
              <div style="border:1px solid var(--adm-line);border-radius:11px;padding:14px;background:#F8FAFC;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
                  <strong style="font-size:0.95rem;color:var(--adm-navy);">${escHtml(n.title)}</strong>
                  ${pillBadge(n.priority || 'normal')}
                </div>
                <div style="margin:6px 0 10px;font-size:0.89rem;color:var(--adm-slate);line-height:1.65;white-space:pre-wrap;word-break:break-word;">${escHtml(n.message)}</div>
                <div style="font-size:0.82rem;color:var(--adm-muted);border-top:1px solid #E2E8F0;padding-top:6px;">Target: ${escHtml(n.target_track || n.targetTrack || 'All')} &bull; ${fmtDate(n.created_at, true)}</div>
              </div>`).join('') : '<p style="color:var(--adm-muted);">No announcements sent yet.</p>'}
          </div>
        </section>
      </div>`;
    return;
  }

  // Default sub-tab: Active Queries Queue + Mentor Workload & Quick Broadcasts
  const categories = [...new Set(cacheQueries.map(q => q.category).filter(Boolean))].sort();

  $('admin-view').innerHTML = `
    ${heroHtml}
    <div class="adm-seg-bar">
      <div class="adm-seg-search">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="f-qry-q" type="search" placeholder="Search queries by student email, ticket ID, subject, or mentor..." oninput="renderQueriesQueue()">
      </div>
      <div class="adm-seg-controls">
        <select id="f-qry-cat" class="adm-seg-select" aria-label="Filter by category" onchange="renderQueriesQueue()">
          <option value="">All Categories</option>
          ${categories.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('')}
        </select>
        <select id="f-qry-status" class="adm-seg-select" aria-label="Filter by status" onchange="renderQueriesQueue()">
          <option value="">All Ticket Statuses</option>
          <option value="Open">Open Queue</option>
          <option value="Resolved">Resolved</option>
        </select>
      </div>
    </div>

    <section class="adm-panel">
      <div class="adm-panel-head">
        <div>
          <h3>Student Support &amp; Escalation Dispatch Queue</h3>
          <span style="font-size:0.88rem;color:var(--adm-muted);">Showing unassigned and active student tickets submitted from Student Portal &rarr; Support.</span>
        </div>
        <span class="pill green">REAL-TIME SYNC</span>
      </div>
      <div id="queries-queue-list" class="adm-mod-stack" style="margin-bottom:0;"></div>
    </section>

    <div class="adm-grid-2" style="margin-top:18px;">
      <section class="adm-panel">
        <div class="adm-panel-head">
          <div>
            <h3>Faculty Mentor Roster &amp; Workload</h3>
            <span style="font-size:0.88rem;color:var(--adm-muted);">Live capacity across cohort tracks</span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="switchSubTab('mentors','directory')">View All ${cacheMentors.length} Members &rarr;</button>
        </div>
        <div style="display:grid;gap:10px;">
          ${activeMentors.length ? activeMentors.slice(0, 4).map(m => {
            const mIdx = cacheMentors.indexOf(m);
            const stuCnt = cacheStudents.filter(s => s.assignedMentorId === m.id || s.assignedMentor === m.name).length;
            const qCnt = openQueries.filter(q => q.assignedMentorId === m.id).length;
            return `
              <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:11px;padding:12px 14px;cursor:pointer;transition:all 0.15s ease;"
                   class="adm-mentor-card"
                   onclick="openMentorStudentsModal(${mIdx})"
                   onmouseover="this.style.background='#F1F5F9';this.style.borderColor='var(--adm-green)'"
                   onmouseout="this.style.background='#F8FAFC';this.style.borderColor='var(--adm-line)'">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                    <span class="adm-act-ini" style="width:38px;height:38px;background:var(--adm-green);color:#fff;border-radius:9px;font-weight:700;">${escHtml(getInitials(m.name))}</span>
                    <div style="min-width:0;">
                      <strong style="display:block;font-size:0.92rem;color:var(--adm-navy);">${escHtml(m.name)}</strong>
                      <span style="display:block;font-size:0.82rem;color:var(--adm-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px;">${escHtml(m.domain || m.specialization || m.title)}</span>
                    </div>
                  </div>
                  <div style="flex-shrink:0;">
                    ${pillBadge('ONLINE', 'green')}
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:8px;border-top:1px solid #E2E8F0;">
                  <span style="font-size:0.85rem;font-weight:700;color:var(--adm-navy);display:inline-flex;align-items:center;gap:5px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--adm-green);"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                    ${stuCnt} Student${stuCnt === 1 ? '' : 's'} &bull; ${qCnt} Open
                  </span>
                  <div style="display:flex;align-items:center;gap:6px;" onclick="event.stopPropagation()">
                    <button type="button" class="btn btn-outline btn-sm" style="font-size:0.78rem;padding:3px 9px;font-weight:600;background:#fff;" onclick="openMentorStudentsModal(${mIdx})">View Students</button>
                    <button type="button" class="btn btn-outline btn-sm" style="color:var(--adm-red);border-color:#FECACA;font-size:0.78rem;padding:3px 9px;" onclick="removeMentor(${mIdx})">Remove</button>
                  </div>
                </div>
              </div>`;
          }).join('') : '<p style="color:var(--adm-muted);font-size:0.92rem;">No active mentors configured.</p>'}
        </div>
      </section>

      <section class="adm-panel">
        <div class="adm-panel-head">
          <div>
            <h3>Quick Cohort Broadcast Dispatch</h3>
            <span style="font-size:0.88rem;color:var(--adm-muted);">Send instant portal notifications to students</span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="switchSubTab('mentors','broadcasts')">History (${notifs.length}) &rarr;</button>
        </div>
        <form onsubmit="event.preventDefault(); sendNotificationSubmit();">
          <div style="margin-bottom:10px;">
            <label class="f-lbl" for="n-title">Announcement Title *</label>
            <input id="n-title" class="f-ctrl" type="text" placeholder="e.g. Mentor Doubt Clearing Session — 6:00 PM IST" required style="line-height:1.5;">
          </div>
          <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:10px;">
            <div>
              <label class="f-lbl" for="n-target">Target Cohort</label>
              <select id="n-target" class="f-ctrl" style="margin-bottom:0;line-height:1.5;">
                <option value="All">All Interns</option>
                <option value="Online">Online Track</option>
                <option value="Offline">Offline Track</option>
                <option value="Technical">Technical Tracks</option>
                <option value="Non-Technical">Non-Technical Tracks</option>
              </select>
            </div>
            <div>
              <label class="f-lbl" for="n-prio">Priority</label>
              <select id="n-prio" class="f-ctrl" style="margin-bottom:0;line-height:1.5;">
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label class="f-lbl" for="n-msg">Message *</label>
            <textarea id="n-msg" class="f-ctrl" rows="4" placeholder="Notice visible across Student Portal..." required style="min-height:90px;line-height:1.55;resize:vertical;"></textarea>
          </div>
          <button type="submit" class="btn btn-green btn-sm">Send Broadcast</button>
        </form>
      </section>
    </div>`;

  renderQueriesQueue();
}

function renderQueriesQueue() {
  const wrap = $('queries-queue-list');
  if (!wrap) return;
  const q = ($('f-qry-q')?.value || '').trim().toLowerCase();
  const cat = $('f-qry-cat')?.value || '';
  const st = ($('f-qry-status')?.value || '').toLowerCase();

  const rows = cacheQueries.map((item, idx) => ({ item, idx })).filter(({ item }) => {
    if (cat && item.category !== cat) return false;
    if (st && String(item.status || 'open').toLowerCase() !== st) return false;
    if (q) {
      const hay = [item.id, item.email, item.subject, item.message, item.category, item.assignedMentorName]
        .filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!rows.length) {
    wrap.innerHTML = `
      <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:12px;padding:24px;text-align:center;color:var(--adm-muted);">
        No matching student support queries right now. Tickets raised in the Student Portal appear here for mentor assignment and resolution.
      </div>`;
    return;
  }

  wrap.innerHTML = rows.map(({ item, idx }) => {
    const isResolved = String(item.status || '').toLowerCase() === 'resolved';
    const isHigh = ['high', 'urgent'].includes(String(item.priority || '').toLowerCase());
    const iniTone = !isResolved && (isHigh || !item.assignedMentorId)
      ? 'background:#FEE2E2;color:#991B1B;'
      : '';

    return `
      <article class="adm-mod-card${!isResolved && isHigh ? ' is-focus' : ''}" style="padding:14px 16px;">
        <span class="adm-act-ini" style="width:40px;height:40px;border-radius:10px;${iniTone}">${escHtml(getInitials(item.email || 'ST'))}</span>
        <div class="adm-mod-main">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
            <strong style="font-size:0.9rem;color:var(--adm-navy);">${escHtml(item.email || 'Student')}</strong>
            <span class="adm-uid-chip" style="padding:2px 7px;">${escHtml(item.id)}</span>
            ${pillBadge(item.priority || 'Normal')}
            ${pillBadge(item.category || 'Academic', 'blue')}
            ${pillBadge(item.status || 'Open')}
          </div>
          <div style="font-weight:700;font-size:0.88rem;color:var(--adm-navy);">${escHtml(item.subject)}</div>
          <div style="font-size:0.9rem;color:var(--adm-slate);margin-top:3px;">${escHtml(item.message)}</div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:6px;font-size:0.84rem;color:var(--adm-muted);">
            <span>${item.assignedMentorName ? `Assigned: <strong style="color:var(--adm-navy);">${escHtml(item.assignedMentorName)}</strong>` : '<strong style="color:var(--adm-red);">Unassigned &bull; Pending Mentor Routing</strong>'}</span>
            <span>&bull; Raised ${fmtDate(item.createdAt, true)}</span>
            ${item.adminReply ? `<span style="color:var(--adm-green);font-weight:600;">Reply: ${escHtml(item.adminReply)}</span>` : ''}
          </div>
        </div>
        <div class="adm-mod-actions">
          <button type="button" class="btn ${isResolved ? 'btn-outline' : 'btn-green'} btn-sm" onclick="openQueryModal(${idx})">
            ${isResolved ? 'Edit Reply' : 'Assign / Reply'}
          </button>
        </div>
      </article>`;
  }).join('');
}

async function autoAssignQueries() {
  try {
    const res = await api('/api/admin/queries/auto-assign', { method: 'POST', body: JSON.stringify({}) });
    showToast(res.message || `Assigned ${res.assignedCount || 0} queries.`);
    await loadMentorsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

function openMentorModal() {
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;">Onboard Cohort Mentor</h3>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <form onsubmit="event.preventDefault(); saveMentor();">
      <label class="f-lbl" for="men-name">Mentor Full Name *</label>
      <input id="men-name" class="f-ctrl" type="text" required>
      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
        <div><label class="f-lbl" for="men-email">Email *</label><input id="men-email" class="f-ctrl" type="email" required></div>
        <div><label class="f-lbl" for="men-phone">Phone</label><input id="men-phone" class="f-ctrl" type="text"></div>
        <div><label class="f-lbl" for="men-spec">Domain / Track *</label><input id="men-spec" class="f-ctrl" type="text" placeholder="e.g. Web Development & Cloud Architecture" required></div>
        <div><label class="f-lbl" for="men-title">Title / Role</label><input id="men-title" class="f-ctrl" type="text" placeholder="e.g. Principal Mentor"></div>
      </div>
      <label class="f-lbl" for="men-bio">Short Bio</label>
      <textarea id="men-bio" class="f-ctrl" rows="2" placeholder="Experience summary..."></textarea>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">Add Mentor</button>
      </div>
    </form>`);
}

async function saveMentor() {
  const payload = {
    name: ($('men-name')?.value || '').trim(),
    email: ($('men-email')?.value || '').trim(),
    phone: ($('men-phone')?.value || '').trim(),
    domain: ($('men-spec')?.value || '').trim(),
    title: ($('men-title')?.value || '').trim() || undefined,
    bio: ($('men-bio')?.value || '').trim() || undefined
  };
  try {
    await api('/api/admin/mentors', { method: 'POST', body: JSON.stringify(payload) });
    showToast(`Added mentor ${payload.name}.`);
    closeModal();
    await loadMentorsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function removeMentor(idx) {
  const m = cacheMentors[idx];
  if (!m?.id) return;
  if (!confirm(`Remove mentor "${m.name || m.id}"? Assigned students will be unassigned.`)) return;
  try {
    await api(`/api/admin/mentors/${encodeURIComponent(m.id)}`, { method: 'DELETE' });
    showToast(`Removed mentor ${m.name || m.id}.`);
    await loadMentorsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

function openMentorStudentsModal(idx) {
  const m = cacheMentors[idx];
  if (!m) return;
  const assigned = cacheStudents.filter(s => s.assignedMentorId === m.id || s.assignedMentor === m.name);

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;">
      <div style="display:flex;align-items:center;gap:12px;min-width:0;">
        <span class="adm-act-ini" style="width:44px;height:44px;background:var(--adm-green);color:#fff;border-radius:12px;font-size:1.1rem;font-weight:700;">${escHtml(getInitials(m.name))}</span>
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:8px;">
            <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;font-size:1.2rem;">${escHtml(m.name)}</h3>
            ${pillBadge(m.active !== false ? 'ONLINE' : 'INACTIVE', m.active !== false ? 'green' : 'gray')}
          </div>
          <div style="font-size:0.88rem;color:var(--adm-green);font-weight:700;margin-top:2px;">${escHtml(m.domain || m.specialization || 'Mentor')}</div>
          <div style="font-size:0.84rem;color:var(--adm-muted);">${escHtml(m.email || '')}${m.phone ? ' • ' + escHtml(m.phone) : ''}</div>
        </div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>

    <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:12px 14px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
      <div>
        <strong style="color:var(--adm-navy);font-size:0.95rem;">Assigned Students (${assigned.length})</strong>
        <div style="font-size:0.82rem;color:var(--adm-muted);">Students under ${escHtml(m.name)}'s mentorship</div>
      </div>
      <span class="pill ${assigned.length ? 'green' : 'gray'}">${assigned.length} Active</span>
    </div>

    ${assigned.length ? `
      <div class="table-wrap" style="max-height:360px;overflow-y:auto;border:1px solid var(--adm-line);border-radius:10px;">
        <table class="data-table" style="margin:0;">
          <thead>
            <tr>
              <th>#</th>
              <th>Student Name</th>
              <th>Application UID</th>
              <th>Domain / Track</th>
              <th>Mode</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${assigned.map((s, i) => {
              const sIdx = cacheStudents.indexOf(s);
              return `
                <tr>
                  <td>${i + 1}</td>
                  <td>
                    <strong style="display:block;color:var(--adm-navy);">${escHtml(s.name)}</strong>
                    <span style="font-size:0.8rem;color:var(--adm-muted);">${escHtml(s.email)}</span>
                  </td>
                  <td><code>${escHtml(s.studentId || s.applicationId || '—')}</code></td>
                  <td><span style="font-size:0.85rem;font-weight:600;">${escHtml(s.domainName || 'General')}</span></td>
                  <td>${pillBadge(s.mode || 'Online', 'blue')}</td>
                  <td>${pillBadge(s.status || s.enrolled || 'applied')}</td>
                  <td>
                    <button type="button" class="btn btn-outline btn-sm" onclick="closeModal(); setTimeout(() => openStudentModal(${sIdx}), 150);">Inspect</button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>` : `
      <div style="text-align:center;padding:32px 16px;background:#F8FAFC;border:1px dashed var(--adm-line);border-radius:10px;">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin:0 auto 10px;color:var(--adm-muted);display:block;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        <p style="margin:0 0 8px;font-weight:700;color:var(--adm-navy);">No Students Assigned Yet</p>
        <p style="margin:0 0 14px;font-size:0.86rem;color:var(--adm-muted);">You can assign students to ${escHtml(m.name)} from the Students &amp; Candidates tab.</p>
        <button type="button" class="btn btn-green btn-sm" onclick="closeModal(); showTab('students');">Go to Students &rarr;</button>
      </div>`}
  `);
}

function openQueryModal(idx) {
  const q = cacheQueries[idx];
  if (!q) return;
  const mentorOpts = ['<option value="">-- Unassigned --</option>'].concat(
    cacheMentors.map(m => `<option value="${escHtml(m.id)}" data-name="${escHtml(m.name)}"${q.assignedMentorId === m.id ? ' selected' : ''}>${escHtml(m.name)}${m.domain ? ' — ' + escHtml(m.domain) : ''}</option>`)
  ).join('');

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;">Respond to Support Query ${escHtml(q.id)}</h3>
        <div style="font-size:0.88rem;color:var(--adm-muted);">${escHtml(q.email || '')} · ${escHtml(q.subject)}</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:0.92rem;color:var(--adm-slate);">
      ${escHtml(q.message)}
    </div>
    <form onsubmit="event.preventDefault(); resolveQuerySubmit(${idx});">
      <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
        <div>
          <label class="f-lbl" for="qry-mentor">Assign Mentor</label>
          <select id="qry-mentor" class="f-ctrl">${mentorOpts}</select>
        </div>
        <div>
          <label class="f-lbl" for="qry-status">Ticket Status</label>
          <select id="qry-status" class="f-ctrl">
            <option value="Resolved"${q.status === 'Resolved' ? ' selected' : ''}>Resolved</option>
            <option value="Open"${q.status !== 'Resolved' ? ' selected' : ''}>Open</option>
          </select>
        </div>
      </div>
      <label class="f-lbl" for="qry-reply">Coordinator / Mentor Response</label>
      <textarea id="qry-reply" class="f-ctrl" rows="3" placeholder="Resolution note for the student...">${escHtml(q.adminReply || '')}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-green">Save Query Assignment &amp; Reply</button>
      </div>
    </form>`);
}

async function resolveQuerySubmit(idx) {
  const q = cacheQueries[idx];
  if (!q) return;
  const menEl = $('qry-mentor');
  const selOpt = menEl?.selectedOptions?.[0];
  try {
    await api(`/api/admin/queries/${encodeURIComponent(q.id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({
        assignedMentorId: menEl?.value || null,
        assignedMentorName: selOpt?.getAttribute('data-name') || null,
        status: $('qry-status')?.value || 'Resolved',
        reply: $('qry-reply')?.value || ''
      })
    });
    showToast(`Updated ticket ${q.id}.`);
    closeModal();
    await loadMentorsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function sendNotificationSubmit() {
  try {
    await api('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({
        title: ($('n-title')?.value || '').trim(),
        message: ($('n-msg')?.value || '').trim(),
        targetTrack: $('n-target')?.value || 'All',
        priority: $('n-prio')?.value || 'normal'
      })
    });
    showToast('Announcement published to Student Portal.');
    await loadMentorsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ----------------------------------------------------------------------------
// VIEW 8.5: Messages (Cohort Community Channel & Private Direct Intern Chat)
// ----------------------------------------------------------------------------
let admMsgThreadsCache = [];
let admMsgActiveStudent = null;
let admMsgSearchQuery = '';
let admMsgCommunityCount = 0;
let admMsgDirectCount = 0;

async function loadMessagesView() {
  const sub = curSubTab.messages || 'community';
  curSubTab.messages = sub;

  const heroHtml = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">&bull; COMMUNICATIONS // LIVE COHORT CHAT &amp; DIRECT MESSAGES</span>
          <span class="adm-sync-note">&bull; Dual Stream Active</span>
        </div>
        <h2>Messages</h2>
        <p>Broadcast announcements to all enrolled interns across 13 domains, or message interns 1-on-1 privately.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn ${sub === 'community' ? 'btn-green' : 'btn-outline'} btn-sm" onclick="switchSubTab('messages', 'community')">Cohort Community Channel</button>
        <button type="button" class="btn ${sub === 'direct' ? 'btn-green' : 'btn-outline'} btn-sm" onclick="switchSubTab('messages', 'direct')">Private Direct Messages</button>
      </div>
    </div>`;

  const tabsHtml = renderSubTabs('messages', [
    { key: 'community', label: 'Cohort Community Channel' },
    { key: 'direct', label: 'Private Direct Messages' }
  ]);

  const topSection = `${heroHtml}\n${tabsHtml}`;

  if (window.admMsgPollTimer) {
    clearInterval(window.admMsgPollTimer);
    window.admMsgPollTimer = null;
  }

  if (sub === 'community') {
    await renderAdminCommunityView(topSection);
  } else {
    await renderAdminDirectView(topSection);
  }

  // Auto-poll messages every 4 seconds while on messages tab
  window.admMsgPollTimer = setInterval(async () => {
    if (curTab !== 'messages') {
      clearInterval(window.admMsgPollTimer);
      window.admMsgPollTimer = null;
      return;
    }
    const currentSub = curSubTab.messages || 'community';
    if (currentSub === 'community') {
      await pollAdminCommunityMessages();
    } else if (currentSub === 'direct' && admMsgActiveStudent) {
      await pollAdminDirectMessages();
    }
  }, 4000);
}

function renderAdminMsgBubble(m) {
  const isAdm = m.senderRole === 'admin';
  const roleBadge = isAdm
    ? `<span class="adm-badge adm-badge-blue" style="font-size:0.64rem;padding:2px 6px;">ADMIN</span>`
    : `<span class="adm-badge adm-badge-green" style="font-size:0.64rem;padding:2px 6px;">INTERN</span>`;
  const timeStr = m.createdAt ? fmtDate(m.createdAt, true) : '';
  const initials = isAdm ? 'AD' : getInitials(m.senderName || 'IN');
  const trackChip = m.trackTitle ? `<span style="font-size:0.72rem;color:var(--adm-muted);">${escHtml(m.trackTitle)}</span>` : '';
  const sidChip = (!isAdm && m.studentId) ? `<span style="font-family:'JetBrains Mono',monospace;font-size:0.72rem;background:#F1F5F9;padding:1px 5px;border-radius:4px;color:#334155;">${escHtml(m.studentId)}</span>` : '';

  return `
    <div class="adm-msg-bubble-wrap${isAdm ? ' is-mine' : ' is-intern'}">
      <div class="adm-msg-avatar ${isAdm ? 'admin' : 'intern'}" title="${escHtml(m.senderName || '')}">${escHtml(initials)}</div>
      <div style="display:flex;flex-direction:column;gap:3px;max-width:85%;">
        <div style="display:flex;align-items:center;gap:6px;font-size:0.76rem;${isAdm ? 'justify-content:flex-end;' : ''}">
          <strong style="color:var(--adm-navy);">${escHtml(m.senderName || (isAdm ? 'Admin' : 'Intern'))}</strong>
          ${roleBadge}
          ${sidChip}
          ${trackChip}
          <span style="color:var(--adm-muted);font-size:0.7rem;">${escHtml(timeStr)}</span>
        </div>
        <div class="adm-msg-bubble-content">
          ${escHtml(m.content || '').replace(/\n/g, '<br>')}
        </div>
      </div>
    </div>`;
}

async function renderAdminCommunityView(tabsHtml) {
  let list = [];
  try {
    const res = await api('/api/admin/messages?channel=community');
    list = res.messages || [];
  } catch (err) {
    list = [];
  }
  admMsgCommunityCount = list.length;

  const bubblesHtml = list.length
    ? list.map(m => renderAdminMsgBubble(m)).join('')
    : `<div style="text-align:center;padding:48px 16px;color:var(--adm-muted);">
        <p style="margin:0 0 6px;font-weight:600;color:var(--adm-navy);">No messages in the cohort community yet.</p>
        <p style="margin:0;font-size:0.84rem;">Broadcast an announcement or greeting below to open the conversation with all enrolled interns.</p>
      </div>`;

  $('admin-view').innerHTML = `
    ${tabsHtml}
    <div class="adm-panel" style="padding:0;overflow:hidden;margin-top:16px;">
      <div class="adm-msg-chat-header">
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <h3 style="margin:0;font-size:1.05rem;color:var(--adm-navy);">Winter Cohort Community Channel</h3>
            <span class="adm-badge adm-badge-green" style="font-size:0.68rem;">LIVE FEED • ALL TRACKS</span>
          </div>
          <p style="margin:4px 0 0;font-size:0.82rem;color:var(--adm-muted);">Public discussion and announcements visible to all interns across 13 domains.</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="adm-badge" id="adm-comm-count-badge" style="background:#F1F5F9;color:#334155;">${list.length} message(s)</span>
          <button type="button" class="btn btn-outline btn-sm" onclick="loadMessagesView()">Refresh</button>
        </div>
      </div>

      <div class="adm-msg-stream" id="adm-community-feed">
        ${bubblesHtml}
      </div>

      <form class="adm-msg-input-bar" onsubmit="event.preventDefault(); sendAdminCommunityMessage();">
        <textarea id="adm-community-input" rows="2" placeholder="Broadcast a message or announcement to the entire cohort community... (Enter to send, Shift+Enter for new line)" onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); sendAdminCommunityMessage(); }"></textarea>
        <button type="submit" class="btn btn-green" id="btn-adm-comm-send" style="padding:10px 18px;white-space:nowrap;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:6px;"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          Broadcast
        </button>
      </form>
    </div>`;

  const feed = $('adm-community-feed');
  if (feed) feed.scrollTop = feed.scrollHeight;
}

async function pollAdminCommunityMessages() {
  const feed = $('adm-community-feed');
  if (!feed) return;
  try {
    const res = await api('/api/admin/messages?channel=community');
    const msgs = res.messages || [];
    if (msgs.length !== admMsgCommunityCount) {
      admMsgCommunityCount = msgs.length;
      feed.innerHTML = msgs.map(m => renderAdminMsgBubble(m)).join('');
      feed.scrollTop = feed.scrollHeight;
      const countBadge = $('adm-comm-count-badge');
      if (countBadge) countBadge.textContent = `${msgs.length} message(s)`;
    }
  } catch {}
}

async function sendAdminCommunityMessage() {
  const input = $('adm-community-input');
  if (!input) return;
  const text = (input.value || '').trim();
  if (!text) return;

  const btn = $('btn-adm-comm-send');
  if (btn) btn.disabled = true;

  try {
    await api('/api/admin/messages', {
      method: 'POST',
      body: JSON.stringify({
        channel: 'community',
        content: text
      })
    });
    input.value = '';
    showToast('Broadcast posted to Cohort Community.');
    await pollAdminCommunityMessages();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function renderAdminDirectView(tabsHtml) {
  let threads = [];
  try {
    const res = await api('/api/admin/messages/threads');
    threads = res.threads || [];
  } catch (err) {
    threads = [];
  }
  admMsgThreadsCache = threads;

  if (admMsgActiveStudent) {
    const fresh = threads.find(t => String(t.studentId || t.userId).toUpperCase() === String(admMsgActiveStudent.studentId || admMsgActiveStudent.userId).toUpperCase());
    if (fresh) admMsgActiveStudent = fresh;
  } else if (threads.length > 0) {
    admMsgActiveStudent = threads[0];
  }

  $('admin-view').innerHTML = `
    ${tabsHtml}
    <div class="adm-msg-layout" style="margin-top:16px;">
      <!-- Left Column: Intern Thread Directory -->
      <div class="adm-msg-threads-pane">
        <div class="adm-msg-threads-header">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <strong style="color:var(--adm-navy);font-size:0.92rem;">Intern Conversations</strong>
            <span class="adm-badge" style="background:#F1F5F9;color:#334155;" id="adm-threads-count">${threads.length} Interns</span>
          </div>
          <div class="adm-msg-search-box">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="adm-thread-search" placeholder="Search by name, student ID, track..." oninput="filterAdminThreads(this.value)" value="${escHtml(admMsgSearchQuery)}">
          </div>
        </div>
        <div class="adm-msg-thread-list" id="adm-thread-list">
          ${renderAdminThreadListItems(threads)}
        </div>
      </div>

      <!-- Right Column: Active Direct Chat Stage -->
      <div class="adm-msg-chat-pane" id="adm-direct-stage">
        ${renderAdminDirectChatStageHtml()}
      </div>
    </div>`;

  if (admMsgActiveStudent) {
    await loadAdminDirectFeed(admMsgActiveStudent.studentId || admMsgActiveStudent.userId);
  }
}

function renderAdminThreadListItems(threads) {
  const q = (admMsgSearchQuery || '').toLowerCase().trim();
  const filtered = q
    ? threads.filter(t => (t.studentName || '').toLowerCase().includes(q) || (t.studentId || '').toLowerCase().includes(q) || (t.courseTitle || '').toLowerCase().includes(q))
    : threads;

  if (!filtered.length) {
    return `<div style="text-align:center;padding:24px 12px;color:var(--adm-muted);font-size:0.82rem;">No matching intern conversations found.</div>`;
  }

  const activeKey = admMsgActiveStudent ? String(admMsgActiveStudent.studentId || admMsgActiveStudent.userId).toUpperCase() : '';

  return filtered.map(t => {
    const key = String(t.studentId || t.userId).toUpperCase();
    const isActive = activeKey === key;
    const initials = getInitials(t.studentName || 'IN');
    const snippet = t.lastMessage ? escHtml(t.lastMessage).slice(0, 42) + (t.lastMessage.length > 42 ? '...' : '') : '<span style="color:#94A3B8;font-style:italic;">No messages yet</span>';
    const timeStr = t.lastMessageAt ? fmtDate(t.lastMessageAt, true) : '';

    return `
      <button type="button" class="adm-msg-thread-item${isActive ? ' active' : ''}" onclick="selectAdminDirectThread('${escHtml(t.studentId || '')}','${escHtml(t.studentName || '')}','${escHtml(t.courseTitle || '')}','${escHtml(t.userId || '')}','${escHtml(t.phone || '')}')">
        <div class="adm-msg-avatar intern">${escHtml(initials)}</div>
        <div style="flex:1;min-width:0;text-align:left;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
            <strong style="color:var(--adm-navy);font-size:0.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(t.studentName || 'Intern')}</strong>
            <span style="font-size:0.68rem;color:var(--adm-muted);white-space:nowrap;">${escHtml(timeStr)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;margin:2px 0;">
            <span style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;background:#F1F5F9;padding:1px 4px;border-radius:3px;color:#334155;">${escHtml(t.studentId || 'ID Pending')}</span>
            <span style="font-size:0.72rem;color:var(--adm-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(t.courseTitle || 'Winter Internship')}</span>
          </div>
          <div style="font-size:0.75rem;color:var(--adm-slate);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${snippet}
          </div>
        </div>
      </button>`;
  }).join('');
}

function filterAdminThreads(query) {
  admMsgSearchQuery = query || '';
  const container = $('adm-thread-list');
  if (container) {
    container.innerHTML = renderAdminThreadListItems(admMsgThreadsCache);
  }
}

function renderAdminDirectChatStageHtml() {
  if (!admMsgActiveStudent) {
    return `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:40px;text-align:center;color:var(--adm-muted);">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom:12px;color:#94A3B8;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <h4 style="margin:0 0 6px;color:var(--adm-navy);">No Intern Selected</h4>
        <p style="margin:0;font-size:0.85rem;">Select an intern from the left roster to view message history and send a private direct message.</p>
      </div>`;
  }

  const s = admMsgActiveStudent;
  return `
    <div class="adm-msg-chat-header">
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="adm-msg-avatar intern" style="width:40px;height:40px;font-size:0.88rem;">${escHtml(getInitials(s.studentName || 'IN'))}</div>
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <h3 style="margin:0;font-size:1.02rem;color:var(--adm-navy);">${escHtml(s.studentName || 'Intern')}</h3>
            <span class="adm-badge adm-badge-green" style="font-family:'JetBrains Mono',monospace;font-size:0.72rem;">${escHtml(s.studentId || 'ID Pending')}</span>
            <span class="adm-badge adm-badge-blue" style="font-size:0.68rem;">PRIVATE DIRECT</span>
          </div>
          <div style="margin:3px 0 0;font-size:0.78rem;color:var(--adm-muted);display:flex;gap:10px;">
            <span>${escHtml(s.courseTitle || 'Winter Internship')}</span>
            ${s.phone ? `<span>Phone: ${escHtml(s.phone)}</span>` : ''}
          </div>
        </div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="loadAdminDirectFeed('${escHtml(s.studentId || s.userId)}')">Refresh</button>
    </div>

    <div class="adm-msg-stream" id="adm-direct-feed">
      <div style="text-align:center;padding:24px;color:var(--adm-muted);font-size:0.84rem;">Loading direct messages...</div>
    </div>

    <form class="adm-msg-input-bar" onsubmit="event.preventDefault(); sendAdminDirectMessage();">
      <textarea id="adm-direct-input" rows="2" placeholder="Send a private direct message to ${escHtml(s.studentName || 'Intern')}... (Enter to send, Shift+Enter for new line)" onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); sendAdminDirectMessage(); }"></textarea>
      <button type="submit" class="btn btn-green" id="btn-adm-direct-send" style="padding:10px 18px;white-space:nowrap;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:6px;"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        Send Message
      </button>
    </form>`;
}

async function selectAdminDirectThread(studentId, studentName, courseTitle, userId, phone) {
  admMsgActiveStudent = {
    studentId,
    studentName,
    courseTitle,
    userId,
    phone
  };

  const stage = $('adm-direct-stage');
  if (stage) stage.innerHTML = renderAdminDirectChatStageHtml();

  const container = $('adm-thread-list');
  if (container) container.innerHTML = renderAdminThreadListItems(admMsgThreadsCache);

  await loadAdminDirectFeed(studentId || userId);
}

async function loadAdminDirectFeed(targetId) {
  const feed = $('adm-direct-feed');
  if (!feed || !targetId) return;

  try {
    const res = await api(`/api/admin/messages?channel=direct&studentId=${encodeURIComponent(targetId)}`);
    const msgs = res.messages || [];
    admMsgDirectCount = msgs.length;

    if (!msgs.length) {
      feed.innerHTML = `
        <div style="text-align:center;padding:48px 16px;color:var(--adm-muted);">
          <p style="margin:0 0 6px;font-weight:600;color:var(--adm-navy);">No direct messages yet.</p>
          <p style="margin:0;font-size:0.84rem;">Send a private message to ${escHtml(admMsgActiveStudent?.studentName || 'this intern')} using the box below.</p>
        </div>`;
    } else {
      feed.innerHTML = msgs.map(m => renderAdminMsgBubble(m)).join('');
    }
    feed.scrollTop = feed.scrollHeight;
  } catch (err) {
    feed.innerHTML = `<div style="text-align:center;padding:24px;color:var(--adm-red);">${escHtml(err.message)}</div>`;
  }
}

async function pollAdminDirectMessages() {
  const feed = $('adm-direct-feed');
  if (!feed || !admMsgActiveStudent) return;
  const targetId = admMsgActiveStudent.studentId || admMsgActiveStudent.userId;
  if (!targetId) return;

  try {
    const res = await api(`/api/admin/messages?channel=direct&studentId=${encodeURIComponent(targetId)}`);
    const msgs = res.messages || [];
    if (msgs.length !== admMsgDirectCount) {
      admMsgDirectCount = msgs.length;
      feed.innerHTML = msgs.map(m => renderAdminMsgBubble(m)).join('');
      feed.scrollTop = feed.scrollHeight;
    }
  } catch {}
}

async function sendAdminDirectMessage() {
  if (!admMsgActiveStudent) {
    showToast('Please select an intern to send a message to.', true);
    return;
  }

  const input = $('adm-direct-input');
  if (!input) return;
  const text = (input.value || '').trim();
  if (!text) return;

  const btn = $('btn-adm-direct-send');
  if (btn) btn.disabled = true;

  try {
    await api('/api/admin/messages', {
      method: 'POST',
      body: JSON.stringify({
        channel: 'direct',
        recipientId: admMsgActiveStudent.userId,
        recipientStudentId: admMsgActiveStudent.studentId,
        recipientName: admMsgActiveStudent.studentName,
        content: text
      })
    });

    input.value = '';
    showToast(`Direct message sent to ${admMsgActiveStudent.studentName}.`);

    // Update thread cache snippet
    const thread = admMsgThreadsCache.find(t => String(t.studentId || t.userId).toUpperCase() === String(admMsgActiveStudent.studentId || admMsgActiveStudent.userId).toUpperCase());
    if (thread) {
      thread.lastMessage = text;
      thread.lastMessageAt = new Date().toISOString();
      const container = $('adm-thread-list');
      if (container) container.innerHTML = renderAdminThreadListItems(admMsgThreadsCache);
    }

    await loadAdminDirectFeed(admMsgActiveStudent.studentId || admMsgActiveStudent.userId);
  } catch (err) {
    showToast(err.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ----------------------------------------------------------------------------
// VIEW 8: Platform Settings, Payments, Coupons & Audit Logs (Stitch Console)
// ----------------------------------------------------------------------------
let payIncludeTest = true;

async function loadSettingsView() {
  const sub = curSubTab.settings || 'exam';
  const tabsHtml = renderSubTabs('settings', [
    { key: 'exam', label: 'General & Assessment Config' },
    { key: 'payments', label: 'Payments & Invoices' },
    { key: 'coupons', label: 'Scholarship Coupons (₹1,199 / ₹999)' },
    { key: 'audit', label: 'Admin Audit Logs' }
  ]);

  const headerHtml = (showSave = false) => `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">&bull; SYSTEM CONFIGURATION // GLOBAL CONTROLS</span>
          <span class="adm-sync-note">&bull; Supabase &amp; Audit Sync Active</span>
        </div>
        <h2>Platform Settings</h2>
        <p>Configure cohort assessment rules, scholarship pricing gates, Razorpay ledger visibility, and security audit logs.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="switchSubTab('settings', 'audit')">Audit Change Log</button>
        ${showSave
          ? `<button type="button" class="btn btn-green btn-sm" onclick="saveExamSettings()">&#10003; Save Platform Configuration</button>`
          : `<button type="button" class="btn btn-green btn-sm" onclick="switchSubTab('settings', 'exam')">Assessment Rules Config</button>`}
      </div>
    </div>
    ${tabsHtml}`;

  if (sub === 'payments') {
    cachePayments = await api(`/api/admin/payments${payIncludeTest ? '?includeTest=1' : ''}`);
    const paid = cachePayments.filter(p => p.status === 'paid');
    const paidProd = paid.filter(p => !p.isTest);
    const paidTest = paid.filter(p => p.isTest);
    const totalRev = paid.reduce((sum, p) => sum + Number(p.amountRupees || 0), 0);
    const prodRev = paidProd.reduce((sum, p) => sum + Number(p.amountRupees || 0), 0);
    const testRev = paidTest.reduce((sum, p) => sum + Number(p.amountRupees || 0), 0);
    const revSub = paidTest.length
      ? `${paid.length} settled Razorpay transactions (Prod: ${fmtRupees(prodRev)} · Test: ${fmtRupees(testRev)})`
      : `${paid.length} settled Razorpay transactions`;

    $('admin-view').innerHTML = `
      ${headerHtml(false)}
      <div class="kpi-grid">
        ${kpiCard('COLLECTED REVENUE', fmtRupees(totalRev), revSub, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>', 'green')}
        ${kpiCard('TOTAL PAYMENT ORDERS', String(cachePayments.length), `${paid.length} paid · Paid, initiated & failed checkouts`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>', 'blue')}
      </div>
      <div class="filter-bar">
        <input id="f-pay-q" class="f-ctrl" type="search" placeholder="Search candidate, email, order ID, payment ID..." oninput="renderPaymentsTable()">
        <select id="f-pay-status" class="f-ctrl" onchange="renderPaymentsTable()">
          <option value="">All Payment Statuses</option>
          <option value="paid">Paid</option>
          <option value="created">Pending / Created</option>
          <option value="failed">Failed</option>
        </select>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.88rem;font-weight:600;color:var(--adm-slate);white-space:nowrap;cursor:pointer;">
          <input id="f-pay-include-test" type="checkbox"${payIncludeTest ? ' checked' : ''} onchange="payIncludeTest = this.checked; loadSettingsView();">
          Include Test (PGITEST1 / ₹1)
        </label>
        <button type="button" class="btn btn-outline btn-sm" onclick="downloadWithAuth('/api/admin/payments/export.csv${payIncludeTest ? '?includeTest=1' : ''}', 'pgi-payments.csv')">Export Payments CSV</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Program / Course</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Razorpay Order &amp; Payment ID</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody id="pay-tbody"></tbody>
        </table>
      </div>`;
    renderPaymentsTable();
    return;
  }

  if (sub === 'coupons') {
    cacheCoupons = await api('/api/admin/coupons');
    $('admin-view').innerHTML = `
      ${headerHtml(false)}
      <div class="filter-bar">
        <input id="f-coup-q" class="f-ctrl" type="search" placeholder="Search coupon code, holder name, email..." oninput="renderCouponsTable()">
        <select id="f-coup-status" class="f-ctrl" onchange="renderCouponsTable()">
          <option value="">All Coupon Statuses</option>
          <option value="active">Active</option>
          <option value="used">Used / Redeemed</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
        <button type="button" class="btn btn-green btn-sm" onclick="openCreateCouponModal()" style="display:inline-flex;align-items:center;gap:6px;font-weight:700;white-space:nowrap;margin-left:auto;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          Create Coupon
        </button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Voucher Code</th>
              <th>Candidate</th>
              <th>Subsidy Tier</th>
              <th>Status &amp; Expiry</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="coup-tbody"></tbody>
        </table>
      </div>`;
    renderCouponsTable();
    return;
  }

  if (sub === 'audit') {
    const logs = await api('/api/admin/audit-logs');
    $('admin-view').innerHTML = `
      ${headerHtml(false)}
      <div class="filter-bar">
        <input id="audit-q" class="f-ctrl" type="search" placeholder="Search admin, action, target ID, metadata..." onkeydown="if(event.key==='Enter') filterAuditLogs()">
        <select id="audit-action" class="f-ctrl" onchange="filterAuditLogs()">
          <option value="">All Actions</option>
          <option value="ASSIGN_STUDENT_DETAILS">ASSIGN_STUDENT_DETAILS</option>
          <option value="CREATE_STUDENT">CREATE_STUDENT</option>
          <option value="UPDATE_STUDENT_STATUS">UPDATE_STUDENT_STATUS</option>
          <option value="LOG_ATTENDANCE">LOG_ATTENDANCE</option>
          <option value="REVIEW_SUBMISSION">REVIEW_SUBMISSION</option>
          <option value="BATCH_APPROVE_SUBMISSIONS">BATCH_APPROVE_SUBMISSIONS</option>
          <option value="ISSUE_CERTIFICATE">ISSUE_CERTIFICATE</option>
          <option value="UPDATE_CURRICULUM">UPDATE_CURRICULUM</option>
          <option value="CREATE_BATCH">CREATE_BATCH</option>
          <option value="UPDATE_SETTINGS">UPDATE_SETTINGS</option>
          <option value="SEND_NOTIFICATION">SEND_NOTIFICATION</option>
          <option value="RESOLVE_QUERY">RESOLVE_QUERY</option>
          <option value="AUTO_ASSIGN_QUERIES">AUTO_ASSIGN_QUERIES</option>
        </select>
        <button type="button" class="btn btn-green btn-sm" onclick="filterAuditLogs()">Apply Filter</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Administrator</th>
              <th>Action</th>
              <th>Target</th>
              <th>Metadata</th>
            </tr>
          </thead>
          <tbody id="audit-tbody">${renderAuditRows(logs)}</tbody>
        </table>
      </div>`;
    return;
  }

  const [settings, mentors, batches] = await Promise.all([
    api('/api/admin/settings'),
    api('/api/admin/mentors').catch(() => []),
    api('/api/admin/batches').catch(() => [])
  ]);
  cacheSettings = settings || {};
  cacheMentors = Array.isArray(mentors) ? mentors : [];
  cacheBatches = Array.isArray(batches) ? batches : [];

  const durMin = Math.max(1, Math.round(Number(cacheSettings.duration_seconds ?? 1200) / 60));
  const qCount = Number(cacheSettings.question_count ?? 25);
  const marksEach = Number(cacheSettings.marks_per_question ?? 4);
  const negMark = Number(cacheSettings.negative_marking ?? 0);
  const attLimit = Number(cacheSettings.attempt_limit ?? 1);
  const passMark = Number(cacheSettings.pass_mark ?? 30);
  const couponHrs = Number(cacheSettings.coupon_valid_hours ?? 24);
  const activeBatches = cacheBatches.filter(b => b.status === 'active' || b.is_active);
  const totalSeats = cacheBatches.reduce((sum, b) => sum + Number(b.seats_limit || 60), 0);

  $('admin-view').innerHTML = `
    ${headerHtml(true)}
    <form onsubmit="event.preventDefault(); saveExamSettings();">
      <div class="adm-grid-7-5" style="margin-top:0;">
        <div>
          <section class="adm-panel">
            <div class="adm-panel-head">
              <div>
                <h3>Cohort &amp; Assessment Configuration</h3>
                <span style="font-size:0.88rem;color:var(--adm-muted);">Core exam runtime parameters persisted in <code>test_settings</code></span>
              </div>
              <span class="pill green">ACTIVE CYCLE</span>
            </div>
            <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
              <div>
                <label class="f-lbl" for="set-qcount">Questions Per Attempt</label>
                <input id="set-qcount" class="f-ctrl" type="number" min="1" max="100" value="${escHtml(qCount)}">
              </div>
              <div>
                <label class="f-lbl" for="set-dur">Assessment Duration (Minutes)</label>
                <input id="set-dur" class="f-ctrl" type="number" min="1" max="240" value="${durMin}">
              </div>
              <div>
                <label class="f-lbl" for="set-marks">Marks Per Question</label>
                <input id="set-marks" class="f-ctrl" type="number" min="1" max="50" value="${escHtml(marksEach)}">
              </div>
              <div>
                <label class="f-lbl" for="set-limit">Attempt Limit / Candidate</label>
                <input id="set-limit" class="f-ctrl" type="number" min="1" max="10" value="${escHtml(attLimit)}">
              </div>
              <div>
                <label class="f-lbl" for="set-neg">Negative Marking Deduction</label>
                <input id="set-neg" class="f-ctrl" type="number" min="0" max="10" step="0.5" value="${escHtml(negMark)}">
              </div>
              <div>
                <label class="f-lbl" for="set-coupon-hrs">Voucher Expiry Window (Hours)</label>
                <input id="set-coupon-hrs" class="f-ctrl" type="number" min="1" max="168" value="${escHtml(couponHrs)}">
              </div>
            </div>
            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:0.88rem;">
              <span>Computed Total Score: <strong>${qCount * marksEach} Marks</strong> &bull; Active Cohort Batches: <strong>${activeBatches.length}/${cacheBatches.length}</strong> (${totalSeats} total seats)</span>
              <button type="button" class="btn btn-outline btn-sm" onclick="showTab('curriculum','batches')">Manage Batches &rarr;</button>
            </div>
          </section>

          <section class="adm-panel">
            <div class="adm-panel-head">
              <div>
                <h3>Scholarship Tiers &amp; Pricing Policy</h3>
                <span style="font-size:0.88rem;color:var(--adm-muted);">Standard institutional subsidy schedule (Base Fee ₹9,999)</span>
              </div>
              <span class="pill blue">SUBSIDY ENFORCED</span>
            </div>
            <div class="adm-form-2col" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
              <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:11px;padding:12px;">
                <span style="font-size:0.78rem;font-weight:800;color:var(--adm-muted);text-transform:uppercase;">Foundation Scholarship (0–3 Correct)</span>
                <div style="font-family:'Space Grotesk',sans-serif;font-size:1.3rem;font-weight:800;color:var(--adm-navy);margin:4px 0;">₹1,199 <span style="font-size:0.88rem;color:var(--adm-green);">88% Off</span></div>
                <div style="font-size:0.84rem;color:var(--adm-slate);">Automatically issued on assessment completion within 24h voucher window.</div>
              </div>
              <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:11px;padding:12px;">
                <span style="font-size:0.78rem;font-weight:800;color:var(--adm-green);text-transform:uppercase;">Merit Scholarship (4–25 Correct)</span>
                <div style="font-family:'Space Grotesk',sans-serif;font-size:1.3rem;font-weight:800;color:var(--adm-green);margin:4px 0;">₹999 <span style="font-size:0.88rem;color:var(--adm-navy);">90% Off</span></div>
                <div style="font-size:0.84rem;color:var(--adm-slate);">Subsidized tuition grant unlocking full 30-hour cohort &amp; certificate.</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
              <button type="button" class="btn btn-outline btn-sm" onclick="switchSubTab('settings','coupons')">Manage Scholarship Vouchers &rarr;</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="switchSubTab('settings','payments')">Open Razorpay Payments &rarr;</button>
            </div>
          </section>

          <section class="adm-panel">
            <div class="adm-panel-head">
              <div>
                <h3>Admin &amp; Faculty Operators</h3>
                <span style="font-size:0.88rem;color:var(--adm-muted);">Protected via Supabase Auth &amp; <code>profiles.role = admin</code></span>
              </div>
              <button type="button" class="btn btn-outline btn-sm" onclick="showTab('mentors','directory')">Open Mentors Directory &rarr;</button>
            </div>
            <div style="display:grid;gap:8px;">
              <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div style="display:flex;align-items:center;gap:10px;">
                  <span class="adm-act-ini" style="width:32px;height:32px;background:var(--adm-green);color:#fff;">AD</span>
                  <div>
                    <strong style="display:block;font-size:0.92rem;">${escHtml(curUser?.email || 'Administrator')}</strong>
                    <span style="font-size:0.84rem;color:var(--adm-green);font-weight:700;">Signed-in Console Operator</span>
                  </div>
                </div>
                ${pillBadge('SUPERADMIN', 'green')}
              </div>
              ${cacheMentors.slice(0, 3).map(m => `
                <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:9px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <span class="adm-act-ini" style="width:32px;height:32px;">${escHtml(getInitials(m.name))}</span>
                    <div>
                      <strong style="display:block;font-size:0.92rem;">${escHtml(m.name)}</strong>
                      <span style="font-size:0.84rem;color:var(--adm-muted);">${escHtml(m.domain || m.title || 'Faculty Mentor')}</span>
                    </div>
                  </div>
                  ${pillBadge(m.active !== false ? 'Active' : 'Inactive', m.active !== false ? 'green' : 'gray')}
                </div>`).join('')}
            </div>
          </section>
        </div>

        <div>
          <section class="adm-panel">
            <div class="adm-panel-head">
              <div>
                <h3>Proctoring Guard &amp; Cutoffs</h3>
                <span style="font-size:0.88rem;color:var(--adm-muted);">Integrity enforcement &amp; qualifying rules</span>
              </div>
              <span class="pill green">ENFORCED</span>
            </div>
            <label class="f-lbl" for="set-pass">Qualifying Pass Cutoff (Marks / 100)</label>
            <input id="set-pass" class="f-ctrl" type="number" min="0" max="100" value="${escHtml(passMark)}">

            <label style="display:flex;align-items:center;gap:10px;background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;margin-bottom:12px;cursor:pointer;">
              <input id="set-desktop-only" type="checkbox"${cacheSettings.desktop_only !== false ? ' checked' : ''}>
              <span>
                <strong style="display:block;font-size:0.88rem;color:var(--adm-navy);">Desktop Only Assessment</strong>
                <span style="font-size:0.8rem;color:var(--adm-muted);">Require a laptop or desktop computer (blocks phones &amp; tablets unless student has an override).</span>
              </span>
            </label>

            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:11px 12px;margin-bottom:12px;">
              <div style="display:flex;justify-content:space-between;font-size:0.88rem;font-weight:700;margin-bottom:6px;">
                <span>Proctoring Strike Auto-Submit Policy</span>
                <span style="color:var(--adm-green);">Max 3 Warnings</span>
              </div>
              <div class="adm-prog-track"><div class="adm-prog-fill" style="width:75%;"></div></div>
              <div style="font-size:0.84rem;color:var(--adm-muted);margin-top:6px;">Warnings 1–3 log strikes with snapshots; the 4th counted violation auto-submits the attempt cleanly.</div>
            </div>

            <ul style="margin:0 0 12px;padding-left:18px;font-size:0.88rem;color:var(--adm-slate);line-height:1.7;">
              <li>Fullscreen lockout, tab-switch &amp; focus tracking</li>
              <li>5-second burst event deduplication</li>
              <li>16:9 live webcam frame monitoring</li>
            </ul>
            <button type="button" class="btn btn-outline btn-sm" onclick="showTab('assessments','attempts')">Inspect Proctoring Logs &rarr;</button>
          </section>

          <section class="adm-panel">
            <div class="adm-panel-head">
              <div>
                <h3>Certificate Gate &amp; PDF Signatories</h3>
                <span style="font-size:0.88rem;color:var(--adm-muted);">Credential issuance &amp; verification config</span>
              </div>
              <span class="pill gray">PDFKIT</span>
            </div>
            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;font-size:0.88rem;margin-bottom:10px;">
              <div style="font-size:0.76rem;font-weight:800;color:var(--adm-muted);margin-bottom:4px;">MANDATORY COMPLETION GATE</div>
              <strong>30.0 Verified Contact Hours &amp; &ge;75% Attendance</strong>
            </div>
            <div style="background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:10px 12px;font-size:0.88rem;margin-bottom:12px;">
              <div style="font-size:0.76rem;font-weight:800;color:var(--adm-muted);margin-bottom:4px;">OFFICIAL SIGNATORIES</div>
              <div><strong>Founder</strong> &bull; Plant Green Inertia</div>
              <div style="color:var(--adm-slate);"><strong>Director of Operations</strong> &bull; Governing Board</div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" onclick="showTab('certificates')">Open Certificates &amp; Gate &rarr;</button>
          </section>

          <section class="adm-panel">
            <div class="adm-panel-head">
              <h3>Platform Runtime Summary</h3>
              <span class="pill green">&bull; LIVE</span>
            </div>
            <div style="display:grid;gap:8px;font-size:0.88rem;">
              <div style="display:flex;justify-content:space-between;"><span style="color:var(--adm-muted);">Auth &amp; DB</span><strong>Supabase Auth + PostgreSQL</strong></div>
              <div style="display:flex;justify-content:space-between;"><span style="color:var(--adm-muted);">Payments Gateway</span><strong>Razorpay Checkout + HMAC</strong></div>
              <div style="display:flex;justify-content:space-between;"><span style="color:var(--adm-muted);">Audit Trail</span><strong>Admin Audit Logs Enabled</strong></div>
            </div>
          </section>
        </div>
      </div>

      <section class="adm-panel" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 18px;">
        <div style="font-size:0.9rem;color:var(--adm-slate);">
          All changes to assessment cutoffs, batch assignments, submissions, and certificates are automatically recorded in the audit log.
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          ${pillBadge('Production Ready', 'green')}
          <button type="submit" class="btn btn-green btn-sm">Save Platform Configuration</button>
        </div>
      </section>
    </form>`;
}

async function saveExamSettings() {
  const qCount = Number($('set-qcount')?.value || 25);
  const marksEach = Number($('set-marks')?.value || 4);
  try {
    await api('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({
        question_count: qCount,
        duration_seconds: Math.max(60, Number($('set-dur')?.value || 20) * 60),
        marks_per_question: marksEach,
        total_marks: qCount * marksEach,
        pass_mark: Number($('set-pass')?.value || 30),
        negative_marking: Number($('set-neg')?.value || 0),
        attempt_limit: Number($('set-limit')?.value || 1),
        coupon_valid_hours: Number($('set-coupon-hrs')?.value || 24),
        desktop_only: Boolean($('set-desktop-only')?.checked ?? true)
      })
    });
    showToast('Saved platform & assessment configuration.');
    await loadSettingsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function toggleDesktopOnlySetting(enabled) {
  try {
    await api('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({ desktop_only: Boolean(enabled) })
    });
    cacheSettings = { ...(cacheSettings || {}), desktop_only: Boolean(enabled) };
    showToast(`Desktop-only assessment enforcement turned ${enabled ? 'ON' : 'OFF'}.`);
    await loadAssessments();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function openBlockedDevicesModal() {
  let rows = cacheBlockedDevices;
  try {
    const fresh = await api('/api/admin/audit-logs?action=ASSESSMENT_DEVICE_BLOCKED');
    if (Array.isArray(fresh)) {
      cacheBlockedDeviceCount = fresh.length;
      rows = fresh.slice(0, 30).map(b => ({
        applicationId: b.details?.application_id || b.target_id || 'UNKNOWN',
        email: b.details?.email || b.admin_email || '',
        time: b.details?.time || b.created_at,
        userAgent: b.details?.user_agent || '',
        reason: b.details?.reason || 'device_not_allowed',
        endpoint: b.details?.endpoint || ''
      }));
      cacheBlockedDevices = rows;
    }
  } catch {}

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
      <div>
        <h3 style="margin:0;font-family:'Space Grotesk',sans-serif;">Blocked Mobile &amp; Tablet Attempts (${cacheBlockedDeviceCount})</h3>
        <div style="font-size:0.86rem;color:var(--adm-muted);">Assessment start/resume/submit requests rejected under Desktop-Only policy</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>
    <div class="table-wrap" style="max-height:420px;overflow:auto;">
      <table class="data-table">
        <thead>
          <tr>
            <th>Application ID</th>
            <th>Candidate</th>
            <th>Reason</th>
            <th>Time</th>
            <th>User-Agent</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(r => `
            <tr>
              <td><span class="adm-uid-chip">${escHtml(r.applicationId || '—')}</span></td>
              <td style="font-size:0.84rem;">${escHtml(r.email || '—')}</td>
              <td>${pillBadge(r.reason || 'blocked', 'yellow')}</td>
              <td style="font-size:0.82rem;white-space:nowrap;">${escHtml(r.time ? new Date(r.time).toLocaleString('en-IN') : '—')}</td>
              <td style="font-size:0.78rem;color:var(--adm-muted);max-width:260px;word-break:break-word;">${escHtml(r.userAgent || '—')}</td>
            </tr>`).join('') : emptyTableRow(5, 'No blocked mobile/tablet assessment attempts logged yet.')}
        </tbody>
      </table>
    </div>`);
}

function renderPaymentsTable() {
  const tbody = $('pay-tbody');
  if (!tbody) return;
  const q = ($('f-pay-q')?.value || '').trim().toLowerCase();
  const st = ($('f-pay-status')?.value || '').toLowerCase();

  const list = cachePayments.filter(p => {
    if (st && String(p.status || '').toLowerCase() !== st) return false;
    if (q) {
      const hay = [p.name, p.email, p.course, p.orderId, p.paymentId].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!list.length) {
    tbody.innerHTML = emptyTableRow(6, 'No payment orders found.');
    return;
  }

  tbody.innerHTML = list.map(p => `
    <tr>
      <td><strong>${escHtml(p.name || 'Candidate')}</strong><br><span style="font-size:0.86rem;color:var(--adm-muted);">${escHtml(p.email || '')}</span></td>
      <td>${escHtml(p.course || 'Winter Internship')}</td>
      <td><strong>${fmtRupees(p.amountRupees)}</strong></td>
      <td>
        ${pillBadge(p.status || 'created')}
        ${String(p.orderId || '').startsWith('manual_gpay_') ? '<span class="pill green" style="margin-left:4px;">GPay Direct</span>' : ''}
        ${String(p.orderId || '').startsWith('manual_cash_') ? '<span class="pill blue" style="margin-left:4px;">Cash</span>' : ''}
        ${p.isTest ? `<span class="pill blue" style="margin-left:4px;">Test &bull; ${escHtml(p.couponCode || 'PGITEST1')}</span>` : ''}
      </td>
      <td style="font-family:'JetBrains Mono',monospace;font-size:0.86rem;">
        <div>Order: ${escHtml(p.orderId || '—')}</div>
        ${p.paymentId ? `<div style="color:var(--adm-green);">Pay: ${escHtml(p.paymentId)}</div>` : ''}
      </td>
      <td style="font-size:0.88rem;color:var(--adm-slate);">${fmtDate(p.paidAt || p.created, true)}</td>
    </tr>`).join('');
}

function renderCouponsTable() {
  const tbody = $('coup-tbody');
  if (!tbody) return;
  const q = ($('f-coup-q')?.value || '').trim().toLowerCase();
  const st = ($('f-coup-status')?.value || '').toLowerCase();

  const list = cacheCoupons.map((c, idx) => ({ c, idx })).filter(({ c }) => {
    if (st) {
      const cSt = String(c.status || '').toLowerCase();
      if (st === 'used' && cSt !== 'used' && cSt !== 'redeemed') return false;
      if (st !== 'used' && cSt !== st) return false;
    }
    if (q) {
      const hay = [c.code, c.email, c.name, c.holderEmail].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!list.length) {
    tbody.innerHTML = emptyTableRow(5, 'No scholarship coupons found.');
    return;
  }

  tbody.innerHTML = list.map(({ c, idx }) => {
    const disc = Number(c.discount ?? c.discount_percent ?? 90);
    const fixedPaise = Number(c.fixedPayablePaise ?? c.fixed_payable_paise);
    let fee = '';
    if (Number.isFinite(fixedPaise)) {
      if (fixedPaise === 0) fee = '₹0 Free Fellowship';
      else if (fixedPaise === 100) fee = '₹1 Test Voucher';
      else fee = `₹${Math.round(fixedPaise / 100)} (${disc}% Off)`;
    } else {
      fee = c.isTest || disc >= 99
        ? '₹1 Test Voucher'
        : (disc <= 88 ? '₹1,199 (88% Off)' : '₹999 (90% Off)');
    }

    const exp = c.expires || c.expires_at;
    const maxUses = c.maxUses !== undefined && c.maxUses !== null ? Number(c.maxUses) : null;
    const timesUsed = Number(c.timesUsed ?? c.times_used ?? 0);
    let usageBadge = '';
    if (c.isReusable || c.isTest || maxUses === null || maxUses === 0) {
      usageBadge = `<div style="margin-top:3px;">${pillBadge(timesUsed > 0 ? `${timesUsed} used · Reusable` : 'Reusable', 'blue')}</div>`;
    } else if (maxUses > 1) {
      const isFull = timesUsed >= maxUses;
      usageBadge = `<div style="margin-top:3px;">${pillBadge(`${timesUsed} / ${maxUses} Used`, isFull ? 'yellow' : 'blue')}</div>`;
    }

    const isCustomOrTest = c.isTest || !c.user_id;

    return `
      <tr>
        <td>
          <strong style="font-family:'JetBrains Mono',monospace;color:var(--adm-green);font-size:0.92rem;">${escHtml(c.code)}</strong>
          ${usageBadge}
        </td>
        <td>
          <strong>${escHtml(c.name || c.holderName || 'Open Voucher')}</strong><br>
          <span style="font-size:0.86rem;color:var(--adm-muted);">${escHtml(c.email || c.holderEmail || 'Any Member')}</span>
        </td>
        <td>${pillBadge(fee, c.isTest ? 'yellow' : 'blue')}</td>
        <td>${pillBadge(c.status || 'active')}<br><span style="font-size:0.84rem;color:var(--adm-muted);">${exp ? 'Exp: ' + fmtDate(exp, true) : 'No fixed expiry'}</span></td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="couponAction(${idx}, 'reissue')">+24h</button>
            ${c.isTest ? `<button type="button" class="btn btn-outline btn-sm" onclick="couponAction(${idx}, 'toggle')">${c.status === 'active' ? 'Disable' : 'Enable'}</button>` : ''}
            <button type="button" class="btn btn-danger btn-sm" onclick="couponAction(${idx}, 'revoke')">Revoke</button>
            ${isCustomOrTest ? `<button type="button" class="btn btn-danger btn-sm" onclick="deleteCoupon(${idx})">Delete</button>` : ''}
          </div>
        </td>
      </tr>`;
  }).join('');
}

function openCreateCouponModal() {
  const randCode = 'WIN-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <span class="adm-hero-pill">VOUCHER MANAGEMENT</span>
        <h3 style="margin:4px 0 0;font-family:'Space Grotesk',sans-serif;font-size:1.18rem;">Create Scholarship Coupon</h3>
        <p style="margin:2px 0 0;font-size:0.84rem;color:var(--adm-muted);">Generate a promotional voucher with custom payable fee, member limit, and expiration.</p>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
    </div>

    <form id="create-coupon-form" onsubmit="event.preventDefault(); submitCreateCoupon();">
      <!-- 1. Coupon Code -->
      <div class="f-group" style="margin-bottom:14px;">
        <label for="cpn-code" style="display:flex;justify-content:space-between;align-items:center;font-weight:600;font-size:0.86rem;margin-bottom:5px;">
          <span>Coupon Code <strong style="color:var(--adm-red);">*</strong></span>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;display:inline-flex;align-items:center;gap:4px;" onclick="$('cpn-code').value='WIN-'+Math.random().toString(36).substring(2,8).toUpperCase(); updateCouponPreview();"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg> Generate Code</button>
        </label>
        <input id="cpn-code" class="f-ctrl" type="text" value="${randCode}" required style="font-family:'JetBrains Mono',monospace;font-weight:700;text-transform:uppercase;letter-spacing:1px;" oninput="this.value=this.value.toUpperCase(); updateCouponPreview();">
        <small style="color:var(--adm-muted);font-size:0.76rem;">Unique code candidates enter at checkout (e.g. WIN-XXXXXX or custom code like WINTER50)</small>
      </div>

      <!-- 2. Pay / Discount Amount -->
      <div class="f-group" style="margin-bottom:14px;background:#F8FAFC;border:1px solid var(--adm-line);border-radius:10px;padding:12px;">
        <label style="font-weight:700;font-size:0.88rem;color:var(--adm-navy);display:block;margin-bottom:8px;">How much should the candidate pay / discount?</label>
        <div style="display:flex;gap:16px;margin-bottom:10px;">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.84rem;font-weight:600;cursor:pointer;">
            <input type="radio" name="cpn-price-mode" value="fixed" checked onchange="toggleCouponPricingMode()">
            Fixed Fee to Pay (₹)
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.84rem;font-weight:600;cursor:pointer;">
            <input type="radio" name="cpn-price-mode" value="discount" onchange="toggleCouponPricingMode()">
            Discount Percentage (%)
          </label>
        </div>

        <div id="cpn-fixed-wrap">
          <div style="display:flex;gap:8px;align-items:center;">
            <span style="font-weight:700;font-size:1.1rem;color:var(--adm-navy);">₹</span>
            <input id="cpn-amount" class="f-ctrl" type="number" min="0" max="9999" step="1" value="999" style="font-size:1rem;font-weight:700;" oninput="updateCouponPreview()">
          </div>
          <!-- Quick Presets -->
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-amount').value=999; updateCouponPreview();">₹999 (90% Off)</button>
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-amount').value=499; updateCouponPreview();">₹499 (95% Off)</button>
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-amount').value=1199; updateCouponPreview();">₹1,199 (88% Off)</button>
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-amount').value=0; updateCouponPreview();">₹0 (Free Fellowship)</button>
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-amount').value=1; updateCouponPreview();">₹1 (Test)</button>
          </div>
        </div>

        <div id="cpn-discount-wrap" class="hidden">
          <div style="display:flex;gap:8px;align-items:center;">
            <input id="cpn-percent" class="f-ctrl" type="number" min="1" max="100" step="1" value="90" style="font-size:1rem;font-weight:700;" oninput="updateCouponPreview()">
            <span style="font-weight:700;font-size:1.1rem;color:var(--adm-navy);">%</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-percent').value=90; updateCouponPreview();">90% (Pay ₹999)</button>
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-percent').value=88; updateCouponPreview();">88% (Pay ₹1,199)</button>
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-percent').value=50; updateCouponPreview();">50% Half Fee</button>
            <button type="button" class="btn btn-outline btn-sm" style="font-size:0.75rem;padding:3px 8px;" onclick="$('cpn-percent').value=100; updateCouponPreview();">100% Full Grant</button>
          </div>
        </div>

        <!-- Live Calculation Preview -->
        <div id="cpn-calc-preview" style="margin-top:10px;padding:8px 12px;background:#fff;border:1px dashed var(--adm-green);border-radius:8px;font-size:0.84rem;color:var(--adm-green);font-weight:700;">
          Candidate will pay: ₹999 · Platform Subsidy: ₹9,000 (90% OFF)
        </div>
      </div>

      <!-- 3. Usage Limit: How much member use the coupon -->
      <div class="f-group" style="margin-bottom:14px;">
        <label style="font-weight:600;font-size:0.86rem;display:block;margin-bottom:5px;">How many members can use this coupon?</label>
        <div style="display:flex;gap:14px;align-items:center;margin-bottom:8px;flex-wrap:wrap;">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.84rem;cursor:pointer;">
            <input type="radio" name="cpn-usage-type" value="single" checked onchange="toggleCouponUsageType()">
            1 Member (Single Use)
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.84rem;cursor:pointer;">
            <input type="radio" name="cpn-usage-type" value="limit" onchange="toggleCouponUsageType()">
            Multiple Members (Set Limit)
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.84rem;cursor:pointer;">
            <input type="radio" name="cpn-usage-type" value="unlimited" onchange="toggleCouponUsageType()">
            Unlimited Members (Reusable)
          </label>
        </div>

        <div id="cpn-limit-wrap" class="hidden" style="margin-top:6px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <input id="cpn-max-uses" class="f-ctrl" type="number" min="2" max="10000" value="10" style="max-width:140px;font-weight:700;">
            <span style="font-size:0.84rem;color:var(--adm-muted);">members can redeem this code</span>
          </div>
        </div>
      </div>

      <!-- 4. Expiry: When does it expire? -->
      <div class="f-group" style="margin-bottom:14px;">
        <label for="cpn-expiry-preset" style="font-weight:600;font-size:0.86rem;display:block;margin-bottom:5px;">When does this coupon expire?</label>
        <select id="cpn-expiry-preset" class="f-ctrl" onchange="toggleCouponExpiryCustom(this.value)">
          <option value="24" selected>24 Hours (1 Day — Standard)</option>
          <option value="48">48 Hours (2 Days)</option>
          <option value="72">72 Hours (3 Days)</option>
          <option value="168">7 Days (1 Week)</option>
          <option value="720">30 Days (1 Month)</option>
          <option value="custom">Custom Date &amp; Time...</option>
          <option value="never">No Expiration (Never Expire)</option>
        </select>
        <div id="cpn-custom-expiry-wrap" class="hidden" style="margin-top:8px;">
          <input id="cpn-custom-expiry" class="f-ctrl" type="datetime-local">
        </div>
      </div>

      <!-- 5. Specific Candidate Binding (Optional) -->
      <div class="f-group" style="margin-bottom:16px;">
        <label for="cpn-student-email" style="font-weight:600;font-size:0.86rem;display:block;margin-bottom:5px;">
          Restrict to Candidate Email <span style="font-weight:400;color:var(--adm-muted);">(Optional)</span>
        </label>
        <input id="cpn-student-email" class="f-ctrl" type="email" placeholder="Leave empty for anyone to use, or enter candidate@email.com">
      </div>

      <!-- Actions -->
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;border-top:1px solid var(--adm-line);padding-top:14px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" id="btn-save-coupon" class="btn btn-green" style="font-weight:700;">Create &amp; Activate Coupon</button>
      </div>
    </form>
  `);
  updateCouponPreview();
}

function toggleCouponPricingMode() {
  const mode = document.querySelector('input[name="cpn-price-mode"]:checked')?.value || 'fixed';
  const fixedWrap = $('cpn-fixed-wrap');
  const discWrap = $('cpn-discount-wrap');
  if (fixedWrap && discWrap) {
    fixedWrap.classList.toggle('hidden', mode !== 'fixed');
    discWrap.classList.toggle('hidden', mode !== 'discount');
  }
  updateCouponPreview();
}

function toggleCouponUsageType() {
  const type = document.querySelector('input[name="cpn-usage-type"]:checked')?.value || 'single';
  const limitWrap = $('cpn-limit-wrap');
  if (limitWrap) {
    limitWrap.classList.toggle('hidden', type !== 'limit');
  }
}

function toggleCouponExpiryCustom(val) {
  const customWrap = $('cpn-custom-expiry-wrap');
  if (customWrap) {
    customWrap.classList.toggle('hidden', val !== 'custom');
  }
}

function updateCouponPreview() {
  const preview = $('cpn-calc-preview');
  if (!preview) return;
  const mode = document.querySelector('input[name="cpn-price-mode"]:checked')?.value || 'fixed';
  const basePrice = 9999;
  let payRupees = 999;
  let discPct = 90;

  if (mode === 'fixed') {
    payRupees = Math.max(0, Number($('cpn-amount')?.value ?? 999));
    discPct = Math.max(0, Math.min(100, Math.round((1 - payRupees / basePrice) * 100)));
  } else {
    discPct = Math.max(0, Math.min(100, Number($('cpn-percent')?.value ?? 90)));
    payRupees = Math.max(0, Math.round(basePrice * (1 - discPct / 100)));
  }

  const subsidyRupees = Math.max(0, basePrice - payRupees);
  preview.innerHTML = `Candidate will pay: <strong>₹${payRupees.toLocaleString('en-IN')}</strong> · Platform Subsidy: ₹${subsidyRupees.toLocaleString('en-IN')} (<strong>${discPct}% OFF</strong>)`;
}

async function submitCreateCoupon() {
  const code = String($('cpn-code')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code) {
    showToast('Please enter or generate a coupon code.', true);
    return;
  }

  const mode = document.querySelector('input[name="cpn-price-mode"]:checked')?.value || 'fixed';
  const amountRupees = mode === 'fixed' ? Number($('cpn-amount')?.value ?? 999) : undefined;
  const discountPercent = mode === 'discount' ? Number($('cpn-percent')?.value ?? 90) : undefined;

  const usageType = document.querySelector('input[name="cpn-usage-type"]:checked')?.value || 'single';
  let maxUses = 1;
  let unlimited = false;
  if (usageType === 'unlimited') {
    unlimited = true;
    maxUses = null;
  } else if (usageType === 'limit') {
    maxUses = Math.max(2, parseInt($('cpn-max-uses')?.value || '10', 10));
  } else {
    maxUses = 1;
  }

  const expiryPreset = $('cpn-expiry-preset')?.value || '24';
  let expiresInHours = 24;
  let expiresAt = null;
  let neverExpires = false;

  if (expiryPreset === 'never') {
    neverExpires = true;
  } else if (expiryPreset === 'custom') {
    const customVal = $('cpn-custom-expiry')?.value;
    if (!customVal) {
      showToast('Please select a custom expiration date and time.', true);
      return;
    }
    expiresAt = new Date(customVal).toISOString();
  } else {
    expiresInHours = Number(expiryPreset) || 24;
  }

  const studentEmail = ($('cpn-student-email')?.value || '').trim().toLowerCase() || null;

  const btn = $('btn-save-coupon');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Creating Coupon…';
  }

  try {
    const res = await api('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({
        code,
        pricingType: mode,
        amountRupees,
        discountPercent,
        maxUses,
        unlimited,
        expiresInHours,
        expiresAt,
        neverExpires,
        studentEmail
      })
    });

    closeModal();
    showToast(`Coupon ${res.coupon?.code || code} created and active!`);
    await loadSettingsView();
  } catch (err) {
    showToast(err.message || 'Failed to create coupon.', true);
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Create & Activate Coupon';
    }
  }
}

async function couponAction(idx, action) {
  const c = cacheCoupons[idx];
  if (!c?.code) return;
  try {
    await api(`/api/admin/coupons/${encodeURIComponent(c.code)}/${action}`, {
      method: 'POST',
      body: JSON.stringify(action === 'reissue' ? { hours: 24 } : {})
    });
    showToast(`Coupon ${c.code}: ${action} applied.`);
    await loadSettingsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function deleteCoupon(idx) {
  const c = cacheCoupons[idx];
  if (!c?.code || !confirm(`Delete coupon ${c.code}?`)) return;
  try {
    await api(`/api/admin/coupons/${encodeURIComponent(c.code)}`, { method: 'DELETE' });
    showToast(`Deleted coupon ${c.code}.`);
    await loadSettingsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderAuditRows(logs) {
  if (!Array.isArray(logs) || !logs.length) {
    return emptyTableRow(5, 'No matching audit records found.');
  }
  return logs.map(l => `
    <tr>
      <td style="font-size:0.88rem;white-space:nowrap;">${fmtDate(l.created_at, true)}</td>
      <td style="font-size:0.88rem;">${escHtml(l.admin_email || l.actor_email || 'admin')}</td>
      <td>${pillBadge(l.action || 'EVENT', 'blue')}</td>
      <td style="font-family:'JetBrains Mono',monospace;font-size:0.84rem;">${escHtml(l.target_type || '')} ${l.target_id ? ': ' + escHtml(l.target_id) : ''}</td>
      <td style="font-family:'JetBrains Mono',monospace;font-size:0.84rem;color:var(--adm-slate);max-width:340px;word-break:break-word;">${escHtml(l.details ? JSON.stringify(l.details) : '—')}</td>
    </tr>`).join('');
}

async function filterAuditLogs() {
  const q = ($('audit-q')?.value || '').trim();
  const action = ($('audit-action')?.value || '').trim();
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (action) params.set('action', action);
  try {
    const qs = params.toString();
    const logs = await api('/api/admin/audit-logs' + (qs ? '?' + qs : ''));
    const tbody = $('audit-tbody');
    if (tbody) tbody.innerHTML = renderAuditRows(logs);
  } catch (err) {
    showToast(err.message, true);
  }
}

let cacheAttendanceLogs = [];

async function loadAttendanceView() {
  const logs = await api('/api/admin/attendance').catch(() => []);
  cacheAttendanceLogs = Array.isArray(logs) ? logs : [];

  const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const todayLogs = cacheAttendanceLogs.filter(r => String(r.date || '').slice(0, 10) === todayIst);
  const activeNow = todayLogs.filter(r => r.check_in && !r.check_out).length;
  const completed3hToday = todayLogs.filter(r => Number(r.hours_logged || 0) >= 3.0).length;

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">DAILY ATTENDANCE LOGS</span>
          <span class="adm-sync-note">&bull; Check-In &amp; Check-Out Review (Max 3h/Day)</span>
        </div>
        <h2>Attendance &amp; Check-In Review</h2>
        <p>Review student portal check-in/check-out timestamps, active sessions, and daily 3-hour certificate progress.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="loadAttendanceView()">Refresh Logs</button>
      </div>
    </div>

    <div class="kpi-grid">
      ${kpiCard('CHECKED IN TODAY', String(todayLogs.length), `Date: ${todayIst} (IST)`, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/></svg>', 'blue')}
      ${kpiCard('ACTIVE SESSIONS NOW', String(activeNow), 'Checked in, awaiting check-out', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>', 'green')}
      ${kpiCard('COMPLETED 3H TODAY', String(completed3hToday), 'Full 3.0h daily cap reached', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>', 'green')}
      ${kpiCard('TOTAL ATTENDANCE LOGS', String(cacheAttendanceLogs.length), 'Across all cohort days', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>', 'blue')}
    </div>

    <div class="filter-bar">
      <input id="f-att-q" class="f-ctrl" type="search" placeholder="Search Student ID (PGI-S26-...), name, or email..." oninput="renderAttendanceReviewTable()">
      <input id="f-att-date" class="f-ctrl" type="date" onchange="renderAttendanceReviewTable()" title="Filter by Date">
      <button type="button" class="btn btn-outline btn-sm" onclick="const d=$('f-att-date'); if(d){d.value='${todayIst}'; renderAttendanceReviewTable();}">Today</button>
      <button type="button" class="btn btn-outline btn-sm" onclick="const d=$('f-att-date'); if(d){d.value=''; renderAttendanceReviewTable();}">All Dates</button>
      <select id="f-att-mode" class="f-ctrl" onchange="renderAttendanceReviewTable()">
        <option value="">All Modes</option>
        <option value="Online">Online</option>
        <option value="Offline">Offline</option>
      </select>
      <select id="f-att-state" class="f-ctrl" onchange="renderAttendanceReviewTable()">
        <option value="">All Sessions</option>
        <option value="active">Active Now (Checked In)</option>
        <option value="checked_out">Checked Out</option>
        <option value="completed3h">Completed 3.0 hrs</option>
      </select>
      <select id="f-att-source" class="f-ctrl" onchange="renderAttendanceReviewTable()">
        <option value="">All Sources</option>
        <option value="portal_checkin">Portal Check-In/Out</option>
        <option value="admin_console">Admin Console</option>
      </select>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Student ID &amp; Name</th>
            <th>Date &amp; Mode</th>
            <th>Check-In Time</th>
            <th>Check-Out Time</th>
            <th>Hours Logged</th>
            <th>Source &amp; Status</th>
          </tr>
        </thead>
        <tbody id="att-review-tbody"></tbody>
      </table>
    </div>`;

  renderAttendanceReviewTable();
}

function renderAttendanceReviewTable() {
  const tbody = $('att-review-tbody');
  if (!tbody) return;
  const q = ($('f-att-q')?.value || '').trim().toLowerCase();
  const dt = $('f-att-date')?.value || '';
  const mode = ($('f-att-mode')?.value || '').toLowerCase();
  const state = $('f-att-state')?.value || '';
  const source = $('f-att-source')?.value || '';

  const fmtTimeIst = iso => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const rows = cacheAttendanceLogs.filter(r => {
    if (dt && String(r.date || '').slice(0, 10) !== dt) return false;
    if (mode && String(r.mode || '').toLowerCase() !== mode) return false;
    if (source && String(r.verification_method || '') !== source) return false;
    const isActive = Boolean(r.check_in && !r.check_out);
    const hrs = Number(r.hours_logged || 0);
    if (state === 'active' && !isActive) return false;
    if (state === 'checked_out' && !r.check_out) return false;
    if (state === 'completed3h' && hrs < 3.0) return false;
    if (q) {
      const hay = [r.student_id, r.studentName, r.email, r.session_title, r.remarks].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!rows.length) {
    tbody.innerHTML = emptyTableRow(6, 'No attendance check-in/check-out records match the current filters.');
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const isActive = Boolean(r.check_in && !r.check_out);
    const hrs = Number(r.hours_logged || 0);
    const srcLabel = r.verification_method === 'portal_checkin' ? 'Portal Check-In' : (r.verification_method === 'admin_console' ? 'Admin Console' : (r.verification_method || 'Log'));
    return `
      <tr>
        <td>
          <span class="adm-uid-chip">${escHtml(r.student_id || '—')}</span>
          <div style="font-weight:700;color:var(--adm-navy);margin-top:4px;">${escHtml(r.studentName || 'Student')}</div>
          ${r.email ? `<div style="font-size:0.82rem;color:var(--adm-muted);">${escHtml(r.email)}</div>` : ''}
        </td>
        <td>
          <div style="font-weight:700;color:var(--adm-navy);">${escHtml(String(r.date || '').slice(0, 10))}</div>
          <div style="font-size:0.82rem;color:var(--adm-muted);margin-top:2px;">Day ${escHtml(r.day_number || 1)} &bull; ${escHtml(r.mode || 'Online')}</div>
        </td>
        <td style="font-family:'JetBrains Mono',monospace;font-size:0.88rem;">${escHtml(fmtTimeIst(r.check_in))}</td>
        <td style="font-family:'JetBrains Mono',monospace;font-size:0.88rem;">
          ${isActive ? '<span class="pill blue">Active Now</span>' : escHtml(fmtTimeIst(r.check_out))}
        </td>
        <td>
          <strong style="font-family:'JetBrains Mono',monospace;color:${hrs >= 3.0 ? 'var(--adm-green)' : 'var(--adm-navy)'};">${hrs.toFixed(1)} / 3.0 hrs</strong>
          ${hrs >= 3.0 ? '<div><span class="pill green" style="font-size:0.72rem;margin-top:3px;">3h Complete</span></div>' : ''}
        </td>
        <td>
          ${pillBadge(r.status || 'present')}
          <div style="font-size:0.78rem;color:var(--adm-muted);margin-top:4px;">${escHtml(srcLabel)}</div>
        </td>
      </tr>`;
  }).join('');
}

let cacheStudentFeedbacks = [];

async function loadFeedbackView() {
  const list = await api('/api/admin/feedback').catch(() => []);
  cacheStudentFeedbacks = Array.isArray(list) ? list : [];

  const total = cacheStudentFeedbacks.length;
  const avg = total
    ? (cacheStudentFeedbacks.reduce((s, r) => s + Number(r.rating || 0), 0) / total).toFixed(1)
    : '0.0';
  const fiveStars = cacheStudentFeedbacks.filter(r => Number(r.rating) === 5).length;

  $('admin-view').innerHTML = `
    <div class="adm-stu-hero">
      <div>
        <div>
          <span class="adm-hero-pill">STUDENT REVIEWS</span>
          <span class="adm-sync-note">&bull; Live Portal Feedback</span>
        </div>
        <h2>Student Feedback &amp; Star Ratings</h2>
        <p>Reviews submitted from the Student Portal floating feedback button.</p>
      </div>
      <div class="adm-hero-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="loadFeedbackView()">Refresh Feedback</button>
      </div>
    </div>

    <div class="kpi-grid">
      ${kpiCard('TOTAL FEEDBACKS', String(total), 'Submitted by students', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', 'blue')}
      ${kpiCard('AVERAGE RATING', `${avg} / 5`, 'Across all student reviews', '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FACC15" stroke="#FACC15" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>', 'green')}
      ${kpiCard('5-STAR REVIEWS', String(fiveStars), 'Top rated experiences', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>', 'green')}
    </div>

    <div class="filter-bar">
      <input id="f-fb-q" class="f-ctrl" type="search" placeholder="Search student name, domain, mobile number, or review..." oninput="renderFeedbackTable()">
      <select id="f-fb-rating" class="f-ctrl" onchange="renderFeedbackTable()">
        <option value="">All Star Ratings</option>
        <option value="5">5 Stars</option>
        <option value="4">4 Stars</option>
        <option value="3">3 Stars</option>
        <option value="2">2 Stars</option>
        <option value="1">1 Star</option>
      </select>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Student Name &amp; ID</th>
            <th>Domain</th>
            <th>Mobile Number</th>
            <th>Star Rating</th>
            <th>Feedback</th>
            <th>Submitted</th>
          </tr>
        </thead>
        <tbody id="fb-tbody"></tbody>
      </table>
    </div>`;

  renderFeedbackTable();
}

function renderFeedbackTable() {
  const tbody = $('fb-tbody');
  if (!tbody) return;
  const q = ($('f-fb-q')?.value || '').trim().toLowerCase();
  const ratingFilter = $('f-fb-rating')?.value || '';

  const rows = cacheStudentFeedbacks.filter(r => {
    if (ratingFilter && String(r.rating) !== ratingFilter) return false;
    if (q) {
      const hay = [r.name, r.studentId, r.domainName, r.phone, r.message].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!rows.length) {
    tbody.innerHTML = emptyTableRow(6, 'No student feedback submitted yet.');
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const stars = Math.max(1, Math.min(5, Number(r.rating || 5)));
    const starHtml = `<span style="color:#EAB308;font-size:1rem;letter-spacing:1px;">${'★'.repeat(stars)}</span><span style="color:#CBD5E1;font-size:1rem;">${'★'.repeat(5 - stars)}</span> <strong style="font-size:0.84rem;color:var(--adm-navy);">(${stars}/5)</strong>`;
    return `
      <tr>
        <td>
          <div style="font-weight:700;color:var(--adm-navy);">${escHtml(r.name || 'Student')}</div>
          <span class="adm-uid-chip" style="margin-top:4px;display:inline-block;">${escHtml(r.studentId || '—')}</span>
        </td>
        <td>
          <div style="font-weight:600;color:var(--adm-navy);">${escHtml(r.domainName || '—')}</div>
          <div style="font-size:0.8rem;color:var(--adm-muted);">${escHtml(r.mode || 'Online')}</div>
        </td>
        <td style="font-family:'JetBrains Mono',monospace;font-size:0.88rem;">${escHtml(r.phone || '—')}</td>
        <td style="white-space:nowrap;">${starHtml}</td>
        <td style="max-width:340px;font-size:0.88rem;color:var(--adm-slate);">${escHtml(r.message || '')}</td>
        <td style="font-size:0.84rem;color:var(--adm-muted);">${fmtDate(r.createdAt, true)}</td>
      </tr>`;
  }).join('');
}

// ----------------------------------------------------------------------------
// Global Event Bindings & Boot
// ----------------------------------------------------------------------------
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    toggleAdminDrawer(false);
  }
});

document.addEventListener('DOMContentLoaded', initAuth);
