'use strict';

const TOKEN_STORAGE_KEY = 'jobora_auth_token';

const globalLoader = document.getElementById('global-loader');
const pageContainer = document.getElementById('page-container');
const adminBtn = document.getElementById('admin-btn');
const notificationsBtn = document.getElementById('notifications-btn');
const notificationsBadge = document.getElementById('notifications-badge');
const headerSignoutBtn = document.getElementById('header-signout-btn');
const authTabs = document.getElementById('auth-tabs');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');
const banner = document.getElementById('form-banner');

const loginForm = document.getElementById('login-form');
const loginSubmitBtn = document.getElementById('login-submit-btn');
const toggleLoginPasswordBtn = document.getElementById('toggle-login-password');
const loginPasswordInput = document.getElementById('login-password');
const openForgotBtn = document.getElementById('open-forgot-btn');
const recoveryPanel = document.getElementById('recovery-panel');
const backToLoginBtn = document.getElementById('back-to-login-btn');
const forgotForm = document.getElementById('forgot-form');
const forgotEmailInput = document.getElementById('forgot-email');
const forgotSubmitBtn = document.getElementById('forgot-submit-btn');
const resetForm = document.getElementById('reset-form');
const resetTokenInput = document.getElementById('reset-token');
const resetNewPasswordInput = document.getElementById('reset-new-password');
const resetSubmitBtn = document.getElementById('reset-submit-btn');

const registerForm = document.getElementById('register-form');
const submitBtn = document.getElementById('submit-btn');
const togglePasswordBtn = document.getElementById('toggle-password');
const passwordInput = document.getElementById('password');
const rulesList = document.getElementById('password-rules');

const registeredPanel = document.getElementById('registered-panel');
const registeredSummary = document.getElementById('registered-summary');
const goToLoginBtn = document.getElementById('go-to-login-btn');

const workspacePanel = document.getElementById('workspace-panel');
const tabHome = document.getElementById('tab-home');
const tabFindJobs = document.getElementById('tab-find-jobs');
const tabPostJob = document.getElementById('tab-post-job');
const tabMyJobs = document.getElementById('tab-my-jobs');
const tabApplications = document.getElementById('tab-applications');
const tabProfile = document.getElementById('tab-profile');
const tabMessages = document.getElementById('tab-messages');

const homeView = document.getElementById('home-view');
const jobDetailView = document.getElementById('job-detail-view');
const postJobView = document.getElementById('post-job-view');
const myJobsView = document.getElementById('my-jobs-view');
const applicationsView = document.getElementById('applications-view');
const adminView = document.getElementById('admin-view');
const notificationsView = document.getElementById('notifications-view');

// Admin elements
const adminStatUsers = document.getElementById('admin-stat-users');
const adminStatSuspended = document.getElementById('admin-stat-suspended');
const adminStatJobs = document.getElementById('admin-stat-jobs');
const adminStatReports = document.getElementById('admin-stat-reports');
const adminUsersList = document.getElementById('admin-users-list');
const adminJobsList = document.getElementById('admin-jobs-list');
const adminReportStatusFilter = document.getElementById('admin-report-status-filter');
const adminReportsList = document.getElementById('admin-reports-list');
const adminRoleBreakdown = document.getElementById('admin-role-breakdown');
const adminRbacMatrix = document.getElementById('admin-rbac-matrix');
const adminAuditOutcomeFilter = document.getElementById('admin-audit-outcome-filter');
const adminAuditActionFilter = document.getElementById('admin-audit-action-filter');
const adminAuditLogs = document.getElementById('admin-audit-logs');
const reportJobBtn = document.getElementById('report-job-btn');
const profileView = document.getElementById('profile-view');
const messagesView = document.getElementById('messages-view');
const findJobsSection = document.getElementById('find-jobs-section');

// Notifications elements
const notifUnreadOnly = document.getElementById('notif-unread-only');
const markAllReadBtn = document.getElementById('mark-all-read-btn');
const notificationsList = document.getElementById('notifications-list');

// Dashboard elements
const statTotalJobs = document.getElementById('stat-total-jobs');
const statRecentJobs = document.getElementById('stat-recent-jobs');
const statCategories = document.getElementById('stat-categories');
const categoriesBar = document.getElementById('categories-bar');
const resetFiltersBtn = document.getElementById('reset-filters-btn');
const recentJobsList = document.getElementById('recent-jobs-list');
const availableJobsList = document.getElementById('available-jobs-list');
const jobsResultCount = document.getElementById('jobs-result-count');
const jobSearchForm = document.getElementById('job-search-form');
const jobSearchInput = document.getElementById('job-search-input');
const jobCategoryFilter = document.getElementById('job-category-filter');
const jobLocationFilter = document.getElementById('job-location-filter');

// Dedicated Job Detail elements
const detailJobTitle = document.getElementById('detail-job-title');
const detailJobCompany = document.getElementById('detail-job-company');
const detailJobCategory = document.getElementById('detail-job-category');
const detailJobStatus = document.getElementById('detail-job-status');
const detailJobSalary = document.getElementById('detail-job-salary');
const detailJobLocation = document.getElementById('detail-job-location');
const detailJobAppCount = document.getElementById('detail-job-app-count');
const detailJobMeta = document.getElementById('detail-job-meta');
const detailJobDescription = document.getElementById('detail-job-description');
const detailJobSkills = document.getElementById('detail-job-skills');
const detailJobPoster = document.getElementById('detail-job-poster');
const detailJobContact = document.getElementById('detail-job-contact');
const detailJobPosted = document.getElementById('detail-job-posted');
const deleteJobBtn = document.getElementById('delete-job-btn');
const closeJobDetailBtn = document.getElementById('close-job-detail-btn');

// Apply & Applicants elements
const applyStatusBox = document.getElementById('apply-status-box');
const applyOwnerNote = document.getElementById('apply-owner-note');
const applyForm = document.getElementById('apply-form');
const applyCoverNote = document.getElementById('apply-cover-note');
const applySubmitBtn = document.getElementById('apply-submit-btn');
const jobApplicantsSection = document.getElementById('job-applicants-section');
const jobApplicantsList = document.getElementById('job-applicants-list');

// My Jobs elements
const myJobsCount = document.getElementById('my-jobs-count');
const myJobsStats = document.getElementById('my-jobs-stats');
const myJobsList = document.getElementById('my-jobs-list');
const editJobForm = document.getElementById('edit-job-form');
const cancelEditJobBtn = document.getElementById('cancel-edit-job-btn');
const saveEditJobBtn = document.getElementById('save-edit-job-btn');
const posterAppsCount = document.getElementById('poster-apps-count');
const posterAppStats = document.getElementById('poster-app-stats');
const posterAppStatusFilter = document.getElementById('poster-app-status-filter');
const posterAppJobFilter = document.getElementById('poster-app-job-filter');
const posterApplicationsList = document.getElementById('poster-applications-list');

// Applications elements
const applicationsCount = document.getElementById('applications-count');
const applicationsList = document.getElementById('applications-list');

// Post a Job elements
const postJobForm = document.getElementById('post-job-form');
const postJobSubmitBtn = document.getElementById('post-job-submit-btn');

// Profile elements
const profileForm = document.getElementById('profile-form');
const profileMeta = document.getElementById('profile-meta');
const saveProfileBtn = document.getElementById('save-profile-btn');
const verifySessionBtn = document.getElementById('verify-session-btn');
const logoutAllBtn = document.getElementById('logout-all-btn');
const deleteAccountForm = document.getElementById('delete-account-form');
const deleteAccountPasswordInput = document.getElementById('delete-account-password');
const deleteAccountBtn = document.getElementById('delete-account-btn');

// Messages elements
const conversationsCount = document.getElementById('conversations-count');
const conversationsList = document.getElementById('conversations-list');
const conversationThread = document.getElementById('conversation-thread');
const threadTitle = document.getElementById('thread-title');
const threadSubtitle = document.getElementById('thread-subtitle');
const closeThreadBtn = document.getElementById('close-thread-btn');
const dmMessagesList = document.getElementById('dm-messages-list');
const dmForm = document.getElementById('dm-form');
const dmInput = document.getElementById('dm-input');
const dmSendBtn = document.getElementById('dm-send-btn');
const messageForm = document.getElementById('message-form');
const newMessageInput = document.getElementById('new-message-content');
const postMessageBtn = document.getElementById('post-message-btn');
const messagesList = document.getElementById('messages-list');

const REGISTER_FIELDS = ['name', 'email', 'phone', 'password'];
const LOGIN_FIELDS = ['login-email', 'login-password'];
const PROFILE_FIELDS = [
  'profile-name',
  'profile-phone',
  'profile-headline',
  'profile-location',
  'profile-skills',
  'profile-bio',
];
const JOB_FORM_FIELDS = [
  'job-title',
  'job-company',
  'job-category',
  'job-location',
  'job-salary',
  'job-experience',
  'job-work-mode',
  'job-employment-type',
  'job-contact-email',
  'job-contact-phone',
  'job-skills',
  'job-description',
];
const JOB_ERROR_MAP = {
  title: 'job-title',
  company: 'job-company',
  category: 'job-category',
  location: 'job-location',
  salary: 'job-salary',
  experienceLevel: 'job-experience',
  workMode: 'job-work-mode',
  employmentType: 'job-employment-type',
  contactEmail: 'job-contact-email',
  contactPhone: 'job-contact-phone',
  skills: 'job-skills',
  description: 'job-description',
};
const JOB_STATUS_OPTIONS = ['Open', 'Assigned', 'Completed'];

const EMPLOYER_STATUS_OPTIONS = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview',
  'Accepted',
  'Rejected',
];

let currentTokenExpiry = '';
let currentUser = null;
let editingMessageId = null;
let selectedCategory = 'All';
let selectedLocation = 'All';
let currentQuery = '';
let activeDetailJobId = null;
let editingJobId = null;
let activeConversationId = null;
let lastListTab = 'home';
let cachedMyJobs = [];

const EDIT_JOB_ERROR_MAP = {
  title: 'edit-job-title',
  company: 'edit-job-company',
  category: 'edit-job-category',
  location: 'edit-job-location',
  salary: 'edit-job-salary',
  experienceLevel: 'edit-job-experience',
  contactEmail: 'edit-job-contact-email',
  contactPhone: 'edit-job-contact-phone',
  description: 'edit-job-description',
};

let activeRequests = 0;

function setLoadingDelta(delta) {
  activeRequests = Math.max(0, activeRequests + delta);
  if (globalLoader) {
    globalLoader.hidden = activeRequests === 0;
  }
}

