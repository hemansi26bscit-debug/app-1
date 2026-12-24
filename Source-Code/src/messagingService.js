'use strict';

const { validateDirectMessageInput } = require('./validation');

function createMessagingService(db, notificationService = null) {
  const findApplicationContextStmt = db.prepare(`
    SELECT a.id AS application_id, a.job_id, a.user_id AS applicant_user_id, a.status AS app_status,
           j.title AS job_title, j.company AS job_company, j.posted_by_user_id AS poster_user_id
    FROM job_applications a
    JOIN jobs j ON j.id = a.job_id
    WHERE a.id = ?
    LIMIT 1
  `);

  const findConvByAppIdStmt = db.prepare(`
    SELECT * FROM conversations WHERE application_id = ? LIMIT 1
  `);

  const insertConvStmt = db.prepare(`
    INSERT INTO conversations (application_id, job_id, poster_user_id, applicant_user_id)
    VALUES (?, ?, ?, ?)
  `);

  const findConvDetailStmt = db.prepare(`
    SELECT c.id, c.application_id, c.job_id, c.poster_user_id, c.applicant_user_id,
           c.created_at, c.updated_at,
           j.title AS job_title, j.company AS job_company,
           a.status AS application_status,
           up.full_name AS poster_name, up.headline AS poster_headline,
           ua.full_name AS applicant_name, ua.headline AS applicant_headline,
           (SELECT dm.body FROM direct_messages dm WHERE dm.conversation_id = c.id ORDER BY dm.id DESC LIMIT 1) AS last_message_body,
           (SELECT dm.created_at FROM direct_messages dm WHERE dm.conversation_id = c.id ORDER BY dm.id DESC LIMIT 1) AS last_message_at,
           (SELECT COUNT(*) FROM direct_messages dm WHERE dm.conversation_id = c.id AND dm.sender_user_id != ? AND dm.is_read = 0) AS unread_count
    FROM conversations c
    JOIN jobs j ON j.id = c.job_id
    JOIN job_applications a ON a.id = c.application_id
    JOIN users up ON up.id = c.poster_user_id
    JOIN users ua ON ua.id = c.applicant_user_id
    WHERE c.id = ?
    LIMIT 1
  `);

  const listConvsForUserStmt = db.prepare(`
    SELECT c.id, c.application_id, c.job_id, c.poster_user_id, c.applicant_user_id,
           c.created_at, c.updated_at,
           j.title AS job_title, j.company AS job_company,
           a.status AS application_status,
           up.full_name AS poster_name, up.headline AS poster_headline,
           ua.full_name AS applicant_name, ua.headline AS applicant_headline,
           (SELECT dm.body FROM direct_messages dm WHERE dm.conversation_id = c.id ORDER BY dm.id DESC LIMIT 1) AS last_message_body,
           (SELECT dm.created_at FROM direct_messages dm WHERE dm.conversation_id = c.id ORDER BY dm.id DESC LIMIT 1) AS last_message_at,
           (SELECT COUNT(*) FROM direct_messages dm WHERE dm.conversation_id = c.id AND dm.sender_user_id != ? AND dm.is_read = 0) AS unread_count
    FROM conversations c
    JOIN jobs j ON j.id = c.job_id
    JOIN job_applications a ON a.id = c.application_id
    JOIN users up ON up.id = c.poster_user_id
    JOIN users ua ON ua.id = c.applicant_user_id
    WHERE c.poster_user_id = ? OR c.applicant_user_id = ?
    ORDER BY c.updated_at DESC, c.id DESC
    LIMIT 100
  `);

  const listDirectMessagesStmt = db.prepare(`
    SELECT dm.id, dm.conversation_id, dm.sender_user_id, dm.body, dm.is_read, dm.created_at,
           u.full_name AS sender_name
    FROM direct_messages dm
    JOIN users u ON u.id = dm.sender_user_id
    WHERE dm.conversation_id = ?
    ORDER BY dm.id ASC
    LIMIT 200
  `);

  const markConvMessagesReadStmt = db.prepare(`
    UPDATE direct_messages
    SET is_read = 1
    WHERE conversation_id = ? AND sender_user_id != ? AND is_read = 0
  `);

  const insertDirectMessageStmt = db.prepare(`
    INSERT INTO direct_messages (conversation_id, sender_user_id, body)
    VALUES (?, ?, ?)
  `);

  const touchConvStmt = db.prepare(`
    UPDATE conversations
    SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const findDirectMessageByIdStmt = db.prepare(`
    SELECT dm.*, u.full_name AS sender_name
    FROM direct_messages dm
    JOIN users u ON u.id = dm.sender_user_id
    WHERE dm.id = ?
    LIMIT 1
  `);

  const deleteDirectMessageStmt = db.prepare(`
    DELETE FROM direct_messages WHERE id = ? AND sender_user_id = ?
  `);

  // Strictly privacy-safe mapping: never includes email, phone, or password_hash.
  function mapConversation(row, viewerUserId) {
    const isPoster = Number(row.poster_user_id) === Number(viewerUserId);
    const counterpart = isPoster
      ? {
          role: 'Applicant',
          name: row.applicant_name,
          headline: row.applicant_headline || '',
        }
      : {
          role: 'Job Poster',
          name: row.poster_name,
          headline: row.poster_headline || '',
        };

    return {
      id: row.id,
      applicationId: row.application_id,
      jobId: row.job_id,
      jobTitle: row.job_title,
      jobCompany: row.job_company,
      applicationStatus: row.application_status,
      counterpart,
      lastMessagePreview: row.last_message_body ? row.last_message_body.slice(0, 120) : '',
      lastMessageAt: row.last_message_at || row.updated_at,
      unreadCount: Number(row.unread_count || 0),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function mapDirectMessage(row, viewerUserId) {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      senderName: row.sender_name,
      isSelf: Number(row.sender_user_id) === Number(viewerUserId),
      body: row.body,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at,
    };
  }

  function isParticipant(conv, userId) {
    const uid = Number(userId);
    return Number(conv.poster_user_id) === uid || Number(conv.applicant_user_id) === uid;
  }

  function getOrCreateConversationForApplication(authUserId, applicationId) {
    const id = Number(applicationId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid application ID.' };
    }

    const appRow = findApplicationContextStmt.get(id);
    if (!appRow) {
      return { ok: false, status: 404, error: 'Application not found.' };
    }

    if (appRow.poster_user_id === null) {
      return {
        ok: false,
        status: 400,
        error: 'Direct messaging is only available for user-posted jobs.',
      };
    }

    const uid = Number(authUserId);
    if (
      uid !== Number(appRow.poster_user_id) &&
      uid !== Number(appRow.applicant_user_id)
    ) {
      return {
        ok: false,
        status: 403,
        error: 'Only the job poster and applicant can access this conversation.',
      };
    }

    let existing = findConvByAppIdStmt.get(id);
    let created = false;
    if (!existing) {
      insertConvStmt.run(
        id,
        Number(appRow.job_id),
        Number(appRow.poster_user_id),
        Number(appRow.applicant_user_id)
      );
      existing = findConvByAppIdStmt.get(id);
      created = true;
    }

    const detail = findConvDetailStmt.get(uid, existing.id);
    return {
      ok: true,
      status: created ? 201 : 200,
      conversation: mapConversation(detail, uid),
    };
  }

  function listConversations(authUserId) {
    const uid = Number(authUserId);
    const rows = listConvsForUserStmt.all(uid, uid, uid);
    const conversations = rows.map((row) => mapConversation(row, uid));
    const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
    return { conversations, totalUnread };
  }

  function getConversationMessages(authUserId, conversationId) {
    const id = Number(conversationId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid conversation ID.' };
    }

    const uid = Number(authUserId);
    const conv = findConvDetailStmt.get(uid, id);
    if (!conv) {
      return { ok: false, status: 404, error: 'Conversation not found.' };
    }

    if (!isParticipant(conv, uid)) {
      return {
        ok: false,
        status: 403,
        error: 'You do not have permission to view this conversation.',
      };
    }

    markConvMessagesReadStmt.run(id, uid);
    const refreshed = findConvDetailStmt.get(uid, id);
    const messages = listDirectMessagesStmt.all(id).map((row) => mapDirectMessage(row, uid));

    return {
      ok: true,
      status: 200,
      conversation: mapConversation(refreshed, uid),
      messages,
    };
  }

  function sendDirectMessage(authUser, conversationId, payload) {
    const id = Number(conversationId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid conversation ID.' };
    }

    const uid = Number(authUser.id);
    const conv = findConvDetailStmt.get(uid, id);
    if (!conv) {
      return { ok: false, status: 404, error: 'Conversation not found.' };
    }

    if (!isParticipant(conv, uid)) {
      return {
        ok: false,
        status: 403,
        error: 'You do not have permission to send messages in this conversation.',
      };
    }

    const validation = validateDirectMessageInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const result = insertDirectMessageStmt.run(id, uid, validation.data.body);
    touchConvStmt.run(id);

    const created = findDirectMessageByIdStmt.get(result.lastInsertRowid);
    const recipientUserId =
      uid === Number(conv.poster_user_id)
        ? Number(conv.applicant_user_id)
        : Number(conv.poster_user_id);

    if (notificationService) {
      // Privacy-safe notification: does NOT include message body text in the alert.
      notificationService.createNotification({
        userId: recipientUserId,
        type: 'DIRECT_MESSAGE',
        title: `New message: ${conv.job_title}`,
        body: `${authUser.name} sent you a private message regarding "${conv.job_title}".`,
        relatedJobId: conv.job_id,
        relatedApplicationId: conv.application_id,
      });
    }

    return {
      ok: true,
      status: 201,
      message: mapDirectMessage(created, uid),
    };
  }

  function deleteDirectMessage(authUserId, messageId) {
    const id = Number(messageId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid message ID.' };
    }

    const existing = findDirectMessageByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Message not found.' };
    }

    if (Number(existing.sender_user_id) !== Number(authUserId)) {
      return {
        ok: false,
        status: 403,
        error: 'You can only delete your own messages.',
      };
    }

    deleteDirectMessageStmt.run(id, Number(authUserId));
    return { ok: true, status: 200 };
  }

  return {
    getOrCreateConversationForApplication,
    listConversations,
    getConversationMessages,
    sendDirectMessage,
    deleteDirectMessage,
  };
}

module.exports = { createMessagingService };
