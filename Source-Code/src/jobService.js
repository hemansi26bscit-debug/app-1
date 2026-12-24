'use strict';

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapJob(row) {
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

  function listCategories() {
    return listCategoriesStmt.all().map((row) => ({
      name: row.name,
      count: Number(row.job_count),
    }));
  }

  function listJobs({ category = '', query = '' } = {}) {
    const cleanCategory = typeof category === 'string' ? category.trim() : '';
    const cleanQuery = typeof query === 'string' ? query.trim().slice(0, 100) : '';

    const conditions = ['is_active = 1'];
    const params = [];

    if (cleanCategory && cleanCategory.toLowerCase() !== 'all') {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(cleanCategory);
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

    return db.prepare(sql).all(...params).map(mapJob);
  }

  function listRecentJobs(limit = 4) {
    const safeLimit = Math.max(1, Math.min(20, Number(limit) || 4));
    return listRecentJobsStmt.all(safeLimit).map(mapJob);
  }

  function getJobById(jobId) {
    const id = Number(jobId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid job ID.' };
    }
    const row = findJobByIdStmt.get(id);
    if (!row) {
      return { ok: false, status: 404, error: 'Job not found.' };
    }
    return { ok: true, status: 200, job: mapJob(row) };
  }

  function getDashboardData({ category = '', query = '' } = {}) {
    const categories = listCategories();
    const totalJobs = Number(countActiveJobsStmt.get().total);
    const recentJobs = listRecentJobs(4);
    const availableJobs = listJobs({ category, query });

    return {
      summary: {
        totalJobs,
        recentJobsCount: recentJobs.length,
        categoriesCount: categories.length,
        matchingJobsCount: availableJobs.length,
      },
      categories,
      recentJobs,
      availableJobs,
    };
  }

  return {
    listCategories,
    listJobs,
    listRecentJobs,
    getJobById,
    getDashboardData,
  };
}

module.exports = { createJobService };
