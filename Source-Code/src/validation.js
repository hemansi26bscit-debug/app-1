'use strict';

const NAME_REGEX = /^[\p{L}][\p{L}\p{M}' .-]*$/u;
const EMAIL_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const PHONE_ALLOWED_REGEX = /^[+\d\s().-]+$/;
const PHONE_NORMALIZED_REGEX = /^\+?\d{10,15}$/;

function normalizeName(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

function normalizePhone(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

function validateName(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { valid: false, value: '', error: 'Full name is required.' };
  }
  const normalized = normalizeName(value);
  if (normalized.length < 2) {
    return { valid: false, value: normalized, error: 'Full name must be at least 2 characters.' };
  }
  if (normalized.length > 100) {
    return { valid: false, value: normalized, error: 'Full name must be 100 characters or fewer.' };
  }
  if (!NAME_REGEX.test(normalized)) {
    return {
      valid: false,
      value: normalized,
      error: 'Full name may only contain letters, spaces, hyphens, apostrophes, and periods.',
    };
  }
  return { valid: true, value: normalized, error: null };
}

function validateEmail(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { valid: false, value: '', error: 'Email address is required.' };
  }
  const normalized = normalizeEmail(value);
  if (normalized.length > 254) {
    return { valid: false, value: normalized, error: 'Email address must be 254 characters or fewer.' };
  }
  const [localPart, domainPart] = normalized.split('@');
  if (
    !localPart ||
    !domainPart ||
    normalized.split('@').length !== 2 ||
    localPart.length > 64 ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    !EMAIL_REGEX.test(normalized)
  ) {
    return { valid: false, value: normalized, error: 'Enter a valid email address.' };
  }
  const tld = domainPart.split('.').pop() || '';
  if (tld.length < 2) {
    return { valid: false, value: normalized, error: 'Enter a valid email address.' };
  }
  return { valid: true, value: normalized, error: null };
}

function validatePhone(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { valid: false, value: '', error: 'Phone number is required.' };
  }
  const trimmed = value.trim();
  if (!PHONE_ALLOWED_REGEX.test(trimmed) || (trimmed.match(/\+/g) || []).length > 1) {
    return {
      valid: false,
      value: '',
      error: 'Phone number may only contain digits, spaces, parentheses, hyphens, periods, and a leading +.',
    };
  }
  if (trimmed.includes('+') && !trimmed.startsWith('+')) {
    return {
      valid: false,
      value: '',
      error: 'The + symbol may only appear at the start of the phone number.',
    };
  }
  const normalized = normalizePhone(trimmed);
  if (!PHONE_NORMALIZED_REGEX.test(normalized)) {
    return {
      valid: false,
      value: normalized,
      error: 'Phone number must contain between 10 and 15 digits.',
    };
  }
  return { valid: true, value: normalized, error: null };
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length === 0) {
    return { valid: false, error: 'Password is required.' };
  }
  if (value.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (value.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer.' };
  }
  const missing = [];
  if (!/[a-z]/.test(value)) missing.push('one lowercase letter');
  if (!/[A-Z]/.test(value)) missing.push('one uppercase letter');
  if (!/\d/.test(value)) missing.push('one number');
  if (!/[^A-Za-z0-9\s]/.test(value)) missing.push('one special character');

  if (missing.length > 0) {
    return {
      valid: false,
      error: `Password must include at least ${missing.join(', ')}.`,
    };
  }
  return { valid: true, error: null };
}

function validateRegistrationInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }

  const nameCheck = validateName(payload.name);
  const emailCheck = validateEmail(payload.email);
  const phoneCheck = validatePhone(payload.phone);
  const passwordCheck = validatePassword(payload.password);

  const errors = {};
  if (!nameCheck.valid) errors.name = nameCheck.error;
  if (!emailCheck.valid) errors.email = emailCheck.error;
  if (!phoneCheck.valid) errors.phone = phoneCheck.error;
  if (!passwordCheck.valid) errors.password = passwordCheck.error;

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: {},
    data: {
      name: nameCheck.value,
      email: emailCheck.value,
      phone: phoneCheck.value,
      password: payload.password,
    },
  };
}

function validateLoginInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }

  const emailCheck = validateEmail(payload.email);
  const errors = {};
  if (!emailCheck.valid) errors.email = emailCheck.error;

  if (typeof payload.password !== 'string' || payload.password.length === 0) {
    errors.password = 'Password is required.';
  } else if (payload.password.length > 128) {
    errors.password = 'Password must be 128 characters or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: {},
    data: {
      email: emailCheck.value,
      password: payload.password,
    },
  };
}

function validateOptionalText(value, fieldLabel, maxLength) {
  if (value === undefined || value === null) {
    return { valid: true, provided: false, value: '', error: null };
  }
  if (typeof value !== 'string') {
    return {
      valid: false,
      provided: true,
      value: '',
      error: `${fieldLabel} must be text.`,
    };
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    return {
      valid: false,
      provided: true,
      value: normalized,
      error: `${fieldLabel} must be ${maxLength} characters or fewer.`,
    };
  }
  return { valid: true, provided: true, value: normalized, error: null };
}

function validateProfileUpdateInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }

  const errors = {};
  const data = {};

  if (payload.name !== undefined) {
    const nameCheck = validateName(payload.name);
    if (!nameCheck.valid) errors.name = nameCheck.error;
    else data.name = nameCheck.value;
  }

  if (payload.phone !== undefined) {
    const phoneCheck = validatePhone(payload.phone);
    if (!phoneCheck.valid) errors.phone = phoneCheck.error;
    else data.phone = phoneCheck.value;
  }

  for (const [key, label, maxLen] of [
    ['headline', 'Headline', 120],
    ['bio', 'Bio', 500],
    ['location', 'Location', 100],
    ['skills', 'Skills', 300],
  ]) {
    const check = validateOptionalText(payload[key], label, maxLen);
    if (!check.valid) errors[key] = check.error;
    else if (check.provided) data[key] = check.value;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  if (Object.keys(data).length === 0) {
    return {
      valid: false,
      errors: { form: 'Provide at least one profile field to update.' },
      data: null,
    };
  }

  return { valid: true, errors: {}, data };
}

function validateMessageInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }

  if (typeof payload.content !== 'string' || payload.content.trim().length === 0) {
    return {
      valid: false,
      errors: { content: 'Message content is required.' },
      data: null,
    };
  }

  const content = payload.content.trim();
  if (content.length > 500) {
    return {
      valid: false,
      errors: { content: 'Message must be 500 characters or fewer.' },
      data: null,
    };
  }

  return { valid: true, errors: {}, data: { content } };
}

module.exports = {
  normalizeName,
  normalizeEmail,
  normalizePhone,
  validateName,
  validateEmail,
  validatePhone,
  validatePassword,
  validateRegistrationInput,
  validateLoginInput,
  validateProfileUpdateInput,
  validateMessageInput,
};
