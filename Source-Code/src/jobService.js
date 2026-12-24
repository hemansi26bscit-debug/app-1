'use strict';

const {
  JOB_STATUS_TRANSITIONS,
  validateJobPostInput,
  validateJobStatusInput,
  validateJobApplicationInput,
  validateApplicationStatusInput,
} = require('./validation');
const { maskEmail, maskPhone } = require('./privacy');

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapJob(row, viewerUserId = null) {
  const isOwner =
    viewerUserId !== null &&
    row.posted_by_user_id !== null &&
    Number(row.posted_by_user_id) === Number(viewerUserId);

  const poster =
    row.posted_by_user_id !== null && row.poster_name
      ? {
          id: row.posted_by_user_id,
          name: row.poster_name,
          headline: row.poster_headline || '',
          isVerifiedEmployer: false,
        }
      : {
          id: null,
          name: `${row.company} Hiring Team`,
          headline: 'Jobora Featured Employer',
          isVerifiedEmployer: true,
        };

  return {
    id: row.id,
    title: row.title,
    company: row.company,
    category: row.category,
    location: row.location,
    workMode: row.work_mode,
    employmentType: row.employment_type,
    salaryRange: row.salary_range,
    experienceLevel: row.experience_level,
    description: row.description,
    skills: row.skills
      ? row.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    contactEmail: row.contact_email || '',
    contactPhone: row.contact_phone || '',
    postedByUserId: row.posted_by_user_id ?? null,
    poster,
    applicationsCount: Number(row.applications_count ?? 0),
    hasApplied: Boolean(row.has_applied),
    status: row.status || 'Open',
    isActive: row.is_active === undefined ? true : Boolean(row.is_active),
    isOwner,
    postedAt: row.posted_at,
  };
}