function setBanner(message, type = 'error', retryHandler = null) {
  if (!message) {
    banner.hidden = true;
    banner.textContent = '';
    banner.classList.remove('success');
    return;
  }
  banner.textContent = message;
  banner.classList.toggle('success', type === 'success');
  if (typeof retryHandler === 'function') {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'banner-retry-btn';
    retryBtn.textContent = 'Retry';
    retryBtn.addEventListener('click', () => {
      setBanner('');
      retryHandler();
    });
    banner.appendChild(retryBtn);
  }
  banner.hidden = false;
}

window.addEventListener('unhandledrejection', (event) => {
  event.preventDefault();
  setBanner('An unexpected error occurred. Please try again.');
});

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(`${inputId}-error`);
  if (!input || !errorEl) return;

  errorEl.textContent = message || '';
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function clearErrors() {
  setBanner('');
  for (const field of [
    ...REGISTER_FIELDS,
    ...LOGIN_FIELDS,
    ...PROFILE_FIELDS,
    ...JOB_FORM_FIELDS,
    'apply-cover-note',
    'new-message-content',
  ]) {
    setFieldError(field, '');
  }
}

function getStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function setStoredToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage restrictions
  }
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const controller = new AbortController();
  const timeoutMs = Number(options.timeoutMs || 15000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  setLoadingDelta(1);
  try {
    const response = await fetch(path, { ...options, headers, signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Request timed out. Please check your connection and retry.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    setLoadingDelta(-1);
  }
}

function formatRelativeTime(isoString) {
  const timestamp = Date.parse(isoString);
  if (!Number.isFinite(timestamp)) return '';
  const diffHours = Math.max(0, Math.floor((Date.now() - timestamp) / (1000 * 60 * 60)));
  if (diffHours < 1) return 'Posted just now';
  if (diffHours < 24) return `Posted ${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `Posted ${diffDays}d ago`;
}

function statusClassName(status) {
  return String(status || 'submitted').toLowerCase().replace(/\s+/g, '-');
}

function switchAuthMode(mode) {
  clearErrors();
  pageContainer.classList.remove('wide');
  adminBtn.hidden = true;
  notificationsBtn.hidden = true;
  headerSignoutBtn.hidden = true;
  workspacePanel.hidden = true;
  registeredPanel.hidden = true;
  authTabs.hidden = false;

  const isLogin = mode === 'login';
  tabLogin.classList.toggle('active', isLogin);
  tabLogin.setAttribute('aria-selected', String(isLogin));
  tabRegister.classList.toggle('active', !isLogin);
  tabRegister.setAttribute('aria-selected', String(!isLogin));

  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
  recoveryPanel.hidden = true;

  pageTitle.textContent = isLogin ? 'Sign in to Jobora' : 'Create your account';
  pageSubtitle.textContent = isLogin
    ? 'Enter your registered email and password to access your account.'
    : 'Register to save jobs, track applications, and manage your Jobora profile.';
}

function hideAllWorkspaceViews() {
  homeView.hidden = true;
  jobDetailView.hidden = true;
  postJobView.hidden = true;
  myJobsView.hidden = true;
  applicationsView.hidden = true;
  adminView.hidden = true;
  notificationsView.hidden = true;
  profileView.hidden = true;
  messagesView.hidden = true;
}

function switchWorkspaceTab(tab) {
  setBanner('');
  hideAllWorkspaceViews();

  const tabButtons = {
    home: tabHome,
    findJobs: tabFindJobs,
    postJob: tabPostJob,
    myJobs: tabMyJobs,
    applications: tabApplications,
    profile: tabProfile,
    messages: tabMessages,
  };

  for (const [key, btn] of Object.entries(tabButtons)) {
    const active = key === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  }

  const name = currentUser?.name || 'User';

  if (tab === 'home' || tab === 'findJobs') {
    lastListTab = tab;
    homeView.hidden = false;
    pageTitle.textContent = tab === 'home' ? `Home Dashboard — ${name}` : 'Find Jobs';
    pageSubtitle.textContent =
      tab === 'home'
        ? 'Explore available jobs, recent postings, and categories.'
        : 'Search and filter jobs by category and location.';
    loadDashboard().then(() => {
      if (tab === 'findJobs') {
        findJobsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        jobSearchInput.focus();
      }
    });
  } else if (tab === 'postJob') {
    postJobView.hidden = false;
    pageTitle.textContent = 'Post a Job';
    pageSubtitle.textContent = 'Publish a new job listing with validated details and contact info.';
    const contactEmailEl = document.getElementById('job-contact-email');
    if (currentUser?.email && !contactEmailEl.value) {
      contactEmailEl.value = currentUser.email;
    }
  } else if (tab === 'myJobs') {
    lastListTab = 'myJobs';
    myJobsView.hidden = false;
    pageTitle.textContent = 'My Jobs';
    pageSubtitle.textContent = 'View, edit, close/reopen, and manage your posted jobs.';
    loadMyJobs();
  } else if (tab === 'applications') {
    lastListTab = 'applications';
    applicationsView.hidden = false;
    pageTitle.textContent = 'My Applications';
    pageSubtitle.textContent = 'Track your submitted applications and status updates.';
    loadApplications();
  } else if (tab === 'admin') {
    adminView.hidden = false;
    pageTitle.textContent = 'Admin Dashboard';
    pageSubtitle.textContent = 'Manage users, moderate jobs, and review reports.';
    loadAdminDashboard();
  } else if (tab === 'notifications') {
    lastListTab = 'notifications';
    notificationsView.hidden = false;
    pageTitle.textContent = 'Notifications';
    pageSubtitle.textContent = 'Updates for new job posts, applications, and status changes.';
    loadNotifications();
  } else if (tab === 'profile') {
    profileView.hidden = false;
    pageTitle.textContent = `Welcome, ${name}`;
    pageSubtitle.textContent = 'View and update your personal Jobora profile.';
    loadProfile(false);
  } else if (tab === 'messages') {
    messagesView.hidden = false;
    pageTitle.textContent = `Welcome, ${name}`;
    pageSubtitle.textContent = 'Post updates — you can only edit or delete your own messages.';
    loadMessages();
  }
}

function enterWorkspace(user, expiresAt) {
  currentUser = user;
  if (expiresAt) currentTokenExpiry = expiresAt;
  pageContainer.classList.add('wide');
  authTabs.hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  registeredPanel.hidden = true;
  adminBtn.hidden = user?.role !== 'admin';
  notificationsBtn.hidden = false;
  headerSignoutBtn.hidden = false;
  workspacePanel.hidden = false;
  refreshUnreadBadge();
  switchWorkspaceTab('home');
}

function populateProfileForm(profile) {
  document.getElementById('profile-name').value = profile.name || '';
  document.getElementById('profile-email').value = profile.email || '';
  document.getElementById('profile-phone').value = profile.phone || '';
  document.getElementById('profile-headline').value = profile.headline || '';
  document.getElementById('profile-location').value = profile.location || '';
  document.getElementById('profile-skills').value = profile.skills || '';
  document.getElementById('profile-bio').value = profile.bio || '';
  const visEl = document.getElementById('profile-visibility');
  if (visEl) visEl.value = profile.profileVisibility || 'public';
  const shareEl = document.getElementById('profile-share-contact');
  if (shareEl) shareEl.checked = profile.shareContactOnApply !== false;

  const updated = profile.updatedAt ? new Date(profile.updatedAt).toLocaleString() : '—';
  const expiry = currentTokenExpiry ? new Date(currentTokenExpiry).toLocaleString() : '—';
  profileMeta.textContent = `Profile last updated: ${updated} · Session expires: ${expiry}`;
}

function bindPasswordToggle(button, input) {
  button.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    button.textContent = showing ? 'Show' : 'Hide';
    button.setAttribute('aria-pressed', String(!showing));
    button.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });
}

function updatePasswordRules(value) {
  const checks = {
    length: value.length >= 8 && value.length <= 128,
    lower: /[a-z]/.test(value),
    upper: /[A-Z]/.test(value),
    digit: /\d/.test(value),
    special: /[^A-Za-z0-9\s]/.test(value),
  };

  for (const [rule, passed] of Object.entries(checks)) {
    const li = rulesList.querySelector(`[data-rule="${rule}"]`);
    if (li) li.classList.toggle('met', passed);
  }
}

function validateRegisterClient(data) {
  const errors = {};
  const name = data.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 100) {
    errors.name = 'Full name must be between 2 and 100 characters.';
  }
  const email = data.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  const rawPhone = data.phone.trim();
  const digits = rawPhone.replace(/\D/g, '');
  if (!/^[+\d\s().-]+$/.test(rawPhone) || digits.length < 10 || digits.length > 15) {
    errors.phone = 'Phone number must contain between 10 and 15 digits.';
  }
  const pw = data.password;
  if (
    pw.length < 8 ||
    pw.length > 128 ||
    !/[a-z]/.test(pw) ||
    !/[A-Z]/.test(pw) ||
    !/\d/.test(pw) ||
    !/[^A-Za-z0-9\s]/.test(pw)
  ) {
    errors.password =
      'Password must be 8-128 characters with upper, lower, number, and special character.';
  }
  return errors;
}

function validateLoginClient(data) {
  const errors = {};
  const email = data.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors['login-email'] = 'Enter a valid email address.';
  }
  if (!data.password) {
    errors['login-password'] = 'Password is required.';
  }
  return errors;
}

async function handleUnauthorized(data) {
  setStoredToken('');
  currentTokenExpiry = '';
  currentUser = null;
  switchAuthMode('login');
  setBanner(data.error || 'Session expired. Please sign in again.');
}

// Job card & dashboard rendering
function createJobCard(job, compact = false) {
  const card = document.createElement('article');
  card.className = 'job-card';

  const top = document.createElement('div');
  top.className = 'job-card-top';

  const titleWrap = document.createElement('div');
  const title = document.createElement('h3');
  title.className = 'job-title';
  title.textContent = job.title;

  const company = document.createElement('p');
  company.className = 'job-company';
  company.textContent = job.company;
  titleWrap.append(title, company);

  const badge = document.createElement('span');
  badge.className = 'job-badge';
  badge.textContent = job.category;

  top.append(titleWrap, badge);

  const meta = document.createElement('div');
  meta.className = 'job-meta-row';
  for (const text of [job.location, job.workMode, job.employmentType, formatRelativeTime(job.postedAt)]) {
    if (!text) continue;
    const span = document.createElement('span');
    span.textContent = text;
    meta.appendChild(span);
  }

  card.append(top, meta);

  if (!compact && Array.isArray(job.skills) && job.skills.length > 0) {
    const skillsRow = document.createElement('div');
    skillsRow.className = 'skill-chips';
    for (const skill of job.skills) {
      const chip = document.createElement('span');
      chip.className = 'skill-chip';
      chip.textContent = skill;
      skillsRow.appendChild(chip);
    }
    card.appendChild(skillsRow);
  }

  const footer = document.createElement('div');
  footer.className = 'job-footer';

  const salary = document.createElement('span');
  salary.className = 'job-salary';
  salary.textContent = job.salaryRange;

  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className = 'action-btn';
  viewBtn.textContent = 'View details';
  viewBtn.addEventListener('click', () => openJobDetail(job.id));

  footer.append(salary, viewBtn);
  card.appendChild(footer);

  return card;
}

function renderFilterOptions(categories, locations) {
  jobCategoryFilter.textContent = '';
  const allCatOpt = document.createElement('option');
  allCatOpt.value = 'All';
  allCatOpt.textContent = 'All categories';
  jobCategoryFilter.appendChild(allCatOpt);
  for (const cat of categories) {
    const opt = document.createElement('option');
    opt.value = cat.name;
    opt.textContent = `${cat.name} (${cat.count})`;
    jobCategoryFilter.appendChild(opt);
  }
  jobCategoryFilter.value = selectedCategory;

  jobLocationFilter.textContent = '';
  const allLocOpt = document.createElement('option');
  allLocOpt.value = 'All';
  allLocOpt.textContent = 'All locations';
  jobLocationFilter.appendChild(allLocOpt);
  for (const loc of locations) {
    const opt = document.createElement('option');
    opt.value = loc.name;
    opt.textContent = `${loc.name} (${loc.count})`;
    jobLocationFilter.appendChild(opt);
  }
  jobLocationFilter.value = selectedLocation;
}

function renderCategories(categories, totalJobs) {
  categoriesBar.textContent = '';

  const allChip = document.createElement('button');
  allChip.type = 'button';
  allChip.className = `category-chip${selectedCategory === 'All' ? ' active' : ''}`;
  allChip.textContent = `All (${totalJobs})`;
  allChip.addEventListener('click', () => {
    selectedCategory = 'All';
    loadDashboard();
  });
  categoriesBar.appendChild(allChip);

  for (const cat of categories) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `category-chip${selectedCategory.toLowerCase() === cat.name.toLowerCase() ? ' active' : ''}`;
    chip.textContent = `${cat.name} (${cat.count})`;
    chip.addEventListener('click', () => {
      selectedCategory = cat.name;
      loadDashboard();
    });
    categoriesBar.appendChild(chip);
  }

  resetFiltersBtn.hidden =
    selectedCategory === 'All' && selectedLocation === 'All' && !currentQuery;
}

function renderJobList(container, jobs, compact, emptyMessage) {
  container.textContent = '';
  if (!jobs || jobs.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = emptyMessage;
    container.appendChild(empty);
    return;
  }
  for (const job of jobs) {
    container.appendChild(createJobCard(job, compact));
  }
}

function populateJobDetail(job) {
  detailJobTitle.textContent = job.title;
  detailJobCompany.textContent = job.company;
  detailJobCategory.textContent = job.category;
  const currentJobStatus = job.status || 'Open';
  detailJobStatus.textContent = currentJobStatus;
  detailJobStatus.className = `status-pill ${statusClassName(currentJobStatus)}`;
  detailJobSalary.textContent = job.salaryRange;
  detailJobLocation.textContent = job.location;
  detailJobAppCount.textContent = String(job.applicationsCount ?? 0);

  detailJobMeta.textContent = '';
  for (const item of [job.workMode, job.employmentType, job.experienceLevel]) {
    const span = document.createElement('span');
    span.className = 'skill-chip';
    span.textContent = item;
    detailJobMeta.appendChild(span);
  }

  detailJobDescription.textContent = job.description;

  detailJobSkills.textContent = '';
  for (const skill of job.skills || []) {
    const chip = document.createElement('span');
    chip.className = 'skill-chip';
    chip.textContent = skill;
    detailJobSkills.appendChild(chip);
  }

  detailJobPoster.textContent = '';
  if (job.poster) {
    const nameEl = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = job.poster.name;
    nameEl.appendChild(strong);
    if (job.poster.isVerifiedEmployer) {
      const badge = document.createElement('span');
      badge.className = 'job-badge';
      badge.style.marginLeft = '8px';
      badge.textContent = 'Verified Employer';
      nameEl.appendChild(badge);
    }
    detailJobPoster.appendChild(nameEl);

    if (job.poster.headline) {
      const headlineEl = document.createElement('p');
      headlineEl.className = 'job-company';
      headlineEl.textContent = job.poster.headline;
      detailJobPoster.appendChild(headlineEl);
    }
  }

  detailJobContact.textContent = '';
  if (job.contactEmail) {
    const p = document.createElement('p');
    p.textContent = `Email: ${job.contactEmail}`;
    detailJobContact.appendChild(p);
  }
  if (job.contactPhone) {
    const p = document.createElement('p');
    p.textContent = `Phone: ${job.contactPhone}`;
    detailJobContact.appendChild(p);
  }

  detailJobPosted.textContent = `${formatRelativeTime(job.postedAt)} (${new Date(job.postedAt).toLocaleDateString()})`;
  deleteJobBtn.hidden = !job.isOwner;
  reportJobBtn.hidden = Boolean(job.isOwner);

  // Apply section state
  applyStatusBox.hidden = true;
  applyOwnerNote.hidden = true;
  applyForm.hidden = true;

  if (job.isOwner) {
    applyOwnerNote.textContent =
      currentJobStatus === 'Completed'
        ? 'This job is marked Completed (status locked). Review applicants below.'
        : `You posted this job (status: ${currentJobStatus}). Review applicants below.`;
    applyOwnerNote.hidden = false;
  } else if (job.hasApplied) {
    applyStatusBox.textContent = 'You have already applied for this job. Track its status in Applications.';
    applyStatusBox.hidden = false;
  } else if (currentUser && currentUser.role === 'poster') {
    applyOwnerNote.textContent = 'Poster accounts can publish and manage jobs but cannot submit applications.';
    applyOwnerNote.hidden = false;
  } else if (currentJobStatus !== 'Open' || !job.isActive) {
    applyOwnerNote.textContent = `This job is ${currentJobStatus} and no longer accepting applications.`;
    applyOwnerNote.hidden = false;
  } else {
    applyForm.hidden = false;
  }
}

async function loadJobApplicants(jobId) {
  jobApplicantsSection.hidden = true;
  try {
    const { response, data } = await apiFetch(`/api/jobs/${jobId}/applications`);
    if (!response.ok) return;

    jobApplicantsSection.hidden = false;
    jobApplicantsList.textContent = '';

    if (!data.applicants || data.applicants.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No applications received yet.';
      jobApplicantsList.appendChild(empty);
      return;
    }

    for (const applicant of data.applicants) {
      const card = document.createElement('article');
      card.className = 'message-card';

      const row = document.createElement('div');
      row.className = 'applicant-row';

      const info = document.createElement('div');
      const name = document.createElement('p');
      name.className = 'message-author';
      name.style.margin = '0 0 2px';
      name.textContent = applicant.headline
        ? `${applicant.name} · ${applicant.headline}`
        : applicant.name;
      const contact = document.createElement('p');
      contact.className = 'message-time';
      contact.style.margin = '0';
      contact.textContent = `${applicant.email} · ${applicant.phone}`;
      info.append(name, contact);

      const statusSelect = document.createElement('select');
      statusSelect.setAttribute('aria-label', `Update status for ${applicant.name}`);
      for (const st of EMPLOYER_STATUS_OPTIONS) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        statusSelect.appendChild(opt);
      }
      if (!EMPLOYER_STATUS_OPTIONS.includes(applicant.status)) {
        const extra = document.createElement('option');
        extra.value = applicant.status;
        extra.textContent = applicant.status;
        statusSelect.appendChild(extra);
      }
      statusSelect.value = applicant.status;
      statusSelect.addEventListener('change', async () => {
        const res = await apiFetch(`/api/applications/${applicant.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: statusSelect.value }),
        });
        if (!res.response.ok) {
          setBanner(res.data.error || 'Could not update applicant status.');
          statusSelect.value = applicant.status;
          return;
        }
        applicant.status = statusSelect.value;
        setBanner(`Updated ${applicant.name}'s status to ${statusSelect.value}.`, 'success');
      });

      row.append(info, statusSelect);
      card.appendChild(row);

      if (applicant.coverNote) {
        const note = document.createElement('p');
        note.className = 'message-body';
        note.style.marginTop = '8px';
        note.textContent = applicant.coverNote;
        card.appendChild(note);
      }

      jobApplicantsList.appendChild(card);
    }
  } catch {
    // ignore applicant load errors
  }
}

