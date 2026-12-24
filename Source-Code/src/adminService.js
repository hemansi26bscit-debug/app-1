'use strict';

const {
  JOB_STATUS_TRANSITIONS,
  validateRegistrationInput,
  validateJobStatusInput,
  validateAdminUserUpdateInput,
  validateReportInput,
  validateReportUpdateInput,
} = require('./validation');
const { hashPassword } = require('./security');

function createAdminService(db) {
  const findUserByIdStmt = db.prepare(`
    SELECT id, full_name, email, phone, role, is_suspended, created_at
    FROM users
    WHERE id = ?
    LIMIT 1
  `);

  const listUsersStmt = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_suspended, u.created_at,
           (SELECT COUNT(*) FROM jobs j WHERE j.posted_by_user_id = u.id) AS jobs_posted,
           (SELECT COUNT(*) FROM job_applications a WHERE a.user_id = u.id) AS applications_count
    FROM users u
    ORDER BY u.id DESC
    LIMIT 200
  `);

  const updateUserAdminStmt = db.prepare(`
    UPDATE users
    SET role = ?,
        is_suspended = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const listAllJobsStmt = db.prepare(`
    SELECT j.*, u.full_name AS poster_name,
           (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count
    FROM jobs j
    LEFT JOIN users u ON u.id = j.posted_by_user_id
    ORDER BY j.id DESC
    LIMIT 200
  `);

  const findJobByIdStmt = db.prepare(`
    SELECT * FROM jobs WHERE id = ? LIMIT 1
  `);

  const updateJobModerationStmt = db.prepare(`
    UPDATE jobs SET status = ?, is_active = ? WHERE id = ?
  `);

  const deleteJobStmt = db.prepare(`
    DELETE FROM jobs WHERE id = ?
  `);

  const insertReportStmt = db.prepare(`
    INSERT INTO reports (reporter_user_id, target_type, target_id, reason)
    VALUES (?, ?, ?, ?)
  `);

  const findReportByIdStmt = db.prepare(`
    SELECT r.*, u.full_name AS reporter_name, ra.full_name AS resolved_by_name
    FROM reports r
    JOIN users u ON u.id = r.reporter_user_id
    LEFT JOIN users ra ON ra.id = r.resolved_by_user_id
    WHERE r.id = ?
    LIMIT 1
  `);

  const updateReportStmt = db.prepare(`
    UPDATE reports
    SET status = ?,
        resolution_note = ?,
        resolved_by_user_id = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const findUserByEmailStmt = db.prepare(`
    SELECT id FROM users WHERE email = ? LIMIT 1
  `);

  const insertAdminUserStmt = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, role)
    VALUES (?, ?, ?, ?, 'admin')
  `);

  function mapAdminUser(row) {
    return {
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role || 'user',
      isSuspended: Boolean(row.is_suspended),
      jobsPosted: Number(row.jobs_posted || 0),
      applicationsCount: Number(row.applications_count || 0),
      createdAt: row.created_at,
    };
  }

  function mapAdminJob(row) {
    return {
      id: row.id,
      title: row.title,
      company: row.company,
      category: row.category,
      location: row.location,
      salaryRange: row.salary_range,
      status: row.status || 'Open',
      isActive: Boolean(row.is_active),
      posterName: row.poster_name || `${row.company} (Seeded)`,
      applicationsCount: Number(row.applications_count || 0),
      postedAt: row.posted_at,
    };
  }

  function mapReport(row) {
    return {
      id: row.id,
      reporterUserId: row.reporter_user_id,
      reporterName: row.reporter_name,
      targetType: row.target_type,
      targetId: row.target_id,
      reason: row.reason,
      status: row.status,
      resolutionNote: row.resolution_note || '',
      resolvedByName: row.resolved_by_name || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async function seedAdminAccount(seed) {
    if (!seed || !seed.email || !seed.password) return false;
    const validation = validateRegistrationInput(seed);
    if (!validation.valid) {
      throw new Error(`Invalid admin seed configuration: ${JSON.stringify(validation.errors)}`);
    }
    const existing = findUserByEmailStmt.get(validation.data.email);
    if (existing) return false;
    const passwordHash = await hashPassword(validation.data.password);
    insertAdminUserStmt.run(
      validation.data.name,
      validation.data.email,
      validation.data.phone,
      passwordHash
    );
    return true;
  }

  function getOverview() {
    const userStats = db
      .prepare(`
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admins,
               SUM(CASE WHEN role = 'poster' THEN 1 ELSE 0 END) AS posters,
               SUM(CASE WHEN role = 'user' THEN 1 ELSE 0 END) AS standard_users,
               SUM(CASE WHEN is_suspended = 1 THEN 1 ELSE 0 END) AS suspended
        FROM users
      `)
      .get();

    const jobStats = db
      .prepare(`
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS open_jobs,
               SUM(CASE WHEN status = 'Assigned' THEN 1 ELSE 0 END) AS assigned_jobs,
               SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_jobs
        FROM jobs
      `)
      .get();

    const appStats = db.prepare('SELECT COUNT(*) AS total FROM job_applications').get();

    const reportStats = db
      .prepare(`
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS open_reports,
               SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved_reports
        FROM reports
      `)
      .get();

    return {
      users: {
        total: Number(userStats.total || 0),
        standard: Number(userStats.standard_users || 0),
        posters: Number(userStats.posters || 0),
        admins: Number(userStats.admins || 0),
        suspended: Number(userStats.suspended || 0),
      },
      jobs: {
        total: Number(jobStats.total || 0),
        open: Number(jobStats.open_jobs || 0),
        assigned: Number(jobStats.assigned_jobs || 0),
        completed: Number(jobStats.completed_jobs || 0),
      },
      applications: {
        total: Number(appStats.total || 0),
      },
      reports: {
        total: Number(reportStats.total || 0),
        open: Number(reportStats.open_reports || 0),
        resolved: Number(reportStats.resolved_reports || 0),
      },
    };
  }

  function listUsers() {
    return listUsersStmt.all().map(mapAdminUser);
  }

  function updateUser(adminUserId, targetUserId, payload) {
    const id = Number(targetUserId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid user ID.' };
    }
    const existing = findUserByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'User not found.' };
    }

    const validation = validateAdminUserUpdateInput(payload);
    if (!validation.valid) {
      return { ok: false, status: 400, error: 'Validation failed.', fields: validation.errors };
    }

    const nextRole = validation.data.role ?? existing.role ?? 'user';
    const nextSuspended =
      validation.data.isSuspended !== undefined
        ? validation.data.isSuspended
          ? 1
          : 0
        : existing.is_suspended
          ? 1
          : 0;

    if (id === Number(adminUserId)) {
      if (nextSuspended === 1) {
        return { ok: false, status: 400, error: 'You cannot suspend your own admin account.' };
      }
      if (nextRole !== 'admin') {
        return { ok: false, status: 400, error: 'You cannot demote your own admin account.' };
      }
    }

    updateUserAdminStmt.run(nextRole, nextSuspended, id);
    const updated = findUserByIdStmt.get(id);
    return { ok: true, status: 200, user: mapAdminUser(updated) };
  }

  function listJobs() {
    return listAllJobsStmt.all().map(mapAdminJob);
  }

  function moderateJob(jobId, payload) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }
    const existing = findJobByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, status: 400, error: 'Request body must be a JSON object.' };
    }

    const currentStatus = existing.status || 'Open';
    let nextStatus = currentStatus;
    let nextActive = existing.is_active ? 1 : 0;

    if (payload.status !== undefined) {
      const check = validateJobStatusInput({ status: payload.status });
      if (!check.valid) {
        return { ok: false, status: 400, error: 'Validation failed.', fields: check.errors };
      }
      const allowed = JOB_STATUS_TRANSITIONS[currentStatus] || ['Open', 'Assigned', 'Completed'];
      if (!allowed.includes(check.data.status)) {
        return {
          ok: false,
          status: 400,
          error: `Cannot change job status from "${currentStatus}" to "${check.data.status}".`,
        };
      }
      nextStatus = check.data.status;
      nextActive = nextStatus === 'Open' ? 1 : 0;
    }

    if (payload.isActive !== undefined) {
      if (typeof payload.isActive !== 'boolean') {
        return { ok: false, status: 400, error: 'isActive must be a boolean.' };
      }
      nextActive = payload.isActive ? 1 : 0;
    }

    updateJobModerationStmt.run(nextStatus, nextActive, id);
    const updated = listAllJobsStmt.all().find((j) => j.id === id);
    return { ok: true, status: 200, job: mapAdminJob(updated) };
  }

  function deleteJob(jobId) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }
    const existing = findJobByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    deleteJobStmt.run(id);
    return { ok: true, status: 200 };
  }

  function createReport(reporterUserId, payload) {
    const validation = validateReportInput(payload);
    if (!validation.valid) {
      return { ok: false, status: 400, error: 'Validation failed.', fields: validation.errors };
    }

    const { targetType, targetId, reason } = validation.data;
    if (targetType === 'job') {
      if (!findJobByIdStmt.get(targetId)) {
        return { ok: false, status: 404, error: 'Target job not found.' };
      }
    } else if (!findUserByIdStmt.get(targetId)) {
      return { ok: false, status: 404, error: 'Target user not found.' };
    }

    const result = insertReportStmt.run(Number(reporterUserId), targetType, targetId, reason);
    const created = findReportByIdStmt.get(result.lastInsertRowid);
    return { ok: true, status: 201, report: mapReport(created) };
  }

  function listReports({ status = '' } = {}) {
    const cleanStatus = typeof status === 'string' ? status.trim() : '';
    const conditions = [];
    const params = [];
    if (cleanStatus && cleanStatus.toLowerCase() !== 'all') {
      conditions.push('LOWER(r.status) = LOWER(?)');
      params.push(cleanStatus);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT r.*, u.full_name AS reporter_name, ra.full_name AS resolved_by_name
      FROM reports r
      JOIN users u ON u.id = r.reporter_user_id
      LEFT JOIN users ra ON ra.id = r.resolved_by_user_id
      ${whereClause}
      ORDER BY r.id DESC
      LIMIT 200
    `;
    return db.prepare(sql).all(...params).map(mapReport);
  }

  function updateReport(adminUserId, reportId, payload) {
    const id = Number(reportId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid report ID.' };
    }
    const existing = findReportByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Report not found.' };
    }
    const validation = validateReportUpdateInput(payload);
    if (!validation.valid) {
      return { ok: false, status: 400, error: 'Validation failed.', fields: validation.errors };
    }

    const nextNote =
      validation.data.resolutionNote !== undefined
        ? validation.data.resolutionNote
        : existing.resolution_note || '';

    updateReportStmt.run(validation.data.status, nextNote, Number(adminUserId), id);
    const updated = findReportByIdStmt.get(id);
    return { ok: true, status: 200, report: mapReport(updated) };
  }

  return {
    seedAdminAccount,
    getOverview,
    listUsers,
    updateUser,
    listJobs,
    moderateJob,
    deleteJob,
    createReport,
    listReports,
    updateReport,
  };
}

module.exports = { createAdminService };
