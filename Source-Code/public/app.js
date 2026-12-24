'use strict';

const TOKEN_STORAGE_KEY = 'jobora_auth_token';

const tabs = document.getElementById('auth-tabs');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');

const loginForm = document.getElementById('login-form');
const loginSubmitBtn = document.getElementById('login-submit-btn');
const toggleLoginPasswordBtn = document.getElementById('toggle-login-password');
const loginPasswordInput = document.getElementById('login-password');

const registerForm = document.getElementById('register-form');
const banner = document.getElementById('form-banner');
const submitBtn = document.getElementById('submit-btn');
const togglePasswordBtn = document.getElementById('toggle-password');
const passwordInput = document.getElementById('password');
const rulesList = document.getElementById('password-rules');

const successPanel = document.getElementById('success-panel');
const successTitle = document.getElementById('success-title');
const successSummary = document.getElementById('success-summary');
const sessionDetails = document.getElementById('session-details');
const sessionPhone = document.getElementById('session-phone');
const sessionExpiry = document.getElementById('session-expiry');
const verifySessionBtn = document.getElementById('verify-session-btn');
const actionBtn = document.getElementById('register-another');

const REGISTER_FIELDS = ['name', 'email', 'phone', 'password'];
const LOGIN_FIELDS = ['login-email', 'login-password'];

let activeMode = 'login';
let panelMode = 'none'; // 'registered' | 'authenticated' | 'none'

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
  for (const field of [...REGISTER_FIELDS, ...LOGIN_FIELDS]) {
    setFieldError(field, '');
  }
}

function switchMode(mode) {
  activeMode = mode;
  panelMode = 'none';
  clearErrors();
  tabs.hidden = false;
  successPanel.hidden = true;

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

function showAuthenticatedPanel(user, expiresAt) {
  panelMode = 'authenticated';
  clearErrors();
  tabs.hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  successPanel.hidden = false;

  pageTitle.textContent = 'Welcome back';
  pageSubtitle.textContent = 'Your Jobora session is authenticated with a signed JWT.';

  successTitle.textContent = `Signed in as ${user.name}`;
  successSummary.textContent = user.email;
  sessionPhone.textContent = user.phone;
  sessionExpiry.textContent = expiresAt
    ? new Date(expiresAt).toLocaleString()
    : 'Unknown';
  sessionDetails.hidden = false;
  verifySessionBtn.hidden = false;
  actionBtn.textContent = 'Sign out';
}

function showRegisteredPanel(user) {
  panelMode = 'registered';
  clearErrors();
  tabs.hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  successPanel.hidden = false;

  successTitle.textContent = 'Account created';
  successSummary.textContent = `Welcome, ${user.name}. Your account (${user.email}) is ready.`;
  sessionDetails.hidden = true;
  verifySessionBtn.hidden = true;
  actionBtn.textContent = 'Sign in now';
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

async function restoreOrVerifySession(showSuccessBanner = false) {
  const token = getStoredToken();
  if (!token) return;

  try {
    const response = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setStoredToken('');
      switchMode('login');
      setBanner(data.error || 'Session expired. Please sign in again.');
      return;
    }
    showAuthenticatedPanel(data.user, data.tokenExpiresAt);
    if (showSuccessBanner) {
      setBanner('Session token verified successfully.', 'success');
    }
  } catch {
    setBanner('Network error while verifying session.');
  }
}

tabLogin.addEventListener('click', () => switchMode('login'));
tabRegister.addEventListener('click', () => switchMode('register'));

bindPasswordToggle(togglePasswordBtn, passwordInput);
bindPasswordToggle(toggleLoginPasswordBtn, loginPasswordInput);

passwordInput.addEventListener('input', () => {
  updatePasswordRules(passwordInput.value);
});

for (const field of [...REGISTER_FIELDS, ...LOGIN_FIELDS]) {
  document.getElementById(field).addEventListener('input', () => {
    setFieldError(field, '');
  });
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
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (data.fields && typeof data.fields === 'object') {
        if (data.fields.email) setFieldError('login-email', data.fields.email);
        if (data.fields.password) setFieldError('login-password', data.fields.password);
      }
      setBanner(data.error || 'Login failed. Please try again.');
      return;
    }

    setStoredToken(data.token);
    loginForm.reset();
    showAuthenticatedPanel(data.user, data.expiresAt);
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
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (data.fields && typeof data.fields === 'object') {
        for (const [field, msg] of Object.entries(data.fields)) {
          setFieldError(field, msg);
        }
      }
      setBanner(data.error || 'Registration failed. Please try again.');
      return;
    }

    registerForm.reset();
    updatePasswordRules('');
    showRegisteredPanel(data.user);
    document.getElementById('login-email').value = data.user.email;
  } catch {
    setBanner('Network error. Make sure the Jobora server is running and try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create account';
  }
});

verifySessionBtn.addEventListener('click', () => {
  restoreOrVerifySession(true);
});

actionBtn.addEventListener('click', () => {
  if (panelMode === 'authenticated') {
    setStoredToken('');
    switchMode('login');
    setBanner('You have signed out.', 'success');
    return;
  }
  switchMode('login');
});

// Attempt to restore an active session when the page loads.
restoreOrVerifySession(false);