async function openJobDetail(jobId) {
  setBanner('');
  setFieldError('apply-cover-note', '');
  try {
    const { response, data } = await apiFetch(`/api/jobs/${jobId}`);
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Could not load job details.');
      return;
    }
    activeDetailJobId = data.job.id;
    hideAllWorkspaceViews();
    jobDetailView.hidden = false;
    pageTitle.textContent = 'Job Details';
    pageSubtitle.textContent = `${data.job.company} · ${data.job.location}`;
    populateJobDetail(data.job);
    if (data.job.isOwner) {
      await loadJobApplicants(data.job.id);
    } else {
      jobApplicantsSection.hidden = true;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch {
    setBanner('Network error while loading job details.');
  }
}

async function loadDashboard() {
  const params = new URLSearchParams();
  if (selectedCategory && selectedCategory !== 'All') {
    params.set('category', selectedCategory);
  }
  if (selectedLocation && selectedLocation !== 'All') {
    params.set('location', selectedLocation);
  }
  if (currentQuery) params.set('q', currentQuery);
  const suffix = params.toString() ? `?${params.toString()}` : '';

  try {
    const { response, data } = await apiFetch(`/api/dashboard${suffix}`);
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Failed to load dashboard.');
      return;
    }
    statTotalJobs.textContent = String(data.summary.totalJobs);
    statRecentJobs.textContent = String(data.summary.recentJobsCount);
    statCategories.textContent = String(data.summary.categoriesCount);

    renderCategories(data.categories || [], data.summary.totalJobs);
    renderFilterOptions(data.categories || [], data.locations || []);
    renderJobList(recentJobsList, data.recentJobs, true, 'No recent jobs available.');
    renderJobList(
      availableJobsList,
      data.availableJobs,
      false,
      'No jobs matched your selected category, location, or search query.'
    );
    jobsResultCount.textContent = `${data.summary.matchingJobsCount} of ${data.summary.totalJobs} shown`;
  } catch {
    setBanner('Network error while loading dashboard.');
  }
}

