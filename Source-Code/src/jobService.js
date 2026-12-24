'use strict';

const { validateJobPostInput } = require('./validation');

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapJob(row, viewerUserId = null) {
  const isOwner =
    viewerUserId !== null &&
    row.posted_by_user_id !== null &&
    Number(row.posted_by_user_id) === Number(viewerUserId);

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
    isOwner,
    postedAt: row.posted_at,
  };
}

function createJobService(db) {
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
    SELECT *
    FROM jobs
    WHERE id = ? AND is_active = 1
    LIMIT 1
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
    const row = findJobByIdStmt.get(id);
    if (!row) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    return { ok: true, status: 200, job: mapJob(row, viewerUserId) };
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
      const created = findJobByIdStmt.get(result.lastInsertRowid);
      return {
        ok: true,
        status: 201,
        job: mapJob(created, authUser.id),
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
    const existing = findJobByIdStmt.get(id);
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
    listRecentJobs,
    getJobById,
    createJob,
    deleteJob,
    getDashboardData,
  };
}

module.exports = { createJobService };
