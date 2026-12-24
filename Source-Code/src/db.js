'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function validateSafeDbPath(dbPath) {
  if (dbPath === ':memory:') return;
  const resolvedDb = path.resolve(dbPath);
  const publicDir = path.resolve(__dirname, '..', 'public');
  if (resolvedDb === publicDir || resolvedDb.startsWith(publicDir + path.sep)) {
    throw new Error('Refusing to store SQLite database inside the public webroot.');
  }
}

function openDatabase(dbPath) {
  validateSafeDbPath(dbPath);

  if (dbPath !== ':memory:') {
    const dbDir = path.dirname(dbPath);
    fs.mkdirSync(dbDir, { recursive: true, mode: 0o700 });
  }

  const db = new DatabaseSync(dbPath);

  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
    try {
      fs.chmodSync(dbPath, 0o600);
    } catch {
      // ignore chmod limitations on Windows filesystems
    }
  }
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA secure_delete = ON;');
  db.exec('PRAGMA trusted_schema = OFF;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      headline TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      skills TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'user',
      is_suspended INTEGER NOT NULL DEFAULT 0,
      token_version INTEGER NOT NULL DEFAULT 0,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      profile_visibility TEXT NOT NULL DEFAULT 'public',
      share_contact_on_apply INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);

    CREATE TABLE IF NOT EXISTS profile_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_profile_messages_user_id ON profile_messages(user_id);

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      work_mode TEXT NOT NULL,
      employment_type TEXT NOT NULL,
      salary_range TEXT NOT NULL,
      experience_level TEXT NOT NULL,
      description TEXT NOT NULL,
      skills TEXT NOT NULL,
      contact_email TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      posted_by_user_id INTEGER,
      posted_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE(title, company)
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_category ON jobs(category);
    CREATE INDEX IF NOT EXISTS idx_jobs_posted_at ON jobs(posted_at);

    CREATE TABLE IF NOT EXISTS job_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      cover_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Submitted',
      review_note TEXT NOT NULL DEFAULT '',
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      status_updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE(job_id, user_id),
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_job_applications_job_id ON job_applications(job_id);
    CREATE INDEX IF NOT EXISTS idx_job_applications_user_id ON job_applications(user_id);

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      related_job_id INTEGER,
      related_application_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, id DESC);

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL UNIQUE,
      job_id INTEGER NOT NULL,
      poster_user_id INTEGER NOT NULL,
      applicant_user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (poster_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (applicant_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_conversations_poster ON conversations(poster_user_id);
    CREATE INDEX IF NOT EXISTS idx_conversations_applicant ON conversations(applicant_user_id);

    CREATE TABLE IF NOT EXISTS direct_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender_user_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_direct_messages_conv ON direct_messages(conversation_id, id ASC);

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_user_id INTEGER NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      resolution_note TEXT NOT NULL DEFAULT '',
      resolved_by_user_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (reporter_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (resolved_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, id DESC);

    CREATE TABLE IF NOT EXISTS security_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_role TEXT NOT NULL DEFAULT 'anonymous',
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL DEFAULT '',
      resource_id TEXT NOT NULL DEFAULT '',
      outcome TEXT NOT NULL DEFAULT 'ALLOWED',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_created ON security_audit_logs(id DESC);

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_hash ON password_reset_tokens(token_hash);

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens(expires_at);
  `);

  // Safe migration for databases created before review_note/status_updated_at existed.
  const existingAppColumns = new Set(
    db.prepare('PRAGMA table_info(job_applications)').all().map((col) => col.name)
  );
  for (const [colName, colDef] of [
    ['review_note', "TEXT NOT NULL DEFAULT ''"],
    ['status_updated_at', "TEXT NOT NULL DEFAULT ''"],
  ]) {
    if (!existingAppColumns.has(colName)) {
      db.exec(`ALTER TABLE job_applications ADD COLUMN ${colName} ${colDef};`);
    }
  }

  // Safe migration for databases created before contact/owner columns were added.
  const existingJobColumns = new Set(
    db.prepare('PRAGMA table_info(jobs)').all().map((col) => col.name)
  );
  for (const [colName, colDef] of [
    ['contact_email', "TEXT NOT NULL DEFAULT ''"],
    ['contact_phone', "TEXT NOT NULL DEFAULT ''"],
    ['posted_by_user_id', 'INTEGER'],
    ['status', "TEXT NOT NULL DEFAULT 'Open'"],
  ]) {
    if (!existingJobColumns.has(colName)) {
      db.exec(`ALTER TABLE jobs ADD COLUMN ${colName} ${colDef};`);
    }
  }

  seedInitialJobs(db);

  // Safe migration for databases created before profile columns were added.
  const existingColumns = new Set(
    db.prepare('PRAGMA table_info(users)').all().map((col) => col.name)
  );
  for (const [colName, colDef] of [
    ['headline', "TEXT NOT NULL DEFAULT ''"],
    ['bio', "TEXT NOT NULL DEFAULT ''"],
    ['location', "TEXT NOT NULL DEFAULT ''"],
    ['skills', "TEXT NOT NULL DEFAULT ''"],
    ['role', "TEXT NOT NULL DEFAULT 'user'"],
    ['is_suspended', 'INTEGER NOT NULL DEFAULT 0'],
    ['token_version', 'INTEGER NOT NULL DEFAULT 0'],
    ['failed_login_attempts', 'INTEGER NOT NULL DEFAULT 0'],
    ['locked_until', 'TEXT'],
    ['profile_visibility', "TEXT NOT NULL DEFAULT 'public'"],
    ['share_contact_on_apply', 'INTEGER NOT NULL DEFAULT 1'],
  ]) {
    if (!existingColumns.has(colName)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${colName} ${colDef};`);
    }
  }

  return db;
}