function openEditJobForm(job) {
  editingJobId = job.id;
  for (const fieldId of Object.values(EDIT_JOB_ERROR_MAP)) {
    setFieldError(fieldId, '');
  }
  document.getElementById('edit-job-title').value = job.title || '';
  document.getElementById('edit-job-company').value = job.company || '';
  document.getElementById('edit-job-category').value = job.category || 'Engineering';
  document.getElementById('edit-job-location').value = job.location || '';
  document.getElementById('edit-job-salary').value = job.salaryRange || '';
  document.getElementById('edit-job-experience').value = job.experienceLevel || '';
  document.getElementById('edit-job-work-mode').value = job.workMode || 'Hybrid';
  document.getElementById('edit-job-employment-type').value = job.employmentType || 'Full-time';
  document.getElementById('edit-job-contact-email').value = job.contactEmail || '';
  document.getElementById('edit-job-contact-phone').value = job.contactPhone || '';
  document.getElementById('edit-job-skills').value = Array.isArray(job.skills)
    ? job.skills.join(', ')
    : job.skills || '';
  document.getElementById('edit-job-description').value = job.description || '';
  editJobForm.hidden = false;
  editJobForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadMyJobs() {
  try {
    const { response, data } = await apiFetch('/api/my-jobs');
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Failed to load your posted jobs.');
      return;
    }

    const jobs = data.jobs || [];
    const jobCounts = data.statusCounts || { total: jobs.length, Open: 0, Assigned: 0, Completed: 0 };
    cachedMyJobs = jobs;
    myJobsCount.textContent = `${jobs.length} posted`;
    myJobsStats.textContent = '';
    for (const [label, val] of [
      ['Total', jobCounts.total || 0],
      ['Open', jobCounts.Open || 0],
      ['Assigned', jobCounts.Assigned || 0],
      ['Completed', jobCounts.Completed || 0],
    ]) {
      const chip = document.createElement('span');
      chip.className = 'job-badge';
      chip.textContent = `${label}: ${val}`;
      myJobsStats.appendChild(chip);
    }
    myJobsList.textContent = '';

    renderPosterJobFilter(jobs);
    await loadPosterApplications();

    if (jobs.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'You have not posted any jobs yet. Use "Post a Job" to publish your first listing.';
      myJobsList.appendChild(empty);
      return;
    }

    for (const job of jobs) {
      const card = document.createElement('article');
      card.className = 'job-card';

      const top = document.createElement('div');
      top.className = 'job-card-top';

      const titleWrap = document.createElement('div');
      const title = document.createElement('h3');
      title.className = 'job-title';
      title.textContent = job.title;
      const company = document.createElement('p');
      company.className = 'job-company';
      company.textContent = `${job.company} · ${job.category}`;
      titleWrap.append(title, company);

      const jobStatus = job.status || 'Open';
      const statusPill = document.createElement('span');
      statusPill.className = `status-pill ${statusClassName(jobStatus)}`;
      statusPill.textContent = job.isActive || jobStatus !== 'Open' ? jobStatus : 'Paused';
      top.append(titleWrap, statusPill);

      const meta = document.createElement('div');
      meta.className = 'job-meta-row';
      for (const text of [
        job.location,
        job.salaryRange,
        `${job.applicationsCount} applicant${job.applicationsCount === 1 ? '' : 's'}`,
        formatRelativeTime(job.postedAt),
      ]) {
        const span = document.createElement('span');
        span.textContent = text;
        meta.appendChild(span);
      }

      const actions = document.createElement('div');
      actions.className = 'message-actions';

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'action-btn';
      viewBtn.textContent = 'View & applicants';
      viewBtn.addEventListener('click', () => openJobDetail(job.id));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'action-btn primary';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => openEditJobForm(job));

      if (jobStatus !== 'Completed') {
        const statusSelect = document.createElement('select');
        statusSelect.className = 'job-status-select';
        statusSelect.setAttribute('aria-label', `Status for ${job.title}`);
        for (const st of JOB_STATUS_OPTIONS) {
          const opt = document.createElement('option');
          opt.value = st;
          opt.textContent = st;
          statusSelect.appendChild(opt);
        }
        statusSelect.value = jobStatus;

        const saveStatusBtn = document.createElement('button');
        saveStatusBtn.type = 'button';
        saveStatusBtn.className = 'action-btn';
        saveStatusBtn.textContent = 'Update status';
        saveStatusBtn.addEventListener('click', async () => {
          const res = await apiFetch(`/api/jobs/${job.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: statusSelect.value }),
          });
          if (!res.response.ok) {
            setBanner(res.data.fields?.status || res.data.error || 'Could not update job status.');
            statusSelect.value = jobStatus;
            return;
          }
          setBanner(`Job status updated to ${res.data.job.status}.`, 'success');
          await loadMyJobs();
        });

        actions.append(viewBtn, editBtn, statusSelect, saveStatusBtn);
      } else {
        const locked = document.createElement('span');
        locked.className = 'hint-text';
        locked.textContent = 'Completed (locked)';
        actions.append(viewBtn, editBtn, locked);
      }

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'action-btn danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', async () => {
        const res = await apiFetch(`/api/jobs/${job.id}`, { method: 'DELETE' });
        if (!res.response.ok) {
          setBanner(res.data.error || 'Could not delete job.');
          return;
        }
        if (editingJobId === job.id) {
          editingJobId = null;
          editJobForm.hidden = true;
        }
        setBanner('Job deleted.', 'success');
        await loadMyJobs();
      });

      actions.append(deleteBtn);
      card.append(top, meta, actions);
      myJobsList.appendChild(card);
    }
  } catch {
    setBanner('Network error while loading your jobs.');
  }
}

function renderPosterJobFilter(jobs) {
  const prev = posterAppJobFilter.value || 'All';
  posterAppJobFilter.textContent = '';
  const allOpt = document.createElement('option');
  allOpt.value = 'All';
  allOpt.textContent = 'All my jobs';
  posterAppJobFilter.appendChild(allOpt);
  for (const job of jobs) {
    const opt = document.createElement('option');
    opt.value = String(job.id);
    opt.textContent = `${job.title} (${job.applicationsCount})`;
    posterAppJobFilter.appendChild(opt);
  }
  if ([...posterAppJobFilter.options].some((o) => o.value === prev)) {
    posterAppJobFilter.value = prev;
  } else {
    posterAppJobFilter.value = 'All';
  }
}

async function loadPosterApplications() {
  const params = new URLSearchParams();
  const statusVal = posterAppStatusFilter.value || 'All';
  const jobVal = posterAppJobFilter.value || 'All';
  if (statusVal !== 'All') params.set('status', statusVal);
  if (jobVal !== 'All') params.set('jobId', jobVal);
  const suffix = params.toString() ? `?${params.toString()}` : '';

  try {
    const { response, data } = await apiFetch(`/api/poster/applications${suffix}`);
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Failed to load incoming applications.');
      return;
    }

    const apps = data.applications || [];
    const counts = data.statusCounts || { total: 0 };
    posterAppsCount.textContent = `${apps.length} shown · ${counts.total || 0} total`;

    posterAppStats.textContent = '';
    for (const [label, val] of [
      ['Total', counts.total || 0],
      ['Submitted', counts.Submitted || 0],
      ['Under Review', counts['Under Review'] || 0],
      ['Shortlisted', counts.Shortlisted || 0],
      ['Interview', counts.Interview || 0],
      ['Accepted', counts.Accepted || 0],
      ['Rejected', counts.Rejected || 0],
      ['Withdrawn', counts.Withdrawn || 0],
    ]) {
      const chip = document.createElement('span');
      chip.className = 'job-badge';
      chip.textContent = `${label}: ${val}`;
      posterAppStats.appendChild(chip);
    }

    posterApplicationsList.textContent = '';
    if (apps.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No applications match the selected filters.';
      posterApplicationsList.appendChild(empty);
      return;
    }

    for (const app of apps) {
      const card = document.createElement('article');
      card.className = 'message-card';

      const top = document.createElement('div');
      top.className = 'job-card-top';

      const info = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'message-author';
      title.style.margin = '0 0 2px';
      title.textContent = app.headline
        ? `${app.name} · ${app.headline}`
        : app.name;
      const meta = document.createElement('p');
      meta.className = 'message-time';
      meta.style.margin = '0';
      meta.textContent = `${app.jobTitle} (${app.jobCompany}) · ${app.email} · ${app.phone}`;
      info.append(title, meta);

      const pill = document.createElement('span');
      pill.className = `status-pill ${statusClassName(app.status)}`;
      pill.textContent = app.status;
      top.append(info, pill);
      card.appendChild(top);

      if (app.coverNote) {
        const note = document.createElement('p');
        note.className = 'message-body';
        note.style.marginTop = '8px';
        note.textContent = `Cover note: ${app.coverNote}`;
        card.appendChild(note);
      }

      if (app.status === 'Withdrawn') {
        const withdrawnNote = document.createElement('p');
        withdrawnNote.className = 'hint-text';
        withdrawnNote.textContent = 'Applicant withdrew this application (status locked).';
        card.appendChild(withdrawnNote);
      } else {
        const controls = document.createElement('div');
        controls.className = 'status-update-controls';

        const noteInput = document.createElement('input');
        noteInput.type = 'text';
        noteInput.maxLength = 500;
        noteInput.value = app.reviewNote || '';
        noteInput.placeholder = 'Optional review note for applicant...';
        noteInput.setAttribute('aria-label', `Review note for ${app.name}`);

        const select = document.createElement('select');
        select.setAttribute('aria-label', `Status for ${app.name}`);
        for (const st of EMPLOYER_STATUS_OPTIONS) {
          const opt = document.createElement('option');
          opt.value = st;
          opt.textContent = st;
          select.appendChild(opt);
        }
        select.value = app.status;

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'action-btn primary';
        saveBtn.textContent = 'Update';
        saveBtn.addEventListener('click', async () => {
          saveBtn.disabled = true;
          const res = await apiFetch(`/api/applications/${app.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: select.value, reviewNote: noteInput.value }),
          });
          saveBtn.disabled = false;
          if (!res.response.ok) {
            setBanner(res.data.fields?.reviewNote || res.data.error || 'Could not update application.');
            return;
          }
          setBanner(`Updated ${app.name} to ${select.value}.`, 'success');
          await loadPosterApplications();
        });

        controls.append(noteInput, select, saveBtn);
        card.appendChild(controls);
      }

      const msgRow = document.createElement('div');
      msgRow.className = 'message-actions';
      const msgBtn = document.createElement('button');
      msgBtn.type = 'button';
      msgBtn.className = 'action-btn';
      msgBtn.textContent = 'Message applicant';
      msgBtn.addEventListener('click', () => openApplicationConversation(app.id));
      msgRow.appendChild(msgBtn);
      card.appendChild(msgRow);

      posterApplicationsList.appendChild(card);
    }
  } catch {
    setBanner('Network error while loading incoming applications.');
  }
}

