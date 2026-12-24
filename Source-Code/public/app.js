'use strict';

const TOKEN_STORAGE_KEY = 'jobora_auth_token';

const pageContainer = document.getElementById('page-container');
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
const tabProfile = document.getElementById('tab-profile');
const tabMessages = document.getElementById('tab-messages');
const homeView = document.getElementById('home-view');
const postJobView = document.getElementById('post-job-view');
const profileView = document.getElementById('profile-view');
const messagesView = document.getElementById('messages-view');
const findJobsSection = document.getElementById('find-jobs-section');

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
const jobDetailPanel = document.getElementById('job-detail-panel');
const detailJobTitle = document.getElementById('detail-job-title');
const detailJobCompany = document.getElementById('detail-job-company');
const detailJobMeta = document.getElementById('detail-job-meta');
const detailJobDescription = document.getElementById('detail-job-description');
const detailJobSkills = document.getElementById('detail-job-skills');
const detailJobContact = document.getElementById('detail-job-contact');
const detailJobPosted = document.getElementById('detail-job-posted');
const deleteJobBtn = document.getElementById('delete-job-btn');
const closeJobDetailBtn = document.getElementById('close-job-detail-btn');

// Post a Job elements
const postJobForm = document.getElementById('post-job-form');
const postJobSubmitBtn = document.getElementById('post-job-submit-btn');

// Profile elements
const profileForm = document.getElementById('profile-form');
const profileMeta = document.getElementById('profile-meta');
const saveProfileBtn = document.getElementById('save-profile-btn');
const verifySessionBtn = document.getElementById('verify-session-btn');

// Messages elements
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

let currentTokenExpiry = '';
let currentUser = null;
let editingMessageId = null;
let selectedCategory = 'All';
let selectedLocation = 'All';
let currentQuery = '';
let activeDetailJobId = null;

function setBanner(message, type = 'error') {
  if (!message) {
    banner.hidden = true;
    banner.textContent = '';
    banner.classList.remove('success');
    return;
  }
  banner.textContent = message;
  banner.classList.toggle('success', type === 'success');
  banner.hidden = false;
}

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(`${inputId}-error`);
  if (!input || !errorEl) return;

  errorEl.textContent = message || '';
  if (message) {
    input.setAttribute('aria-invalid', 'true');
  } else {
    input.removeAttribute('aria-invalid');
  }
}

