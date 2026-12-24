'use strict';

const form = document.getElementById('register-form');
const banner = document.getElementById('form-banner');
const submitBtn = document.getElementById('submit-btn');
const togglePasswordBtn = document.getElementById('toggle-password');
const passwordInput = document.getElementById('password');
const rulesList = document.getElementById('password-rules');
const successPanel = document.getElementById('success-panel');
const successSummary = document.getElementById('success-summary');
const registerAnotherBtn = document.getElementById('register-another');

const FIELDS = ['name', 'email', 'phone', 'password'];

function setBanner(message) {
  if (!message) {
    banner.hidden = true;
    banner.textContent = '';
    return;
  }
  banner.textContent = message;
  banner.hidden = false;
}

function setFieldError(field, message) {
  const input = document.getElementById(field);
  const errorEl = document.getElementById(`${field}-error`);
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
  for (const field of FIELDS) {
    setFieldError(field, '');
  }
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

function validateClient(data) {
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

togglePasswordBtn.addEventListener('click', () => {
  const showing = passwordInput.type === 'text';
  passwordInput.type = showing ? 'password' : 'text';
  togglePasswordBtn.textContent = showing ? 'Show' : 'Hide';
  togglePasswordBtn.setAttribute('aria-pressed', String(!showing));
  togglePasswordBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
});

passwordInput.addEventListener('input', () => {
  updatePasswordRules(passwordInput.value);
});

for (const field of FIELDS) {
  document.getElementById(field).addEventListener('input', () => {
    setFieldError(field, '');
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    name: form.name.value,
    email: form.email.value,
    phone: form.phone.value,
    password: form.password.value,
  };

  const clientErrors = validateClient(payload);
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

    form.hidden = true;
    successPanel.hidden = false;
    successSummary.textContent = `Welcome, ${data.user.name}. Your account (${data.user.email}) is now registered.`;
  } catch {
    setBanner('Network error. Make sure the Jobora server is running and try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create account';
  }
});

registerAnotherBtn.addEventListener('click', () => {
  form.reset();
  updatePasswordRules('');
  clearErrors();
  successPanel.hidden = true;
  form.hidden = false;
});