async function loadApplications() {
  try {
    const { response, data } = await apiFetch('/api/applications');
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Failed to load applications.');
      return;
    }
    const items = data.applications || [];
    applicationsCount.textContent = `${items.length} total`;
    applicationsList.textContent = '';

    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'You have not applied to any jobs yet. Explore jobs to get started.';
      applicationsList.appendChild(empty);
      return;
    }

    for (const app of items) {
      const card = document.createElement('article');
      card.className = 'job-card';

      const top = document.createElement('div');
      top.className = 'job-card-top';

      const titleWrap = document.createElement('div');
      const title = document.createElement('h3');
      title.className = 'job-title';
      title.textContent = app.title;
      const company = document.createElement('p');
      company.className = 'job-company';
      company.textContent = `${app.company} · ${app.location}`;
      titleWrap.append(title, company);

      const pill = document.createElement('span');
      pill.className = `status-pill ${statusClassName(app.status)}`;
      pill.textContent = app.status;
      top.append(titleWrap, pill);

      const meta = document.createElement('div');
      meta.className = 'job-meta-row';
      for (const text of [
        app.category,
        app.salaryRange,
        `Applied ${new Date(app.appliedAt).toLocaleDateString()}`,
      ]) {
        const span = document.createElement('span');
        span.textContent = text;
        meta.appendChild(span);
      }

      card.append(top, meta);

      if (app.coverNote) {
        const note = document.createElement('p');
        note.className = 'message-body';
        note.textContent = app.coverNote;
        card.appendChild(note);
      }

      if (app.reviewNote) {
        const feedback = document.createElement('p');
        feedback.className = 'review-note-box';
        const updatedStr = app.statusUpdatedAt
          ? ` (${new Date(app.statusUpdatedAt).toLocaleString()})`
          : '';
        feedback.textContent = `Employer note${updatedStr}: ${app.reviewNote}`;
        card.appendChild(feedback);
      }

      const actions = document.createElement('div');
      actions.className = 'message-actions';

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'action-btn';
      viewBtn.textContent = 'View job';
      viewBtn.addEventListener('click', () => openJobDetail(app.jobId));
      actions.appendChild(viewBtn);

      const msgPosterBtn = document.createElement('button');
      msgPosterBtn.type = 'button';
      msgPosterBtn.className = 'action-btn';
      msgPosterBtn.textContent = 'Message poster';
      msgPosterBtn.addEventListener('click', () => openApplicationConversation(app.id));
      actions.appendChild(msgPosterBtn);

      if (!['Withdrawn', 'Accepted', 'Rejected'].includes(app.status)) {
        const withdrawBtn = document.createElement('button');
        withdrawBtn.type = 'button';
        withdrawBtn.className = 'action-btn danger';
        withdrawBtn.textContent = 'Withdraw';
        withdrawBtn.addEventListener('click', async () => {
          const res = await apiFetch(`/api/applications/${app.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'Withdrawn' }),
          });
          if (!res.response.ok) {
            setBanner(res.data.error || 'Could not withdraw application.');
            return;
          }
          setBanner('Application withdrawn.', 'success');
          await loadApplications();
        });
        actions.appendChild(withdrawBtn);
      }

      card.appendChild(actions);
      applicationsList.appendChild(card);
    }
  } catch {
    setBanner('Network error while loading applications.');
  }
}

async function loadAdminDashboard() {
  const statusFilter = adminReportStatusFilter.value || 'All';
  const reportSuffix = statusFilter !== 'All' ? `?status=${encodeURIComponent(statusFilter)}` : '';
  try {
    const [ovRes, usersRes, jobsRes, reportsRes, rbacRes] = await Promise.all([
      apiFetch('/api/admin/overview'),
      apiFetch('/api/admin/users'),
      apiFetch('/api/admin/jobs'),
      apiFetch(`/api/admin/reports${reportSuffix}`),
      apiFetch('/api/admin/rbac'),
    ]);

    if (ovRes.response.status === 403) {
      adminBtn.hidden = true;
      switchWorkspaceTab('home');
      setBanner('Administrator permission required.');
      return;
    }

    if (ovRes.response.ok) {
      adminStatUsers.textContent = String(ovRes.data.users.total);
      adminStatSuspended.textContent = String(ovRes.data.users.suspended);
      adminStatJobs.textContent = String(ovRes.data.jobs.total);
      adminStatReports.textContent = String(ovRes.data.reports.open);
      adminRoleBreakdown.textContent =
        `Users: ${ovRes.data.users.standard ?? 0} · Posters: ${ovRes.data.users.posters ?? 0} · Admins: ${ovRes.data.users.admins ?? 0}`;
    }

    // Users list
    adminUsersList.textContent = '';
    for (const u of usersRes.data.users || []) {
      const card = document.createElement('article');
      card.className = 'message-card';
      const row = document.createElement('div');
      row.className = 'applicant-row';
      const info = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'message-author';
      title.style.margin = '0 0 2px';
      title.textContent = `${u.name} (${u.role})${u.isSuspended ? ' — Suspended' : ''}`;
      const meta = document.createElement('p');
      meta.className = 'message-time';
      meta.style.margin = '0';
      meta.textContent = `${u.email} · ${u.jobsPosted} jobs · ${u.applicationsCount} apps`;
      info.append(title, meta);

      const controls = document.createElement('div');
      controls.className = 'detail-badges';
      if (currentUser && u.id !== currentUser.id) {
        const roleSelect = document.createElement('select');
        roleSelect.className = 'job-status-select';
        for (const r of ['user', 'poster', 'admin']) {
          const opt = document.createElement('option');
          opt.value = r;
          opt.textContent = r;
          roleSelect.appendChild(opt);
        }
        roleSelect.value = u.role;
        roleSelect.addEventListener('change', async () => {
          const res = await apiFetch(`/api/admin/users/${u.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ role: roleSelect.value }),
          });
          if (!res.response.ok) {
            setBanner(res.data.error || 'Could not update role.');
            roleSelect.value = u.role;
            return;
          }
          setBanner(`Updated ${u.name} role to ${roleSelect.value}.`, 'success');
          await loadAdminDashboard();
        });

        const suspendBtn = document.createElement('button');
        suspendBtn.type = 'button';
        suspendBtn.className = `action-btn${u.isSuspended ? '' : ' danger'}`;
        suspendBtn.textContent = u.isSuspended ? 'Unsuspend' : 'Suspend';
        suspendBtn.addEventListener('click', async () => {
          const res = await apiFetch(`/api/admin/users/${u.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ isSuspended: !u.isSuspended }),
          });
          if (!res.response.ok) {
            setBanner(res.data.error || 'Could not update user status.');
            return;
          }
          setBanner(`${u.name} ${u.isSuspended ? 'unsuspended' : 'suspended'}.`, 'success');
          await loadAdminDashboard();
        });
        controls.append(roleSelect, suspendBtn);
      } else {
        const selfTag = document.createElement('span');
        selfTag.className = 'hint-text';
        selfTag.textContent = 'Current admin';
        controls.appendChild(selfTag);
      }
      row.append(info, controls);
      card.appendChild(row);
      adminUsersList.appendChild(card);
    }

    // Jobs list
    adminJobsList.textContent = '';
    for (const j of jobsRes.data.jobs || []) {
      const card = document.createElement('article');
      card.className = 'message-card';
      const row = document.createElement('div');
      row.className = 'applicant-row';
      const info = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'message-author';
      title.style.margin = '0 0 2px';
      title.textContent = `${j.title} — ${j.company}`;
      const meta = document.createElement('p');
      meta.className = 'message-time';
      meta.style.margin = '0';
      meta.textContent = `${j.category} · ${j.location} · Poster: ${j.posterName} · ${j.applicationsCount} apps`;
      info.append(title, meta);

      const controls = document.createElement('div');
      controls.className = 'detail-badges';
      const statusSel = document.createElement('select');
      statusSel.className = 'job-status-select';
      for (const st of JOB_STATUS_OPTIONS) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        statusSel.appendChild(opt);
      }
      statusSel.value = j.status;
      statusSel.addEventListener('change', async () => {
        const res = await apiFetch(`/api/admin/jobs/${j.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: statusSel.value }),
        });
        if (!res.response.ok) {
          setBanner(res.data.error || 'Could not moderate job.');
          statusSel.value = j.status;
          return;
        }
        setBanner(`Job "${j.title}" set to ${statusSel.value}.`, 'success');
        await loadAdminDashboard();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'action-btn danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        const res = await apiFetch(`/api/admin/jobs/${j.id}`, { method: 'DELETE' });
        if (!res.response.ok) {
          setBanner(res.data.error || 'Could not delete job.');
          return;
        }
        setBanner(`Deleted job "${j.title}".`, 'success');
        await loadAdminDashboard();
      });
      controls.append(statusSel, delBtn);
      row.append(info, controls);
      card.appendChild(row);
      adminJobsList.appendChild(card);
    }

    // Reports list
    adminReportsList.textContent = '';
    const reports = reportsRes.data.reports || [];
    if (reports.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No reports found.';
      adminReportsList.appendChild(empty);
    } else {
      for (const r of reports) {
        const card = document.createElement('article');
        card.className = 'message-card';
        const top = document.createElement('div');
        top.className = 'job-card-top';
        const info = document.createElement('div');
        const title = document.createElement('p');
        title.className = 'message-author';
        title.style.margin = '0 0 2px';
        title.textContent = `Report #${r.id} — ${r.targetType} #${r.targetId}`;
        const meta = document.createElement('p');
        meta.className = 'message-time';
        meta.style.margin = '0';
        meta.textContent = `By ${r.reporterName} · ${new Date(r.createdAt).toLocaleString()}`;
        info.append(title, meta);
        const pill = document.createElement('span');
        pill.className = `status-pill ${statusClassName(r.status)}`;
        pill.textContent = r.status;
        top.append(info, pill);

        const body = document.createElement('p');
        body.className = 'message-body';
        body.style.marginTop = '8px';
        body.textContent = r.reason;

        const controls = document.createElement('div');
        controls.className = 'status-update-controls';
        const noteInput = document.createElement('input');
        noteInput.type = 'text';
        noteInput.maxLength = 500;
        noteInput.value = r.resolutionNote || '';
        noteInput.placeholder = 'Resolution note...';
        const sel = document.createElement('select');
        for (const st of ['Open', 'Reviewed', 'Resolved', 'Dismissed']) {
          const opt = document.createElement('option');
          opt.value = st;
          opt.textContent = st;
          sel.appendChild(opt);
        }
        sel.value = r.status;
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'action-btn primary';
        saveBtn.textContent = 'Update';
        saveBtn.addEventListener('click', async () => {
          const res = await apiFetch(`/api/admin/reports/${r.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value, resolutionNote: noteInput.value }),
          });
          if (!res.response.ok) {
            setBanner(res.data.error || 'Could not update report.');
            return;
          }
          setBanner(`Report #${r.id} updated to ${sel.value}.`, 'success');
          await loadAdminDashboard();
        });
        controls.append(noteInput, sel, saveBtn);
        card.append(top, body, controls);
        adminReportsList.appendChild(card);
      }
    }

    // RBAC matrix & security audit logs
    adminRbacMatrix.textContent = '';
    adminAuditLogs.textContent = '';
    if (rbacRes.response.ok && rbacRes.data.matrix) {
      for (const roleName of rbacRes.data.matrix.roles || []) {
        const card = document.createElement('article');
        card.className = 'message-card';
        const title = document.createElement('p');
        title.className = 'message-author';
        title.style.margin = '0 0 6px';
        const perms = rbacRes.data.matrix.permissions[roleName] || [];
        title.textContent = `Role: ${roleName} (${perms.length} permissions)`;
        const chips = document.createElement('div');
        chips.className = 'skill-chips';
        for (const perm of perms) {
          const chip = document.createElement('span');
          chip.className = 'skill-chip';
          chip.textContent = perm;
          chips.appendChild(chip);
        }
        card.append(title, chips);
        adminRbacMatrix.appendChild(card);
      }

      const logsParams = new URLSearchParams({ limit: '50' });
      const outVal = adminAuditOutcomeFilter?.value || 'all';
      const actVal = adminAuditActionFilter?.value || 'all';
      if (outVal !== 'all') logsParams.set('outcome', outVal);
      if (actVal !== 'all') logsParams.set('action', actVal);
      const actLogsRes = await apiFetch(`/api/admin/activity-logs?${logsParams.toString()}`);
      const logs = actLogsRes.response.ok
        ? actLogsRes.data.logs || []
        : rbacRes.data.auditLogs || [];
      if (logs.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'empty-state';
        empty.textContent = 'No security audit events recorded yet.';
        adminAuditLogs.appendChild(empty);
      } else {
        for (const entry of logs.slice(0, 15)) {
          const card = document.createElement('article');
          card.className = 'message-card';
          const line = document.createElement('p');
          line.className = 'message-body';
          line.textContent = `[${entry.outcome}] ${entry.actorName} (${entry.actorRole}) → ${entry.action}${entry.details ? ` — ${entry.details}` : ''}`;
          const time = document.createElement('p');
          time.className = 'message-time';
          time.style.margin = '4px 0 0';
          time.textContent = new Date(entry.createdAt).toLocaleString();
          card.append(line, time);
          adminAuditLogs.appendChild(card);
        }
      }
    }
  } catch {
    setBanner('Network error while loading admin dashboard.');
  }
}

