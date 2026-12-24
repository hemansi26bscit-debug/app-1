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
const tabProfile = document.getElementById('tab-profile');
const tabMessages = document.getElementById('tab-messages');
const profileView = document.getElementById('profile-view');
const messagesView = document.getElementById('messages-view');

const profileForm = document.getElementById('profile-form');
const profileMeta = document.getElementById('profile-meta');
const saveProfileBtn = document.getElementById('save-profile-btn');
const verifySessionBtn = document.getElementById('verify-session-btn');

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

let currentTokenExpiry = '';
let editingMessageId = null;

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
  const isProfile = tab === 'profile';
  tabProfile.classList.toggle('active', isProfile);
  tabProfile.setAttribute('aria-selected', String(isProfile));
  tabMessages.classList.toggle('active', !isProfile);
  tabMessages.setAttribute('aria-selected', String(!isProfile));
  profileView.hidden = !isProfile;
  messagesView.hidden = isProfile;

  if (!isProfile) {
    loadMessages();
  }
}

function enterWorkspace(profile, expiresAt) {
  if (expiresAt) currentTokenExpiry = expiresAt;
  pageContainer.classList.add('wide');
  authTabs.hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  registeredPanel.hidden = true;
  headerSignoutBtn.hidden = false;
  workspacePanel.hidden = false;

  pageTitle.textContent = `Welcome, ${profile.name}`;
  pageSubtitle.textContent = 'Manage your personal profile and messages securely.';
  populateProfileForm(profile);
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
  switchAuthMode('login');
  setBanner(data.error || 'Session expired. Please sign in again.');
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
    enterWorkspace(data.profile, currentTokenExpiry);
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
tabProfile.addEventListener('click', () => switchWorkspaceTab('profile'));
tabMessages.addEventListener('click', () => switchWorkspaceTab('messages'));

bindPasswordToggle(togglePasswordBtn, passwordInput);
bindPasswordToggle(toggleLoginPasswordBtn, loginPasswordInput);

passwordInput.addEventListener('input', () => updatePasswordRules(passwordInput.value));

for (const field of [
  ...REGISTER_FIELDS,
  ...LOGIN_FIELDS,
  ...PROFILE_FIELDS,
  'new-message-content',
]) {
  document.getElementById(field).addEventListener('input', () => setFieldError(field, ''));
}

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
    switchWorkspaceTab('profile');
    await loadProfile(false);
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
  editingMessageId = null;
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
    await loadProfile(false);
  } catch {
    setBanner('Network error while restoring session.');
  }
})();