function createJobService(db, notificationService = null) {
  const listCategoriesStmt = db.prepare(`
    SELECT category AS name, COUNT(*) AS job_count
    FROM jobs
    WHERE is_active = 1
    GROUP BY category
    ORDER BY job_count DESC, category ASC
  `);

  const listLocationsStmt = db.prepare(`
    SELECT location AS name, COUNT(*) AS job_count
    FROM jobs
    WHERE is_active = 1
    GROUP BY location
    ORDER BY job_count DESC, location ASC
  `);

  const listRecentJobsStmt = db.prepare(`
    SELECT *
    FROM jobs
    WHERE is_active = 1
    ORDER BY posted_at DESC, id DESC
    LIMIT ?
  `);

  const findJobByIdStmt = db.prepare(`
    SELECT j.*,
           u.full_name AS poster_name,
           u.headline AS poster_headline,
           (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count,
           EXISTS(SELECT 1 FROM job_applications a WHERE a.job_id = j.id AND a.user_id = ?) AS has_applied
    FROM jobs j
    LEFT JOIN users u ON u.id = j.posted_by_user_id
    WHERE j.id = ? AND j.is_active = 1
    LIMIT 1
  `);

  const findRawJobByIdStmt = db.prepare(`
    SELECT id, title, company, posted_by_user_id, status, is_active
    FROM jobs
    WHERE id = ?
    LIMIT 1
  `);

  const findAnyJobByIdStmt = db.prepare(`
    SELECT j.*,
           u.full_name AS poster_name,
           u.headline AS poster_headline,
           (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count,
           EXISTS(SELECT 1 FROM job_applications a WHERE a.job_id = j.id AND a.user_id = ?) AS has_applied
    FROM jobs j
    LEFT JOIN users u ON u.id = j.posted_by_user_id
    WHERE j.id = ?
    LIMIT 1
  `);

  const listJobsByOwnerStmt = db.prepare(`
    SELECT j.*,
           u.full_name AS poster_name,
           u.headline AS poster_headline,
           (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count,
           0 AS has_applied
    FROM jobs j
    LEFT JOIN users u ON u.id = j.posted_by_user_id
    WHERE j.posted_by_user_id = ?
    ORDER BY j.posted_at DESC, j.id DESC
    LIMIT 100
  `);

  const updateJobStmt = db.prepare(`
    UPDATE jobs
    SET title = ?,
        company = ?,
        category = ?,
        location = ?,
        work_mode = ?,
        employment_type = ?,
        salary_range = ?,
        experience_level = ?,
        description = ?,
        skills = ?,
        contact_email = ?,
        contact_phone = ?,
        status = ?,
        is_active = ?
    WHERE id = ? AND posted_by_user_id = ?
  `);

  const updateJobStatusStmt = db.prepare(`
    UPDATE jobs
    SET status = ?,
        is_active = ?
    WHERE id = ? AND posted_by_user_id = ?
  `);

  const findApplicationStmt = db.prepare(`
    SELECT id, job_id, user_id, cover_note, status, applied_at
    FROM job_applications
    WHERE job_id = ? AND user_id = ?
    LIMIT 1
  `);

  const insertApplicationStmt = db.prepare(`
    INSERT INTO job_applications (job_id, user_id, cover_note)
    VALUES (?, ?, ?)
  `);

  const listUserApplicationsStmt = db.prepare(`
    SELECT a.id, a.job_id, a.cover_note, a.status, a.review_note, a.applied_at, a.status_updated_at,
           j.title, j.company, j.category, j.location, j.salary_range
    FROM job_applications a
    JOIN jobs j ON j.id = a.job_id
    WHERE a.user_id = ?
    ORDER BY a.id DESC
    LIMIT 100
  `);

  const listJobApplicantsStmt = db.prepare(`
    SELECT a.id, a.job_id, a.user_id, a.cover_note, a.status, a.review_note, a.applied_at, a.status_updated_at,
           u.full_name AS applicant_name, u.email AS applicant_email,
           u.phone AS applicant_phone, u.headline AS applicant_headline,
           u.skills AS applicant_skills, u.share_contact_on_apply
    FROM job_applications a
    JOIN users u ON u.id = a.user_id
    WHERE a.job_id = ?
    ORDER BY a.id DESC
    LIMIT 100
  `);

  const findApplicationWithJobStmt = db.prepare(`
    SELECT a.id, a.job_id, a.user_id, a.cover_note, a.status, a.review_note, a.applied_at, a.status_updated_at,
           j.posted_by_user_id, j.title AS job_title, u.full_name AS applicant_name
    FROM job_applications a
    JOIN jobs j ON j.id = a.job_id
    JOIN users u ON u.id = a.user_id
    WHERE a.id = ?
    LIMIT 1
  `);

  const findUserNameByIdStmt = db.prepare(`
    SELECT full_name FROM users WHERE id = ? LIMIT 1
  `);

  const updateApplicationStatusStmt = db.prepare(`
    UPDATE job_applications
    SET status = ?,
        review_note = ?,
        status_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const countActiveJobsStmt = db.prepare(`
    SELECT COUNT(*) AS total
    FROM jobs
    WHERE is_active = 1
  `);

  const insertJobStmt = db.prepare(`
    INSERT INTO jobs (
      title, company, category, location, work_mode,
      employment_type, salary_range, experience_level,
      description, skills, contact_email, contact_phone,
      posted_by_user_id, posted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const deleteJobStmt = db.prepare(`
    DELETE FROM jobs
    WHERE id = ? AND posted_by_user_id = ?
  `);

  function listCategories() {
    return listCategoriesStmt.all().map((row) => ({
      name: row.name,
      count: Number(row.job_count),
    }));
  }

  function listLocations() {
    return listLocationsStmt.all().map((row) => ({
      name: row.name,
      count: Number(row.job_count),
    }));
  }

  function listJobs({ category = '', location = '', query = '' } = {}, viewerUserId = null) {
    const cleanCategory = typeof category === 'string' ? category.trim() : '';
    const cleanLocation = typeof location === 'string' ? location.trim() : '';
    const cleanQuery = typeof query === 'string' ? query.trim().slice(0, 100) : '';

    const conditions = ['is_active = 1'];
    const params = [];

    if (cleanCategory && cleanCategory.toLowerCase() !== 'all') {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(cleanCategory);
    }

    if (cleanLocation && cleanLocation.toLowerCase() !== 'all') {
      conditions.push('LOWER(location) = LOWER(?)');
      params.push(cleanLocation);
    }

    if (cleanQuery) {
      const pattern = `%${escapeLike(cleanQuery)}%`;
      conditions.push(
        "(title LIKE ? ESCAPE '\\' OR company LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\' OR skills LIKE ? ESCAPE '\\')"
      );
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const sql = `
      SELECT *
      FROM jobs
      WHERE ${conditions.join(' AND ')}
      ORDER BY posted_at DESC, id DESC
      LIMIT 100
    `;

    return db.prepare(sql).all(...params).map((row) => mapJob(row, viewerUserId));
  }

  function listRecentJobs(limit = 4, viewerUserId = null) {
    const safeLimit = Math.max(1, Math.min(20, Number(limit) || 4));
    return listRecentJobsStmt.all(safeLimit).map((row) => mapJob(row, viewerUserId));
  }

  function getJobById(jobId, viewerUserId = null) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }
    const viewerParam = viewerUserId === null ? -1 : Number(viewerUserId);
    const row = findAnyJobByIdStmt.get(viewerParam, id);
    if (!row) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    const isOwner =
      viewerUserId !== null &&
      row.posted_by_user_id !== null &&
      Number(row.posted_by_user_id) === Number(viewerUserId);
    if (!row.is_active && !isOwner) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    return { ok: true, status: 200, job: mapJob(row, viewerUserId) };
  }

  function listMyJobs(authUserId) {
    const jobs = listJobsByOwnerStmt.all(Number(authUserId)).map((row) => mapJob(row, authUserId));
    const statusCounts = { total: jobs.length, Open: 0, Assigned: 0, Completed: 0 };
    for (const job of jobs) {
      if (statusCounts[job.status] !== undefined) statusCounts[job.status] += 1;
    }
    return { jobs, statusCounts };
  }

  function updateJobStatus(authUserId, jobId, payload) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }

    const existing = findRawJobByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }

    if (
      existing.posted_by_user_id === null ||
      Number(existing.posted_by_user_id) !== Number(authUserId)
    ) {
      return {
        ok: false,
        status: 403,
        error: 'You can only update the status of jobs that you posted.',
      };
    }

    const validation = validateJobStatusInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const currentStatus = existing.status || 'Open';
    const nextStatus = validation.data.status;
    const allowedNext = JOB_STATUS_TRANSITIONS[currentStatus] || ['Open', 'Assigned', 'Completed'];

    if (!allowedNext.includes(nextStatus)) {
      return {
        ok: false,
        status: 400,
        error: `Cannot change job status from "${currentStatus}" to "${nextStatus}".`,
      };
    }

    const nextIsActive = nextStatus === 'Open' ? 1 : 0;
    updateJobStatusStmt.run(nextStatus, nextIsActive, id, Number(authUserId));
    const updated = findAnyJobByIdStmt.get(Number(authUserId), id);
    return { ok: true, status: 200, job: mapJob(updated, authUserId) };
  }

  function updateJob(authUserId, jobId, payload) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }

    const existing = findAnyJobByIdStmt.get(Number(authUserId), id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }

    if (
      existing.posted_by_user_id === null ||
      Number(existing.posted_by_user_id) !== Number(authUserId)
    ) {
      return {
        ok: false,
        status: 403,
        error: 'You can only edit jobs that you posted.',
      };
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return {
        ok: false,
        status: 400,
        error: 'Request body must be a JSON object.',
        fields: { form: 'Request body must be a JSON object.' },
      };
    }

    const merged = {
      title: payload.title !== undefined ? payload.title : existing.title,
      company: payload.company !== undefined ? payload.company : existing.company,
      category: payload.category !== undefined ? payload.category : existing.category,
      location: payload.location !== undefined ? payload.location : existing.location,
      workMode: payload.workMode !== undefined ? payload.workMode : existing.work_mode,
      employmentType:
        payload.employmentType !== undefined ? payload.employmentType : existing.employment_type,
      salary:
        payload.salary !== undefined
          ? payload.salary
          : payload.salaryRange !== undefined
            ? payload.salaryRange
            : existing.salary_range,
      experienceLevel:
        payload.experienceLevel !== undefined
          ? payload.experienceLevel
          : existing.experience_level,
      description: payload.description !== undefined ? payload.description : existing.description,
      skills: payload.skills !== undefined ? payload.skills : existing.skills,
      contactEmail:
        payload.contactEmail !== undefined ? payload.contactEmail : existing.contact_email,
      contactPhone:
        payload.contactPhone !== undefined ? payload.contactPhone : existing.contact_phone,
    };

    const validation = validateJobPostInput(merged, existing.company);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const currentStatus = existing.status || 'Open';
    let nextStatus = currentStatus;
    let nextIsActive = existing.is_active ? 1 : 0;

    if (payload.status !== undefined) {
      const statusCheck = validateJobStatusInput({ status: payload.status });
      if (!statusCheck.valid) {
        return {
          ok: false,
          status: 400,
          error: 'Validation failed.',
          fields: statusCheck.errors,
        };
      }
      const allowedNext = JOB_STATUS_TRANSITIONS[currentStatus] || ['Open', 'Assigned', 'Completed'];
      if (!allowedNext.includes(statusCheck.data.status)) {
        return {
          ok: false,
          status: 400,
          error: `Cannot change job status from "${currentStatus}" to "${statusCheck.data.status}".`,
        };
      }
      nextStatus = statusCheck.data.status;
      nextIsActive = nextStatus === 'Open' ? 1 : 0;
    } else if (payload.isActive !== undefined) {
      if (typeof payload.isActive !== 'boolean') {
        return {
          ok: false,
          status: 400,
          error: 'Validation failed.',
          fields: { isActive: 'isActive must be a boolean.' },
        };
      }
      if (currentStatus === 'Completed' && payload.isActive) {
        return {
          ok: false,
          status: 400,
          error: 'Cannot reopen a Completed job.',
        };
      }
      nextIsActive = payload.isActive ? 1 : 0;
    }

    const data = validation.data;
    try {
      updateJobStmt.run(
        data.title,
        data.company,
        data.category,
        data.location,
        data.workMode,
        data.employmentType,
        data.salaryRange,
        data.experienceLevel,
        data.description,
        data.skills,
        data.contactEmail,
        data.contactPhone,
        nextStatus,
        nextIsActive,
        id,
        Number(authUserId)
      );
      const updated = findAnyJobByIdStmt.get(Number(authUserId), id);
      return { ok: true, status: 200, job: mapJob(updated, authUserId) };
    } catch (err) {
      const msg = String(err && err.message ? err.message : '');
      if (msg.includes('UNIQUE constraint failed')) {
        return {
          ok: false,
          status: 409,
          error: 'A job with this title and company already exists.',
          fields: { title: 'A job with this title and company already exists.' },
        };
      }
      throw err;
    }
  }

  function applyToJob(authUserId, jobId, payload) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }

    const jobRow = findRawJobByIdStmt.get(id);
    if (!jobRow) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    if (!jobRow.is_active || (jobRow.status && jobRow.status !== 'Open')) {
      const reason =
        jobRow.status && jobRow.status !== 'Open'
          ? `This job is ${jobRow.status} and no longer accepting applications.`
          : 'This job listing is closed and no longer accepting applications.';
      return {
        ok: false,
        status: 400,
        error: reason,
      };
    }

    if (
      jobRow.posted_by_user_id !== null &&
      Number(jobRow.posted_by_user_id) === Number(authUserId)
    ) {
      return {
        ok: false,
        status: 400,
        error: 'You cannot apply to your own job listing.',
      };
    }

    const validation = validateJobApplicationInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const existing = findApplicationStmt.get(id, Number(authUserId));
    if (existing) {
      return {
        ok: false,
        status: 409,
        error: 'You have already applied to this job.',
      };
    }

    try {
      const result = insertApplicationStmt.run(
        id,
        Number(authUserId),
        validation.data.coverNote
      );
      const created = findApplicationStmt.get(id, Number(authUserId));
      const updatedJob = findJobByIdStmt.get(Number(authUserId), id);
      const applicationId = created?.id ?? Number(result.lastInsertRowid);
      if (notificationService && jobRow.posted_by_user_id !== null) {
        const applicantRow = findUserNameByIdStmt.get(Number(authUserId));
        notificationService.notifyNewApplication({
          posterUserId: jobRow.posted_by_user_id,
          applicantName: applicantRow?.full_name || 'A candidate',
          jobTitle: jobRow.title,
          jobId: id,
          applicationId,
        });
      }
      return {
        ok: true,
        status: 201,
        application: {
          id: applicationId,
          jobId: id,
          coverNote: created?.cover_note ?? validation.data.coverNote,
          status: created?.status ?? 'Submitted',
          appliedAt: created?.applied_at ?? new Date().toISOString(),
        },
        job: mapJob(updatedJob, authUserId),
      };
    } catch (err) {
      const msg = String(err && err.message ? err.message : '');
      if (msg.includes('UNIQUE constraint failed')) {
        return {
          ok: false,
          status: 409,
          error: 'You have already applied to this job.',
        };
      }
      throw err;
    }
  }

  function listUserApplications(authUserId) {
    return listUserApplicationsStmt.all(Number(authUserId)).map((row) => ({
      id: row.id,
      jobId: row.job_id,
      title: row.title,
      company: row.company,
      category: row.category,
      location: row.location,
      salaryRange: row.salary_range,
      coverNote: row.cover_note,
      status: row.status,
      reviewNote: row.review_note || '',
      appliedAt: row.applied_at,
      statusUpdatedAt: row.status_updated_at || row.applied_at,
    }));
  }

  function listPosterApplications(authUserId, { status = '', jobId = '' } = {}) {
    const ownerId = Number(authUserId);
    const cleanStatus = typeof status === 'string' ? status.trim() : '';
    const numericJobId = jobId !== '' && jobId !== undefined ? Number(jobId) : null;

    const conditions = ['j.posted_by_user_id = ?'];
    const params = [ownerId];

    if (cleanStatus && cleanStatus.toLowerCase() !== 'all') {
      conditions.push('LOWER(a.status) = LOWER(?)');
      params.push(cleanStatus);
    }

    if (numericJobId !== null && Number.isInteger(numericJobId) && numericJobId > 0) {
      conditions.push('a.job_id = ?');
      params.push(numericJobId);
    }

    const sql = `
      SELECT a.id, a.job_id, a.user_id, a.cover_note, a.status, a.review_note,
             a.applied_at, a.status_updated_at,
             j.title AS job_title, j.company AS job_company,
             u.full_name AS applicant_name, u.email AS applicant_email,
             u.phone AS applicant_phone, u.headline AS applicant_headline,
             u.skills AS applicant_skills, u.share_contact_on_apply
      FROM job_applications a
      JOIN jobs j ON j.id = a.job_id
      JOIN users u ON u.id = a.user_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY a.id DESC
      LIMIT 100
    `;

    const applications = db.prepare(sql).all(...params).map((row) => {
      const shareContact = Boolean(row.share_contact_on_apply ?? 1);
      return {
        id: row.id,
        jobId: row.job_id,
        jobTitle: row.job_title,
        jobCompany: row.job_company,
        applicantId: row.user_id,
        name: row.applicant_name,
        email: shareContact ? row.applicant_email : maskEmail(row.applicant_email),
        phone: shareContact ? row.applicant_phone : maskPhone(row.applicant_phone),
        contactMasked: !shareContact,
        headline: row.applicant_headline || '',
        skills: row.applicant_skills || '',
        coverNote: row.cover_note,
        status: row.status,
        reviewNote: row.review_note || '',
        appliedAt: row.applied_at,
        statusUpdatedAt: row.status_updated_at || row.applied_at,
      };
    });

    const countsRows = db
      .prepare(`
        SELECT a.status, COUNT(*) AS count
        FROM job_applications a
        JOIN jobs j ON j.id = a.job_id
        WHERE j.posted_by_user_id = ?
        GROUP BY a.status
      `)
      .all(ownerId);

    const statusCounts = { total: 0 };
    for (const row of countsRows) {
      const c = Number(row.count);
      statusCounts[row.status] = c;
      statusCounts.total += c;
    }

    return { applications, statusCounts };
  }

  function listJobApplicants(authUserId, jobId) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }
    const jobRow = findRawJobByIdStmt.get(id);
    if (!jobRow) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    if (
      jobRow.posted_by_user_id === null ||
      Number(jobRow.posted_by_user_id) !== Number(authUserId)
    ) {
      return {
        ok: false,
        status: 403,
        error: 'Only the job poster can view applicants for this listing.',
      };
    }

    const applicants = listJobApplicantsStmt.all(id).map((row) => {
      const shareContact = Boolean(row.share_contact_on_apply ?? 1);
      return {
        id: row.id,
        jobId: row.job_id,
        applicantId: row.user_id,
        name: row.applicant_name,
        email: shareContact ? row.applicant_email : maskEmail(row.applicant_email),
        phone: shareContact ? row.applicant_phone : maskPhone(row.applicant_phone),
        contactMasked: !shareContact,
        headline: row.applicant_headline || '',
        skills: row.applicant_skills || '',
        coverNote: row.cover_note,
        status: row.status,
        reviewNote: row.review_note || '',
        appliedAt: row.applied_at,
        statusUpdatedAt: row.status_updated_at || row.applied_at,
      };
    });

    return { ok: true, status: 200, applicants };
  }

  function updateApplicationStatus(authUserId, applicationId, payload) {
    const id = Number(applicationId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid application ID.' };
    }

    const validation = validateApplicationStatusInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const appRow = findApplicationWithJobStmt.get(id);
    if (!appRow) {
      return { ok: false, status: 404, error: 'Application not found.' };
    }

    const nextStatus = validation.data.status;
    const isPoster =
      appRow.posted_by_user_id !== null &&
      Number(appRow.posted_by_user_id) === Number(authUserId);
    const isApplicant = Number(appRow.user_id) === Number(authUserId);

    if (nextStatus === 'Withdrawn') {
      if (!isApplicant) {
        return {
          ok: false,
          status: 403,
          error: 'Only the applicant can withdraw this application.',
        };
      }
      if (['Withdrawn', 'Accepted', 'Rejected'].includes(appRow.status)) {
        return {
          ok: false,
          status: 400,
          error: `Cannot withdraw an application with status "${appRow.status}".`,
        };
      }
    } else {
      if (!isPoster) {
        return {
          ok: false,
          status: 403,
          error: 'Only the job poster can update application status.',
        };
      }
      if (appRow.status === 'Withdrawn') {
        return {
          ok: false,
          status: 400,
          error: 'Cannot update a withdrawn application.',
        };
      }
    }

    const nextReviewNote =
      validation.data.reviewNote !== undefined
        ? validation.data.reviewNote
        : appRow.review_note || '';

    updateApplicationStatusStmt.run(nextStatus, nextReviewNote, id);
    const updated = findApplicationWithJobStmt.get(id);
    if (notificationService) {
      if (nextStatus === 'Withdrawn' && updated.posted_by_user_id !== null) {
        notificationService.notifyStatusUpdate({
          recipientUserId: updated.posted_by_user_id,
          jobTitle: updated.job_title,
          status: nextStatus,
          jobId: updated.job_id,
          applicationId: updated.id,
          isWithdrawal: true,
          applicantName: updated.applicant_name || 'An applicant',
        });
      } else if (nextStatus !== 'Withdrawn') {
        notificationService.notifyStatusUpdate({
          recipientUserId: updated.user_id,
          jobTitle: updated.job_title,
          status: nextStatus,
          reviewNote: nextReviewNote,
          jobId: updated.job_id,
          applicationId: updated.id,
        });
      }
    }
    return {
      ok: true,
      status: 200,
      application: {
        id: updated.id,
        jobId: updated.job_id,
        coverNote: updated.cover_note,
        status: updated.status,
        reviewNote: updated.review_note || '',
        appliedAt: updated.applied_at,
        statusUpdatedAt: updated.status_updated_at || updated.applied_at,
      },
    };
  }

  function createJob(authUser, payload) {
    const validation = validateJobPostInput(payload, authUser.name);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const job = validation.data;
    const postedAt = new Date().toISOString();

    try {
      const result = insertJobStmt.run(
        job.title,
        job.company,
        job.category,
        job.location,
        job.workMode,
        job.employmentType,
        job.salaryRange,
        job.experienceLevel,
        job.description,
        job.skills,
        job.contactEmail,
        job.contactPhone,
        Number(authUser.id),
        postedAt
      );
      const created = findJobByIdStmt.get(Number(authUser.id), result.lastInsertRowid);
      const mapped = mapJob(created, authUser.id);
      if (notificationService) {
        notificationService.notifyNewJob(mapped, authUser.id);
      }
      return {
        ok: true,
        status: 201,
        job: mapped,
      };
    } catch (err) {
      const msg = String(err && err.message ? err.message : '');
      if (msg.includes('UNIQUE constraint failed')) {
        return {
          ok: false,
          status: 409,
          error: 'A job with this title and company already exists.',
          fields: { title: 'A job with this title and company already exists.' },
        };
      }
      throw err;
    }
  }

  function deleteJob(authUserId, jobId) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }
    const existing = findRawJobByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    if (
      existing.posted_by_user_id === null ||
      Number(existing.posted_by_user_id) !== Number(authUserId)
    ) {
      return {
        ok: false,
        status: 403,
        error: 'You can only delete jobs that you posted.',
      };
    }
    deleteJobStmt.run(id, Number(authUserId));
    return { ok: true, status: 200 };
  }

  function getDashboardData({ category = '', location = '', query = '' } = {}, viewerUserId = null) {
    const categories = listCategories();
    const locations = listLocations();
    const totalJobs = Number(countActiveJobsStmt.get().total);
    const recentJobs = listRecentJobs(4, viewerUserId);
    const availableJobs = listJobs({ category, location, query }, viewerUserId);

    return {
      summary: {
        totalJobs,
        recentJobsCount: recentJobs.length,
        categoriesCount: categories.length,
        locationsCount: locations.length,
        matchingJobsCount: availableJobs.length,
      },
      categories,
      locations,
      recentJobs,
      availableJobs,
    };
  }

  return {
    listCategories,
    listLocations,
    listJobs,
    listMyJobs,
    listRecentJobs,
    getJobById,
    createJob,
    updateJob,
    updateJobStatus,
    deleteJob,
    applyToJob,
    listUserApplications,
    listPosterApplications,
    listJobApplicants,
    updateApplicationStatus,
    getDashboardData,
  };
}

module.exports = { createJobService };