function updateNotificationBadge(count) {
  const safeCount = Math.max(0, Number(count) || 0);
  notificationsBadge.textContent = String(safeCount);
  notificationsBadge.hidden = safeCount === 0;
}

async function refreshUnreadBadge() {
  if (!getStoredToken()) return;
  try {
    const { response, data } = await apiFetch('/api/notifications?unreadOnly=true');
    if (response.ok) updateNotificationBadge(data.unreadCount);
  } catch {
    // ignore background badge refresh errors
  }
}

function formatNotificationType(type) {
  if (type === 'NEW_JOB') return 'New Job';
  if (type === 'NEW_APPLICATION') return 'Application';
  if (type === 'APPLICATION_STATUS') return 'Status Update';
  if (type === 'DIRECT_MESSAGE') return 'Message';
  return 'Alert';
}

async function loadNotifications() {
  const suffix = notifUnreadOnly.checked ? '?unreadOnly=true' : '';
  try {
    const { response, data } = await apiFetch(`/api/notifications${suffix}`);
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Failed to load notifications.');
      return;
    }

    updateNotificationBadge(data.unreadCount);
    const items = data.notifications || [];
    notificationsList.textContent = '';

    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = notifUnreadOnly.checked
        ? 'You are all caught up — no unread notifications.'
        : 'No notifications yet.';
      notificationsList.appendChild(empty);
      return;
    }

    for (const item of items) {
      const card = document.createElement('article');
      card.className = `message-card notif-card${item.isRead ? '' : ' unread'}`;

      const top = document.createElement('div');
      top.className = 'job-card-top';

      const info = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'message-author';
      title.style.margin = '0 0 2px';
      title.textContent = item.title;
      const time = document.createElement('p');
      time.className = 'message-time';
      time.style.margin = '0';
      time.textContent = new Date(item.createdAt).toLocaleString();
      info.append(title, time);

      const badge = document.createElement('span');
      badge.className = `status-pill ${item.isRead ? '' : 'submitted'}`;
      badge.textContent = `${formatNotificationType(item.type)}${item.isRead ? '' : ' · New'}`;
      top.append(info, badge);

      const body = document.createElement('p');
      body.className = 'message-body';
      body.style.marginTop = '8px';
      body.textContent = item.body;

      const actions = document.createElement('div');
      actions.className = 'message-actions';

      if (item.relatedJobId) {
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'action-btn';
        openBtn.textContent = 'View job';
        openBtn.addEventListener('click', () => openJobDetail(item.relatedJobId));
        actions.appendChild(openBtn);
      }

      if (!item.isRead) {
        const readBtn = document.createElement('button');
        readBtn.type = 'button';
        readBtn.className = 'action-btn primary';
        readBtn.textContent = 'Mark read';
        readBtn.addEventListener('click', async () => {
          const res = await apiFetch(`/api/notifications/${item.id}/read`, { method: 'PATCH' });
          if (!res.response.ok) {
            setBanner(res.data.error || 'Could not mark notification read.');
            return;
          }
          await loadNotifications();
        });
        actions.appendChild(readBtn);
      }

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'action-btn danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', async () => {
        const res = await apiFetch(`/api/notifications/${item.id}`, { method: 'DELETE' });
        if (!res.response.ok) {
          setBanner(res.data.error || 'Could not delete notification.');
          return;
        }
        await loadNotifications();
      });
      actions.appendChild(deleteBtn);

      card.append(top, body, actions);
      notificationsList.appendChild(card);
    }
  } catch {
    setBanner('Network error while loading notifications.');
  }
}

async function loadProfile(showVerifiedBanner = false) {
  try {
    const { response, data } = await apiFetch('/api/profile');
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Failed to load profile.');
      return;
    }
    currentUser = data.profile;
    populateProfileForm(data.profile);
    if (showVerifiedBanner) {
      setBanner('Session token verified successfully.', 'success');
    }
  } catch {
    setBanner('Network error while loading profile.');
  }
}

async function openApplicationConversation(applicationId) {
  setBanner('');
  try {
    const { response, data } = await apiFetch(
      `/api/applications/${applicationId}/conversation`,
      { method: 'POST' }
    );
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Could not open private conversation.');
      return;
    }
    activeConversationId = data.conversation.id;
    switchWorkspaceTab('messages');
    await openConversationThread(activeConversationId);
  } catch {
    setBanner('Network error while opening conversation.');
  }
}

async function loadConversations() {
  try {
    const { response, data } = await apiFetch('/api/conversations');
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) return;

    const list = data.conversations || [];
    conversationsCount.textContent =
      data.totalUnread > 0
        ? `${list.length} threads · ${data.totalUnread} unread`
        : `${list.length} threads`;
    conversationsList.textContent = '';

    if (list.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent =
        'No private job conversations yet. Use "Message poster" or "Message applicant" on an application.';
      conversationsList.appendChild(empty);
      return;
    }

    for (const conv of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `conv-item${activeConversationId === conv.id ? ' active' : ''}`;

      const top = document.createElement('div');
      top.className = 'job-card-top';
      const title = document.createElement('span');
      title.className = 'message-author';
      title.textContent = `${conv.counterpart.name} (${conv.counterpart.role})`;
      const badge = document.createElement('span');
      badge.className = `status-pill ${conv.unreadCount > 0 ? 'submitted' : ''}`;
      badge.textContent = conv.unreadCount > 0 ? `${conv.unreadCount} unread` : conv.applicationStatus;
      top.append(title, badge);

      const sub = document.createElement('p');
      sub.className = 'job-company';
      sub.style.margin = '4px 0 0';
      sub.textContent = conv.lastMessagePreview
        ? `${conv.jobTitle}: ${conv.lastMessagePreview}`
        : `${conv.jobTitle} · ${conv.jobCompany}`;

      btn.append(top, sub);
      btn.addEventListener('click', () => openConversationThread(conv.id));
      conversationsList.appendChild(btn);
    }
  } catch {
    setBanner('Network error while loading conversations.');
  }
}

async function openConversationThread(conversationId) {
  setFieldError('dm-input', '');
  try {
    const { response, data } = await apiFetch(`/api/conversations/${conversationId}/messages`);
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Could not load conversation messages.');
      return;
    }

    activeConversationId = data.conversation.id;
    conversationThread.hidden = false;
    threadTitle.textContent = `${data.conversation.counterpart.name} (${data.conversation.counterpart.role})`;
    threadSubtitle.textContent = `${data.conversation.jobTitle} · ${data.conversation.jobCompany}`;

    dmMessagesList.textContent = '';
    const msgs = data.messages || [];
    if (msgs.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No messages yet. Say hello below!';
      dmMessagesList.appendChild(empty);
    } else {
      for (const msg of msgs) {
        const bubble = document.createElement('div');
        bubble.className = `dm-bubble ${msg.isSelf ? 'self' : 'other'}`;

        const text = document.createElement('div');
        text.textContent = msg.body;

        const meta = document.createElement('div');
        meta.className = 'dm-meta';
        const label = document.createElement('span');
        label.textContent = `${msg.isSelf ? 'You' : msg.senderName} · ${new Date(msg.createdAt).toLocaleTimeString()}`;
        meta.appendChild(label);

        if (msg.isSelf) {
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'dm-delete-link';
          del.textContent = 'Delete';
          del.addEventListener('click', async () => {
            const res = await apiFetch(`/api/direct-messages/${msg.id}`, { method: 'DELETE' });
            if (res.response.ok) await openConversationThread(activeConversationId);
          });
          meta.appendChild(del);
        }

        bubble.append(text, meta);
        dmMessagesList.appendChild(bubble);
      }
      dmMessagesList.scrollTop = dmMessagesList.scrollHeight;
    }

    await loadConversations();
    await refreshUnreadBadge();
  } catch {
    setBanner('Network error while loading conversation.');
  }
}

