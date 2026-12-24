'use strict';

function mapNotification(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    relatedJobId: row.related_job_id ?? null,
    relatedApplicationId: row.related_application_id ?? null,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

function createNotificationService(db) {
  const insertStmt = db.prepare(`
    INSERT INTO notifications (
      user_id, type, title, body, related_job_id, related_application_id
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  const listAllUsersExceptStmt = db.prepare(`
    SELECT id FROM users WHERE id != ?
  `);

  const listForUserStmt = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ?
    ORDER BY id DESC
    LIMIT 100
  `);

  const listUnreadForUserStmt = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ? AND is_read = 0
    ORDER BY id DESC
    LIMIT 100
  `);

  const countUnreadStmt = db.prepare(`
    SELECT COUNT(*) AS count
    FROM notifications
    WHERE user_id = ? AND is_read = 0
  `);

  const findByIdStmt = db.prepare(`
    SELECT * FROM notifications WHERE id = ? LIMIT 1
  `);

  const markReadStmt = db.prepare(`
    UPDATE notifications
    SET is_read = 1
    WHERE id = ? AND user_id = ?
  `);

  const markAllReadStmt = db.prepare(`
    UPDATE notifications
    SET is_read = 1
    WHERE user_id = ? AND is_read = 0
  `);

  const deleteStmt = db.prepare(`
    DELETE FROM notifications
    WHERE id = ? AND user_id = ?
  `);

  function createNotification({
    userId,
    type,
    title,
    body,
    relatedJobId = null,
    relatedApplicationId = null,
  }) {
    if (!userId) return;
    insertStmt.run(
      Number(userId),
      String(type),
      String(title),
      String(body),
      relatedJobId === null ? null : Number(relatedJobId),
      relatedApplicationId === null ? null : Number(relatedApplicationId)
    );
  }

  function notifyNewJob(job, posterUserId) {
    const recipients = listAllUsersExceptStmt.all(Number(posterUserId));
    for (const user of recipients) {
      createNotification({
        userId: user.id,
        type: 'NEW_JOB',
        title: `New ${job.category} job: ${job.title}`,
        body: `${job.company} posted a new role in ${job.location} (${job.salaryRange}).`,
        relatedJobId: job.id,
      });
    }
  }

  function notifyNewApplication({ posterUserId, applicantName, jobTitle, jobId, applicationId }) {
    if (!posterUserId) return;
    createNotification({
      userId: posterUserId,
      type: 'NEW_APPLICATION',
      title: `New application for ${jobTitle}`,
      body: `${applicantName} applied for your job listing "${jobTitle}".`,
      relatedJobId: jobId,
      relatedApplicationId: applicationId,
    });
  }

  function notifyStatusUpdate({
    recipientUserId,
    jobTitle,
    status,
    reviewNote = '',
    jobId,
    applicationId,
    isWithdrawal = false,
    applicantName = '',
  }) {
    if (!recipientUserId) return;
    if (isWithdrawal) {
      createNotification({
        userId: recipientUserId,
        type: 'APPLICATION_STATUS',
        title: `Application withdrawn: ${jobTitle}`,
        body: `${applicantName} withdrew their application for "${jobTitle}".`,
        relatedJobId: jobId,
        relatedApplicationId: applicationId,
      });
      return;
    }

    const noteSuffix = reviewNote ? ` Note: ${reviewNote}` : '';
    createNotification({
      userId: recipientUserId,
      type: 'APPLICATION_STATUS',
      title: `Application status updated: ${status}`,
      body: `Your application for "${jobTitle}" is now ${status}.${noteSuffix}`,
      relatedJobId: jobId,
      relatedApplicationId: applicationId,
    });
  }

  function listNotifications(userId, { unreadOnly = false } = {}) {
    const id = Number(userId);
    const rows = unreadOnly ? listUnreadForUserStmt.all(id) : listAllForUser(id);
    const unreadCount = Number(countUnreadStmt.get(id).count);
    return {
      notifications: rows.map(mapNotification),
      unreadCount,
    };
  }

  function listAllForUser(id) {
    return listForUserStmt.all(id);
  }

  function markAsRead(userId, notificationId) {
    const id = Number(notificationId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid notification ID.' };
    }
    const existing = findByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Notification not found.' };
    }
    if (Number(existing.user_id) !== Number(userId)) {
      return { ok: false, status: 403, error: 'You can only manage your own notifications.' };
    }
    markReadStmt.run(id, Number(userId));
    const updated = findByIdStmt.get(id);
    const unreadCount = Number(countUnreadStmt.get(Number(userId)).count);
    return { ok: true, status: 200, notification: mapNotification(updated), unreadCount };
  }

  function markAllAsRead(userId) {
    markAllReadStmt.run(Number(userId));
    return { ok: true, status: 200, unreadCount: 0 };
  }

  function deleteNotification(userId, notificationId) {
    const id = Number(notificationId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid notification ID.' };
    }
    const existing = findByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Notification not found.' };
    }
    if (Number(existing.user_id) !== Number(userId)) {
      return { ok: false, status: 403, error: 'You can only delete your own notifications.' };
    }
    deleteStmt.run(id, Number(userId));
    const unreadCount = Number(countUnreadStmt.get(Number(userId)).count);
    return { ok: true, status: 200, unreadCount };
  }

  return {
    createNotification,
    notifyNewJob,
    notifyNewApplication,
    notifyStatusUpdate,
    listNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  };
}

module.exports = { createNotificationService };
