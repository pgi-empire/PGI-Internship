import crypto from 'node:crypto';

// In-memory message store (persisted in DB table public.cohort_messages when available)
export const sharedMessages = [
  {
    id: 'msg_welcome_community',
    channel: 'community',
    recipientId: null,
    recipientName: null,
    senderId: 'admin_sys',
    senderName: 'Program Coordinator',
    senderRole: 'admin',
    studentId: null,
    trackTitle: 'Winter Cohort 2026',
    content: 'Welcome to the Winter Internship Cohort Community! Use this channel to connect with fellow interns across all 13 technical and non-technical tracks, discuss projects, and collaborate. For private assistance or queries, switch to Private Admin Chat anytime.',
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString()
  }
];

export function registerMessagesRoutes(app, { db, auth, wrap, fail, portalAuth, loadStudentContext }) {

  // Sync with DB on startup if table exists
  (async () => {
    try {
      const { data, error } = await db.from('cohort_messages').select('*').order('created_at', { ascending: true }).limit(500);
      if (!error && Array.isArray(data) && data.length) {
        data.forEach(m => {
          if (!sharedMessages.find(sm => sm.id === m.id)) {
            sharedMessages.push({
              id: m.id,
              channel: m.channel,
              recipientId: m.recipient_id,
              recipientName: m.recipient_name,
              senderId: m.sender_id,
              senderName: m.sender_name,
              senderRole: m.sender_role,
              studentId: m.student_id,
              trackTitle: m.track_title,
              content: m.content,
              createdAt: m.created_at
            });
          }
        });
        sharedMessages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      }
    } catch {}
  })();

  // ===================================================================
  // 1. STUDENT MESSAGING ENDPOINTS
  // ===================================================================

  // GET /api/student/messages?channel=community|direct
  app.get('/api/student/messages', auth, portalAuth, wrap(async (req, res) => {
    const channel = req.query.channel === 'direct' ? 'direct' : 'community';
    const ctx = await loadStudentContext(req);
    const uid = String(req.user.id);
    const sid = String(ctx.studentId || '').toUpperCase();

    let list = [];
    if (channel === 'community') {
      list = sharedMessages.filter(m => m.channel === 'community');
    } else {
      // Direct 1-on-1 private messages between this student and admin
      list = sharedMessages.filter(m => {
        if (m.channel !== 'direct') return false;
        const sMatch = String(m.senderId) === uid || (m.studentId && String(m.studentId).toUpperCase() === sid);
        const rMatch = String(m.recipientId) === uid || (m.recipientId && String(m.recipientId).toUpperCase() === sid);
        return sMatch || rMatch;
      });
    }

    res.json({
      ok: true,
      channel,
      studentId: ctx.studentId,
      studentName: ctx.profile?.full_name || 'Intern',
      messages: list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    });
  }));

  // POST /api/student/messages
  app.post('/api/student/messages', auth, portalAuth, wrap(async (req, res) => {
    const { content, channel: rawChannel } = req.body || {};
    const text = String(content || '').trim();
    if (!text) throw fail(400, 'Message text cannot be empty');
    if (text.length > 2000) throw fail(400, 'Message is too long (maximum 2,000 characters)');

    const channel = rawChannel === 'direct' ? 'direct' : 'community';
    const ctx = await loadStudentContext(req);
    const uid = String(req.user.id);
    const sid = ctx.studentId || null;
    const name = ctx.profile?.full_name || 'Intern';
    const track = ctx.paidTrack?.title || 'Winter Internship Track';
    const nowIso = new Date().toISOString();
    const msgId = 'msg_' + crypto.randomUUID();

    const newMsg = {
      id: msgId,
      channel,
      recipientId: channel === 'direct' ? 'admin' : null,
      recipientName: channel === 'direct' ? 'System Administrator' : null,
      senderId: uid,
      senderName: name,
      senderRole: 'student',
      studentId: sid,
      trackTitle: track,
      content: text,
      createdAt: nowIso
    };

    sharedMessages.push(newMsg);

    // Persist to DB table if available
    try {
      await db.from('cohort_messages').insert({
        id: msgId,
        channel,
        recipient_id: newMsg.recipientId,
        recipient_name: newMsg.recipientName,
        sender_id: uid,
        sender_name: name,
        sender_role: 'student',
        student_id: sid,
        track_title: track,
        content: text,
        created_at: nowIso
      });
    } catch {}

    res.json({ ok: true, message: newMsg });
  }));

  // ===================================================================
  // 2. ADMIN MESSAGING ENDPOINTS
  // ===================================================================

  // Middleware ensuring caller is an admin
  const adminAuth = async (req, _res, next) => {
    try {
      if (!req.user) return next(fail(401, 'Unauthorized'));
      const { data: prof } = await db.from('profiles').select('role').eq('id', req.user.id).maybeSingle();
      const isAdm = prof?.role === 'admin' || req.user.user_metadata?.role === 'admin' || req.user.app_metadata?.role === 'admin';
      if (!isAdm) return next(fail(403, 'Forbidden: Administrator privileges required'));
      next();
    } catch (e) {
      next(e);
    }
  };

  // GET /api/admin/messages/threads - Returns all private threads with students
  app.get('/api/admin/messages/threads', auth, adminAuth, wrap(async (req, res) => {
    // 1. Gather all enrolled students to list in direct messaging
    let students = [];
    try {
      const [enrsRes, appsRes] = await Promise.all([
        db.from('enrollments')
          .select('user_id, student_id, mode, courses(title), profiles(full_name, phone)')
          .order('enrolled_at', { ascending: false }),
        db.from('internship_applications')
          .select('application_id, full_name, phone, domain_name, mode')
      ]);

      const appMap = new Map();
      if (Array.isArray(appsRes.data)) {
        appsRes.data.forEach(a => {
          if (a.application_id) appMap.set(String(a.application_id).toUpperCase(), a);
        });
      }

      if (Array.isArray(enrsRes.data)) {
        students = enrsRes.data.map(e => {
          const sid = e.student_id ? String(e.student_id).toUpperCase() : '';
          const appInfo = sid ? appMap.get(sid) : null;
          return {
            userId: e.user_id,
            studentId: e.student_id,
            fullName: e.profiles?.full_name || appInfo?.full_name || 'Enrolled Fellow',
            phone: e.profiles?.phone || appInfo?.phone || '',
            courseTitle: e.courses?.title || appInfo?.domain_name || 'Winter Internship',
            mode: e.mode || appInfo?.mode || 'Offline'
          };
        });
      }
    } catch (err) {
      console.error('Error fetching threads:', err);
    }

    // 2. Map direct messages by student
    const threadMap = new Map();

    // Initialize with enrolled students
    students.forEach(s => {
      const key = String(s.studentId || s.userId).toUpperCase();
      threadMap.set(key, {
        userId: s.userId,
        studentId: s.studentId,
        studentName: s.fullName,
        courseTitle: s.courseTitle,
        mode: s.mode,
        lastMessage: null,
        lastMessageAt: null,
        totalMessages: 0
      });
    });

    // Populate with messages from sharedMessages
    sharedMessages.filter(m => m.channel === 'direct').forEach(m => {
      const targetKey = m.senderRole === 'student'
        ? String(m.studentId || m.senderId).toUpperCase()
        : String(m.recipientId).toUpperCase();

      if (!threadMap.has(targetKey)) {
        threadMap.set(targetKey, {
          userId: m.senderRole === 'student' ? m.senderId : m.recipientId,
          studentId: m.studentId || targetKey,
          studentName: m.senderRole === 'student' ? m.senderName : (m.recipientName || targetKey),
          courseTitle: m.trackTitle || 'Winter Internship',
          mode: 'Offline',
          lastMessage: null,
          lastMessageAt: null,
          totalMessages: 0
        });
      }

      const t = threadMap.get(targetKey);
      t.totalMessages++;
      if (!t.lastMessageAt || new Date(m.createdAt) > new Date(t.lastMessageAt)) {
        t.lastMessage = m.content;
        t.lastMessageAt = m.createdAt;
        t.lastSenderRole = m.senderRole;
      }
    });

    const threads = Array.from(threadMap.values()).sort((a, b) => {
      if (a.lastMessageAt && b.lastMessageAt) return new Date(b.lastMessageAt) - new Date(a.lastMessageAt);
      if (a.lastMessageAt) return -1;
      if (b.lastMessageAt) return 1;
      return (a.studentName || '').localeCompare(b.studentName || '');
    });

    res.json({ ok: true, threads });
  }));

  // GET /api/admin/messages?channel=community|direct&studentId=...
  app.get('/api/admin/messages', auth, adminAuth, wrap(async (req, res) => {
    const channel = req.query.channel === 'direct' ? 'direct' : 'community';
    const targetStudentId = String(req.query.studentId || req.query.userId || '').trim().toUpperCase();

    let list = [];
    if (channel === 'community') {
      list = sharedMessages.filter(m => m.channel === 'community');
    } else {
      if (!targetStudentId) {
        // Return all direct messages if no filter provided
        list = sharedMessages.filter(m => m.channel === 'direct');
      } else {
        list = sharedMessages.filter(m => {
          if (m.channel !== 'direct') return false;
          const sId = String(m.studentId || m.senderId).toUpperCase();
          const rId = String(m.recipientId || '').toUpperCase();
          return sId === targetStudentId || rId === targetStudentId;
        });
      }
    }

    res.json({
      ok: true,
      channel,
      targetStudentId,
      messages: list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    });
  }));

  // POST /api/admin/messages
  app.post('/api/admin/messages', auth, adminAuth, wrap(async (req, res) => {
    const { content, channel: rawChannel, recipientId, recipientStudentId, recipientName } = req.body || {};
    const text = String(content || '').trim();
    if (!text) throw fail(400, 'Message text cannot be empty');
    if (text.length > 2000) throw fail(400, 'Message is too long (maximum 2,000 characters)');

    const channel = rawChannel === 'direct' ? 'direct' : 'community';
    if (channel === 'direct' && !recipientId && !recipientStudentId) {
      throw fail(400, 'Recipient intern is required for private direct messages');
    }

    const adminName = req.user.user_metadata?.full_name || 'Program Coordinator (Admin)';
    const nowIso = new Date().toISOString();
    const msgId = 'msg_' + crypto.randomUUID();

    const targetRecipientId = String(recipientStudentId || recipientId || '');
    const newMsg = {
      id: msgId,
      channel,
      recipientId: channel === 'direct' ? targetRecipientId : null,
      recipientName: channel === 'direct' ? (recipientName || 'Intern') : null,
      senderId: String(req.user.id),
      senderName: adminName,
      senderRole: 'admin',
      studentId: channel === 'direct' ? (recipientStudentId || null) : null,
      trackTitle: 'Winter Cohort Administration',
      content: text,
      createdAt: nowIso
    };

    sharedMessages.push(newMsg);

    // Persist to DB table if available
    try {
      await db.from('cohort_messages').insert({
        id: msgId,
        channel,
        recipient_id: newMsg.recipientId,
        recipient_name: newMsg.recipientName,
        sender_id: String(req.user.id),
        sender_name: adminName,
        sender_role: 'admin',
        student_id: newMsg.studentId,
        track_title: newMsg.trackTitle,
        content: text,
        created_at: nowIso
      });
    } catch {}

    res.json({ ok: true, message: newMsg });
  }));
}