async function loadMessages() {
  loadConversations();
  try {
    const { response, data } = await apiFetch('/api/messages');
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Failed to load messages.');
      return;
    }
    renderMessages(data.messages || []);
  } catch {
    setBanner('Network error while loading messages.');
  }
}

function renderMessages(items) {
  messagesList.textContent = '';

  if (items.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No messages yet. Post the first update above.';
    messagesList.appendChild(empty);
    return;
  }

  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'message-card';

    const header = document.createElement('div');
    header.className = 'message-header';

    const author = document.createElement('span');
    author.className = 'message-author';
    author.textContent = item.authorHeadline
      ? `${item.authorName} · ${item.authorHeadline}`
      : item.authorName;

    const time = document.createElement('span');
    time.className = 'message-time';
    const isEdited = item.updatedAt && item.updatedAt !== item.createdAt;
    time.textContent = `${new Date(item.updatedAt || item.createdAt).toLocaleString()}${isEdited ? ' (edited)' : ''}`;

    header.append(author, time);
    card.appendChild(header);

    if (item.isOwner && editingMessageId === item.id) {
      const textarea = document.createElement('textarea');
      textarea.value = item.content;
      textarea.maxLength = 500;
      textarea.rows = 3;

      const actions = document.createElement('div');
      actions.className = 'message-actions';

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'action-btn primary';
      saveBtn.textContent = 'Save';
      saveBtn.addEventListener('click', () => saveMessageEdit(item.id, textarea.value));

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'action-btn';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => {
        editingMessageId = null;
        renderMessages(items);
      });

      actions.append(saveBtn, cancelBtn);
      card.append(textarea, actions);
    } else {
      const body = document.createElement('p');
      body.className = 'message-body';
      body.textContent = item.content;
      card.appendChild(body);

      if (item.isOwner) {
        const actions = document.createElement('div');
        actions.className = 'message-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'action-btn';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => {
          editingMessageId = item.id;
          renderMessages(items);
        });

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'action-btn danger';
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', () => removeMessage(item.id));

        actions.append(editBtn, deleteBtn);
        card.appendChild(actions);
      }
    }

    messagesList.appendChild(card);
  }
}

async function saveMessageEdit(messageId, content) {
  setBanner('');
  try {
    const { response, data } = await apiFetch(`/api/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.fields?.content || data.error || 'Could not update message.');
      return;
    }
    editingMessageId = null;
    setBanner('Message updated.', 'success');
    await loadMessages();
  } catch {
    setBanner('Network error while updating message.');
  }
}

async function removeMessage(messageId) {
  setBanner('');
  try {
    const { response, data } = await apiFetch(`/api/messages/${messageId}`, {
      method: 'DELETE',
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Could not delete message.');
      return;
    }
    setBanner('Message deleted.', 'success');
    await loadMessages();
  } catch {
    setBanner('Network error while deleting message.');
  }
}

// Event bindings
tabLogin.addEventListener('click', () => switchAuthMode('login'));
tabRegister.addEventListener('click', () => switchAuthMode('register'));
tabHome.addEventListener('click', () => switchWorkspaceTab('home'));
tabFindJobs.addEventListener('click', () => switchWorkspaceTab('findJobs'));
tabPostJob.addEventListener('click', () => switchWorkspaceTab('postJob'));
tabMyJobs.addEventListener('click', () => switchWorkspaceTab('myJobs'));
tabApplications.addEventListener('click', () => switchWorkspaceTab('applications'));
tabProfile.addEventListener('click', () => switchWorkspaceTab('profile'));
tabMessages.addEventListener('click', () => switchWorkspaceTab('messages'));
adminBtn.addEventListener('click', () => switchWorkspaceTab('admin'));
adminReportStatusFilter.addEventListener('change', () => loadAdminDashboard());
reportJobBtn.addEventListener('click', async () => {
  if (!activeDetailJobId) return;
  const reason = window.prompt('Describe why you are reporting this job (10-500 characters):');
  if (!reason || reason.trim().length < 10) {
    if (reason !== null) setBanner('Report reason must be at least 10 characters.');
    return;
  }
  const { response, data } = await apiFetch('/api/reports', {
    method: 'POST',
    body: JSON.stringify({ targetType: 'job', targetId: activeDetailJobId, reason }),
  });
  if (!response.ok) {
    setBanner(data.fields?.reason || data.error || 'Could not submit report.');
    return;
  }
  setBanner('Report submitted for admin review.', 'success');
});
notificationsBtn.addEventListener('click', () => switchWorkspaceTab('notifications'));
notifUnreadOnly.addEventListener('change', () => loadNotifications());
markAllReadBtn.addEventListener('click', async () => {
  const { response, data } = await apiFetch('/api/notifications/read-all', { method: 'POST' });
  if (!response.ok) {
    setBanner(data.error || 'Could not mark notifications read.');
    return;
  }
  setBanner('All notifications marked as read.', 'success');
  await loadNotifications();
});

bindPasswordToggle(togglePasswordBtn, passwordInput);
bindPasswordToggle(toggleLoginPasswordBtn, loginPasswordInput);

passwordInput.addEventListener('input', () => updatePasswordRules(passwordInput.value));

for (const field of [
  ...REGISTER_FIELDS,
  ...LOGIN_FIELDS,
  ...PROFILE_FIELDS,
  ...JOB_FORM_FIELDS,
  'apply-cover-note',
  'new-message-content',
]) {
  document.getElementById(field).addEventListener('input', () => setFieldError(field, ''));
}

jobSearchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  currentQuery = jobSearchInput.value.trim();
  selectedCategory = jobCategoryFilter.value || 'All';
  selectedLocation = jobLocationFilter.value || 'All';
  loadDashboard();
});

jobCategoryFilter.addEventListener('change', () => {
  selectedCategory = jobCategoryFilter.value || 'All';
  loadDashboard();
});

jobLocationFilter.addEventListener('change', () => {
  selectedLocation = jobLocationFilter.value || 'All';
  loadDashboard();
});

resetFiltersBtn.addEventListener('click', () => {
  selectedCategory = 'All';
  selectedLocation = 'All';
  currentQuery = '';
  jobSearchInput.value = '';
  jobCategoryFilter.value = 'All';
  jobLocationFilter.value = 'All';
  loadDashboard();
});

closeJobDetailBtn.addEventListener('click', () => {
  activeDetailJobId = null;
  switchWorkspaceTab(lastListTab);
});

deleteJobBtn.addEventListener('click', async () => {
  if (!activeDetailJobId) return;
  try {
    const { response, data } = await apiFetch(`/api/jobs/${activeDetailJobId}`, {
      method: 'DELETE',
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setBanner(data.error || 'Could not delete job.');
      return;
    }
    activeDetailJobId = null;
    switchWorkspaceTab('home');
    setBanner('Job deleted.', 'success');
  } catch {
    setBanner('Network error while deleting job.');
  }
});

applyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!activeDetailJobId) return;
  setBanner('');
  setFieldError('apply-cover-note', '');

  applySubmitBtn.disabled = true;
  applySubmitBtn.textContent = 'Submitting...';

  try {
    const { response, data } = await apiFetch(`/api/jobs/${activeDetailJobId}/apply`, {
      method: 'POST',
      body: JSON.stringify({ coverNote: applyCoverNote.value }),
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      if (data.fields?.coverNote) setFieldError('apply-cover-note', data.fields.coverNote);
      setBanner(data.error || 'Could not submit application.');
      return;
    }
    applyCoverNote.value = '';
    populateJobDetail(data.job);
    setBanner('Application submitted! You can track its status in Applications.', 'success');
  } catch {
    setBanner('Network error while submitting application.');
  } finally {
    applySubmitBtn.disabled = false;
    applySubmitBtn.textContent = 'Apply now';
  }
});

cancelEditJobBtn.addEventListener('click', () => {
  editingJobId = null;
  editJobForm.hidden = true;
});

posterAppStatusFilter.addEventListener('change', () => loadPosterApplications());
posterAppJobFilter.addEventListener('change', () => loadPosterApplications());

editJobForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!editingJobId) return;
  setBanner('');
  for (const fieldId of Object.values(EDIT_JOB_ERROR_MAP)) {
    setFieldError(fieldId, '');
  }

  const payload = {
    title: document.getElementById('edit-job-title').value,
    company: document.getElementById('edit-job-company').value,
    category: document.getElementById('edit-job-category').value,
    location: document.getElementById('edit-job-location').value,
    salary: document.getElementById('edit-job-salary').value,
    experienceLevel: document.getElementById('edit-job-experience').value,
    workMode: document.getElementById('edit-job-work-mode').value,
    employmentType: document.getElementById('edit-job-employment-type').value,
    contactEmail: document.getElementById('edit-job-contact-email').value,
    contactPhone: document.getElementById('edit-job-contact-phone').value,
    skills: document.getElementById('edit-job-skills').value,
    description: document.getElementById('edit-job-description').value,
  };

  saveEditJobBtn.disabled = true;
  saveEditJobBtn.textContent = 'Saving...';

  try {
    const { response, data } = await apiFetch(`/api/jobs/${editingJobId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      if (data.fields) {
        for (const [key, msg] of Object.entries(data.fields)) {
          const targetId = EDIT_JOB_ERROR_MAP[key];
          if (targetId) setFieldError(targetId, msg);
        }
      }
      setBanner(data.error || 'Could not update job listing.');
      return;
    }
    editingJobId = null;
    editJobForm.hidden = true;
    setBanner('Job updated successfully.', 'success');
    await loadMyJobs();
  } catch {
    setBanner('Network error while updating job.');
  } finally {
    saveEditJobBtn.disabled = false;
    saveEditJobBtn.textContent = 'Save changes';
  }
});

postJobForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    title: document.getElementById('job-title').value,
    company: document.getElementById('job-company').value,
    category: document.getElementById('job-category').value,
    location: document.getElementById('job-location').value,
    salary: document.getElementById('job-salary').value,
    experienceLevel: document.getElementById('job-experience').value,
    workMode: document.getElementById('job-work-mode').value,
    employmentType: document.getElementById('job-employment-type').value,
    contactEmail: document.getElementById('job-contact-email').value,
    contactPhone: document.getElementById('job-contact-phone').value,
    skills: document.getElementById('job-skills').value,
    description: document.getElementById('job-description').value,
  };

  postJobSubmitBtn.disabled = true;
  postJobSubmitBtn.textContent = 'Publishing...';

  try {
    const { response, data } = await apiFetch('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      if (data.fields) {
        for (const [key, msg] of Object.entries(data.fields)) {
          const targetId = JOB_ERROR_MAP[key];
          if (targetId) setFieldError(targetId, msg);
        }
      }
      setBanner(data.error || 'Could not publish job.');
      return;
    }

    postJobForm.reset();
    selectedCategory = 'All';
    selectedLocation = 'All';
    currentQuery = '';
    jobSearchInput.value = '';
    await openJobDetail(data.job.id);
    setBanner(`Job "${data.job.title}" published successfully.`, 'success');
  } catch {
    setBanner('Network error while publishing job.');
  } finally {
    postJobSubmitBtn.disabled = false;
    postJobSubmitBtn.textContent = 'Publish job';
  }
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    email: document.getElementById('login-email').value,
    password: loginPasswordInput.value,
  };

  const clientErrors = validateLoginClient(payload);
  if (Object.keys(clientErrors).length > 0) {
    for (const [field, msg] of Object.entries(clientErrors)) {
      setFieldError(field, msg);
    }
    setBanner('Please fix the highlighted fields and try again.');
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = 'Signing in...';

  try {
    const { response, data } = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      if (data.fields?.email) setFieldError('login-email', data.fields.email);
      if (data.fields?.password) setFieldError('login-password', data.fields.password);
      setBanner(data.error || 'Login failed. Please try again.');
      return;
    }

    setStoredToken(data.token);
    currentTokenExpiry = data.expiresAt || '';
    loginForm.reset();
    enterWorkspace(data.user, currentTokenExpiry);
  } catch {
    setBanner('Network error. Make sure the Jobora server is running and try again.');
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = 'Sign in';
  }
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    name: registerForm.name.value,
    email: registerForm.email.value,
    phone: registerForm.phone.value,
    password: registerForm.password.value,
  };

  const clientErrors = validateRegisterClient(payload);
  if (Object.keys(clientErrors).length > 0) {
    for (const [field, msg] of Object.entries(clientErrors)) {
      setFieldError(field, msg);
    }
    setBanner('Please fix the highlighted fields and try again.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating account...';

  try {
    const { response, data } = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      if (data.fields) {
        for (const [field, msg] of Object.entries(data.fields)) {
          setFieldError(field, msg);
        }
      }
      setBanner(data.error || 'Registration failed. Please try again.');
      return;
    }

    registerForm.reset();
    updatePasswordRules('');
    authTabs.hidden = true;
    registerForm.hidden = true;
    registeredSummary.textContent = `Welcome, ${data.user.name}. Your account (${data.user.email}) is ready.`;
    registeredPanel.hidden = false;
    document.getElementById('login-email').value = data.user.email;
  } catch {
    setBanner('Network error. Make sure the Jobora server is running and try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create account';
  }
});

profileForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    name: document.getElementById('profile-name').value,
    phone: document.getElementById('profile-phone').value,
    headline: document.getElementById('profile-headline').value,
    location: document.getElementById('profile-location').value,
    skills: document.getElementById('profile-skills').value,
    bio: document.getElementById('profile-bio').value,
    profileVisibility: document.getElementById('profile-visibility').value,
    shareContactOnApply: document.getElementById('profile-share-contact').checked,
  };

  saveProfileBtn.disabled = true;
  saveProfileBtn.textContent = 'Saving...';

  try {
    const { response, data } = await apiFetch('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      if (data.fields) {
        for (const [field, msg] of Object.entries(data.fields)) {
          setFieldError(`profile-${field}`, msg);
        }
      }
      setBanner(data.error || 'Could not update profile.');
      return;
    }
    currentUser = data.profile;
    pageTitle.textContent = `Welcome, ${data.profile.name}`;
    populateProfileForm(data.profile);
    setBanner('Profile saved successfully.', 'success');
  } catch {
    setBanner('Network error while saving profile.');
  } finally {
    saveProfileBtn.disabled = false;
    saveProfileBtn.textContent = 'Save profile';
  }
});

closeThreadBtn.addEventListener('click', () => {
  activeConversationId = null;
  conversationThread.hidden = true;
});

dmForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!activeConversationId) return;
  setFieldError('dm-input', '');
  const bodyText = dmInput.value.trim();
  if (!bodyText) {
    setFieldError('dm-input', 'Message text is required.');
    return;
  }

  dmSendBtn.disabled = true;
  try {
    const { response, data } = await apiFetch(
      `/api/conversations/${activeConversationId}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ body: bodyText }),
      }
    );
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      setFieldError('dm-input', data.fields?.body || data.error || 'Could not send message.');
      return;
    }
    dmInput.value = '';
    await openConversationThread(activeConversationId);
  } catch {
    setBanner('Network error while sending message.');
  } finally {
    dmSendBtn.disabled = false;
  }
});

messageForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setBanner('');
  setFieldError('new-message-content', '');

  const content = newMessageInput.value;
  if (!content.trim()) {
    setFieldError('new-message-content', 'Message content is required.');
    return;
  }

  postMessageBtn.disabled = true;
  postMessageBtn.textContent = 'Posting...';

  try {
    const { response, data } = await apiFetch('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
    if (response.status === 401) {
      await handleUnauthorized(data);
      return;
    }
    if (!response.ok) {
      if (data.fields?.content) setFieldError('new-message-content', data.fields.content);
      setBanner(data.error || 'Could not post message.');
      return;
    }
    newMessageInput.value = '';
    setBanner('Message posted.', 'success');
    await loadMessages();
  } catch {
    setBanner('Network error while posting message.');
  } finally {
    postMessageBtn.disabled = false;
    postMessageBtn.textContent = 'Post message';
  }
});

verifySessionBtn.addEventListener('click', async () => {
  try {
    const { response, data } = await apiFetch('/api/auth/me');
    if (!response.ok) {
      await handleUnauthorized(data);
      return;
    }
    currentTokenExpiry = data.tokenExpiresAt || '';
    await loadProfile(true);
  } catch {
    setBanner('Network error while verifying session.');
  }
});

goToLoginBtn.addEventListener('click', () => switchAuthMode('login'));

openForgotBtn.addEventListener('click', () => {
  clearErrors();
  authTabs.hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  recoveryPanel.hidden = false;
  pageTitle.textContent = 'Recover your account';
  pageSubtitle.textContent = 'Request a one-time recovery token and set a strong new password.';
});

backToLoginBtn.addEventListener('click', () => switchAuthMode('login'));

forgotForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setBanner('');
  setFieldError('forgot-email', '');
  forgotSubmitBtn.disabled = true;
  try {
    const { response, data } = await apiFetch('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: forgotEmailInput.value }),
    });
    if (!response.ok) {
      setFieldError('forgot-email', data.fields?.email || '');
      setBanner(data.error || 'Could not request password reset.');
      return;
    }
    if (data.recoveryToken) {
      resetTokenInput.value = data.recoveryToken;
    }
    setBanner(data.message || 'Recovery instructions prepared.', 'success');
  } catch (err) {
    setBanner(err.message || 'Network error while requesting recovery.', 'error', () =>
      forgotForm.requestSubmit()
    );
  } finally {
    forgotSubmitBtn.disabled = false;
  }
});

resetForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setBanner('');
  setFieldError('reset-token', '');
  setFieldError('reset-new-password', '');
  resetSubmitBtn.disabled = true;
  try {
    const { response, data } = await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: resetTokenInput.value,
        newPassword: resetNewPasswordInput.value,
      }),
    });
    if (!response.ok) {
      setFieldError('reset-token', data.fields?.token || '');
      setFieldError('reset-new-password', data.fields?.newPassword || '');
      setBanner(data.error || 'Could not reset password.');
      return;
    }
    resetForm.reset();
    forgotForm.reset();
    switchAuthMode('login');
    setBanner(data.message || 'Password reset successful. Sign in now.', 'success');
  } catch (err) {
    setBanner(err.message || 'Network error while resetting password.');
  } finally {
    resetSubmitBtn.disabled = false;
  }
});

adminAuditOutcomeFilter.addEventListener('change', () => loadAdminDashboard());
adminAuditActionFilter.addEventListener('change', () => loadAdminDashboard());

logoutAllBtn.addEventListener('click', async () => {
  try {
    const { response, data } = await apiFetch('/api/auth/logout-all', { method: 'POST' });
    if (!response.ok) {
      setBanner(data.error || 'Could not revoke all sessions.');
      return;
    }
    setStoredToken('');
    currentTokenExpiry = '';
    currentUser = null;
    switchAuthMode('login');
    setBanner('All active sessions have been signed out.', 'success');
  } catch {
    setBanner('Network error while signing out all devices.');
  }
});

deleteAccountForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setBanner('');
  setFieldError('delete-account-password', '');
  const password = deleteAccountPasswordInput.value;
  if (!password) {
    setFieldError('delete-account-password', 'Current password is required.');
    return;
  }
  deleteAccountBtn.disabled = true;
  try {
    const { response, data } = await apiFetch('/api/auth/account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
    if (!response.ok) {
      setFieldError('delete-account-password', data.fields?.password || '');
      setBanner(data.error || 'Could not delete account.');
      return;
    }
    deleteAccountForm.reset();
    setStoredToken('');
    currentTokenExpiry = '';
    currentUser = null;
    switchAuthMode('login');
    setBanner(data.message || 'Account permanently deleted.', 'success');
  } catch {
    setBanner('Network error while deleting account.');
  } finally {
    deleteAccountBtn.disabled = false;
  }
});

headerSignoutBtn.addEventListener('click', async () => {
  if (getStoredToken()) {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear local session even if server logout call fails
    }
  }
  setStoredToken('');
  currentTokenExpiry = '';
  currentUser = null;
  editingMessageId = null;
  selectedCategory = 'All';
  selectedLocation = 'All';
  currentQuery = '';
  activeDetailJobId = null;
  activeConversationId = null;
  conversationThread.hidden = true;
  jobSearchInput.value = '';
  switchAuthMode('login');
  setBanner('You have signed out.', 'success');
});

// Restore session on page load if a token is present.
(async () => {
  if (!getStoredToken()) return;
  try {
    const { response, data } = await apiFetch('/api/auth/me');
    if (!response.ok) {
      await handleUnauthorized(data);
      return;
    }
    currentTokenExpiry = data.tokenExpiresAt || '';
    enterWorkspace(data.user, currentTokenExpiry);
  } catch {
    setBanner('Network error while restoring session.');
  }
})();