function clearErrors() {
  setBanner('');
  for (const field of [
    ...REGISTER_FIELDS,
    ...LOGIN_FIELDS,
    ...PROFILE_FIELDS,
    ...JOB_FORM_FIELDS,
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
    // ignore storage errors
  }
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  return { response, data };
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

function switchAuthMode(mode) {
  clearErrors();
  pageContainer.classList.remove('wide');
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

  pageTitle.textContent = isLogin ? 'Sign in to Jobora' : 'Create your account';
  pageSubtitle.textContent = isLogin
    ? 'Enter your registered email and password to access your account.'
    : 'Register to save jobs, track applications, and manage your Jobora profile.';
}

function switchWorkspaceTab(tab) {
  setBanner('');
  const isFindJobs = tab === 'findJobs';
  const effectiveTab = isFindJobs ? 'home' : tab;

  const map = {
    home: [tabHome, homeView, 'Explore available jobs, recent postings, and categories.'],
    findJobs: [tabFindJobs, homeView, 'Search and filter jobs by category and location.'],
    postJob: [tabPostJob, postJobView, 'Publish a new job listing with validated details and contact info.'],
    profile: [tabProfile, profileView, 'View and update your personal Jobora profile.'],
    messages: [tabMessages, messagesView, 'Post updates — you can only edit or delete your own messages.'],
  };

  for (const [key, [tabBtn, viewEl]] of Object.entries(map)) {
    const active = key === tab;
    tabBtn.classList.toggle('active', active);
    tabBtn.setAttribute('aria-selected', String(active));
    if (key !== 'findJobs') {
      viewEl.hidden = key !== effectiveTab;
    }
  }
  homeView.hidden = effectiveTab !== 'home';

  const name = currentUser?.name || 'User';
  pageTitle.textContent =
    tab === 'home'
      ? `Home Dashboard — ${name}`
      : tab === 'findJobs'
        ? 'Find Jobs'
        : tab === 'postJob'
          ? 'Post a Job'
          : `Welcome, ${name}`;
  pageSubtitle.textContent = map[tab][2];

  if (tab === 'home' || tab === 'findJobs') {
    loadDashboard().then(() => {
      if (isFindJobs) {
        findJobsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        jobSearchInput.focus();
      }
    });
  }
  if (tab === 'postJob' && currentUser) {
    const contactEmailEl = document.getElementById('job-contact-email');
    if (!contactEmailEl.value && currentUser.email) {
      contactEmailEl.value = currentUser.email;
    }
  }
  if (tab === 'profile') loadProfile(false);
  if (tab === 'messages') loadMessages();
}

function enterWorkspace(user, expiresAt) {
  currentUser = user;
  if (expiresAt) currentTokenExpiry = expiresAt;
  pageContainer.classList.add('wide');
  authTabs.hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  registeredPanel.hidden = true;
  headerSignoutBtn.hidden = false;
  workspacePanel.hidden = false;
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

// Dashboard rendering (XSS-safe DOM creation)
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

async function openJobDetail(jobId) {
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
    const job = data.job;
    detailJobTitle.textContent = job.title;
    detailJobCompany.textContent = `${job.company} · ${job.category}`;
    detailJobMeta.textContent = '';
    for (const item of [job.location, job.workMode, job.employmentType, job.experienceLevel, job.salaryRange]) {
      const span = document.createElement('span');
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

    detailJobContact.textContent = '';
    if (job.contactEmail) {
      const p = document.createElement('p');
      const strong = document.createElement('strong');
      strong.textContent = 'Contact email: ';
      p.append(strong, document.createTextNode(job.contactEmail));
      detailJobContact.appendChild(p);
    }
    if (job.contactPhone) {
      const p = document.createElement('p');
      const strong = document.createElement('strong');
      strong.textContent = 'Contact phone: ';
      p.append(strong, document.createTextNode(job.contactPhone));
      detailJobContact.appendChild(p);
    }
    detailJobContact.hidden = !job.contactEmail && !job.contactPhone;

    activeDetailJobId = job.id;
    deleteJobBtn.hidden = !job.isOwner;
    detailJobPosted.textContent = `${formatRelativeTime(job.postedAt)} (${new Date(job.postedAt).toLocaleDateString()})`;
    jobDetailPanel.hidden = false;
    jobDetailPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
  if (currentQuery) {
    params.set('q', currentQuery);
  }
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

async function loadMessages() {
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
tabProfile.addEventListener('click', () => switchWorkspaceTab('profile'));
tabMessages.addEventListener('click', () => switchWorkspaceTab('messages'));

bindPasswordToggle(togglePasswordBtn, passwordInput);
bindPasswordToggle(toggleLoginPasswordBtn, loginPasswordInput);

passwordInput.addEventListener('input', () => updatePasswordRules(passwordInput.value));

for (const field of [
  ...REGISTER_FIELDS,
  ...LOGIN_FIELDS,
  ...PROFILE_FIELDS,
  ...JOB_FORM_FIELDS,
  'new-message-content',
]) {
  document.getElementById(field).addEventListener('input', () => setFieldError(field, ''));
}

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
    jobDetailPanel.hidden = true;
    setBanner('Job deleted.', 'success');
    await loadDashboard();
  } catch {
    setBanner('Network error while deleting job.');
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
    switchWorkspaceTab('home');
    setBanner(`Job "${data.job.title}" published successfully.`, 'success');
    await openJobDetail(data.job.id);
  } catch {
    setBanner('Network error while publishing job.');
  } finally {
    postJobSubmitBtn.disabled = false;
    postJobSubmitBtn.textContent = 'Publish job';
  }
});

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
  jobDetailPanel.hidden = true;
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

headerSignoutBtn.addEventListener('click', () => {
  setStoredToken('');
  currentTokenExpiry = '';
  currentUser = null;
  editingMessageId = null;
  selectedCategory = 'All';
  selectedLocation = 'All';
  currentQuery = '';
  jobSearchInput.value = '';
  jobDetailPanel.hidden = true;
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