const INITIAL_JOBS = [
  {
    title: 'Frontend Developer',
    company: 'Nimbus Labs',
    category: 'Engineering',
    location: 'Bengaluru, India',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    salary_range: 'INR 8L - 12L',
    experience_level: '1-3 years',
    description:
      'Build accessible, fast responsive web interfaces for Jobora partner portals using modern HTML, CSS, and JavaScript.',
    skills: 'JavaScript, HTML, CSS, Accessibility',
    hoursAgo: 2,
  },
  {
    title: 'Backend Node.js Engineer',
    company: 'CloudStack Systems',
    category: 'Engineering',
    location: 'Hyderabad, India',
    work_mode: 'Remote',
    employment_type: 'Full-time',
    salary_range: 'INR 12L - 18L',
    experience_level: '2-4 years',
    description:
      'Design secure REST APIs, database schemas, and authentication flows with strong automated test coverage.',
    skills: 'Node.js, SQL, REST APIs, Security',
    hoursAgo: 5,
  },
  {
    title: 'Product Designer (UI/UX)',
    company: 'CraftFlow Studio',
    category: 'Design',
    location: 'Mumbai, India',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    salary_range: 'INR 9L - 14L',
    experience_level: '1-3 years',
    description:
      'Own end-to-end wireframes, prototypes, and design systems across mobile and web career workflows.',
    skills: 'Figma, Design Systems, Prototyping, UX Research',
    hoursAgo: 9,
  },
  {
    title: 'Data Analyst',
    company: 'InsightPulse',
    category: 'Data & Analytics',
    location: 'Pune, India',
    work_mode: 'On-site',
    employment_type: 'Full-time',
    salary_range: 'INR 6L - 10L',
    experience_level: '0-2 years',
    description:
      'Analyze hiring funnel metrics, build dashboards, and deliver clear weekly insights to product teams.',
    skills: 'SQL, Excel, Data Visualization, Statistics',
    hoursAgo: 14,
  },
  {
    title: 'Growth Marketing Specialist',
    company: 'BrightPath Careers',
    category: 'Marketing',
    location: 'Chennai, India',
    work_mode: 'Remote',
    employment_type: 'Full-time',
    salary_range: 'INR 5L - 8L',
    experience_level: '1-2 years',
    description:
      'Run candidate acquisition campaigns, SEO content experiments, and email onboarding sequences.',
    skills: 'SEO, Content Marketing, Analytics, Campaigns',
    hoursAgo: 28,
  },
  {
    title: 'Customer Success Associate',
    company: 'TalentBridge',
    category: 'Operations',
    location: 'Coimbatore, India',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    salary_range: 'INR 4L - 6.5L',
    experience_level: '0-2 years',
    description:
      'Support recruiters and job seekers during onboarding, resolve inquiries, and gather product feedback.',
    skills: 'Communication, CRM, Onboarding, Troubleshooting',
    hoursAgo: 42,
  },
  {
    title: 'QA Automation Engineer',
    company: 'VeriSoft Tech',
    category: 'Engineering',
    location: 'Bengaluru, India',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    salary_range: 'INR 7L - 11L',
    experience_level: '1-3 years',
    description:
      'Write reliable API and UI regression test suites and collaborate closely with developers on release quality.',
    skills: 'Test Automation, API Testing, CI/CD, Debugging',
    hoursAgo: 55,
  },
  {
    title: 'Graphic & Brand Designer',
    company: 'PixelMint',
    category: 'Design',
    location: 'Remote',
    work_mode: 'Contract',
    employment_type: 'Part-time',
    salary_range: 'INR 35k - 55k / mo',
    experience_level: '1-2 years',
    description:
      'Create campaign visuals, social banners, and crisp editorial illustrations for brand launches.',
    skills: 'Branding, Typography, Illustration, Layout',
    hoursAgo: 72,
  },
  {
    title: 'HR & Talent Coordinator',
    company: 'PeopleFirst India',
    category: 'Human Resources',
    location: 'Kochi, India',
    work_mode: 'On-site',
    employment_type: 'Full-time',
    salary_range: 'INR 3.8L - 5.5L',
    experience_level: '0-1 years',
    description:
      'Schedule interviews, track candidate pipelines, and assist hiring managers through offer closure.',
    skills: 'Recruiting, Coordination, Scheduling, Documentation',
    hoursAgo: 96,
  },
  {
    title: 'Junior Financial Analyst',
    company: 'FinEdge Advisors',
    category: 'Finance',
    location: 'Delhi NCR, India',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    salary_range: 'INR 6.5L - 9.5L',
    experience_level: '0-2 years',
    description:
      'Prepare monthly variance reports, maintain budget models, and assist leadership with forecasting.',
    skills: 'Financial Modeling, Excel, Reporting, Analysis',
    hoursAgo: 120,
  },
];

function seedInitialJobs(db) {
  const existingCount = db.prepare('SELECT COUNT(*) AS count FROM jobs').get().count;
  if (existingCount > 0) return;

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO jobs (
      title, company, category, location, work_mode,
      employment_type, salary_range, experience_level,
      description, skills, contact_email, contact_phone, posted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const nowMs = Date.now();
  for (const job of INITIAL_JOBS) {
    const postedAt = new Date(nowMs - job.hoursAgo * 60 * 60 * 1000).toISOString();
    const slug = job.company.toLowerCase().replace(/[^a-z0-9]+/g, '');
    insertStmt.run(
      job.title,
      job.company,
      job.category,
      job.location,
      job.work_mode,
      job.employment_type,
      job.salary_range,
      job.experience_level,
      job.description,
      job.skills,
      job.contact_email || `careers@${slug}.example`,
      job.contact_phone || '',
      postedAt
    );
  }
}

module.exports = { openDatabase };
