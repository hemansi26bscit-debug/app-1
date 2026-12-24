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

const PROFILE_VISIBILITIES = ['public', 'employers', 'private'];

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

  if (payload.profileVisibility !== undefined) {
    const rawVis =
      typeof payload.profileVisibility === 'string'
        ? payload.profileVisibility.trim().toLowerCase()
        : '';
    if (!PROFILE_VISIBILITIES.includes(rawVis)) {
      errors.profileVisibility = `Select a valid visibility (${PROFILE_VISIBILITIES.join(', ')}).`;
    } else {
      data.profileVisibility = rawVis;
    }
  }

  if (payload.shareContactOnApply !== undefined) {
    if (typeof payload.shareContactOnApply !== 'boolean') {
      errors.shareContactOnApply = 'shareContactOnApply must be a boolean.';
    } else {
      data.shareContactOnApply = payload.shareContactOnApply;
    }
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

const JOB_CATEGORIES = [
  'Engineering',
  'Design',
  'Data & Analytics',
  'Marketing',
  'Operations',
  'Human Resources',
  'Finance',
  'Other',
];

const WORK_MODES = ['Hybrid', 'Remote', 'On-site', 'Contract'];
const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];

function validateRequiredText(value, fieldLabel, minLength, maxLength) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { valid: false, value: '', error: `${fieldLabel} is required.` };
  }
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length < minLength) {
    return {
      valid: false,
      value: normalized,
      error: `${fieldLabel} must be at least ${minLength} characters.`,
    };
  }
  if (normalized.length > maxLength) {
    return {
      valid: false,
      value: normalized,
      error: `${fieldLabel} must be ${maxLength} characters or fewer.`,
    };
  }
  return { valid: true, value: normalized, error: null };
}

function validateJobPostInput(payload, defaultCompany = '') {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }

  const errors = {};
  const titleCheck = validateRequiredText(payload.title, 'Job title', 3, 100);
  if (!titleCheck.valid) errors.title = titleCheck.error;

  const rawCompany =
    payload.company === undefined || payload.company === null || String(payload.company).trim() === ''
      ? defaultCompany
      : payload.company;
  const companyCheck = validateRequiredText(rawCompany, 'Company name', 2, 100);
  if (!companyCheck.valid) errors.company = companyCheck.error;

  const rawDesc = typeof payload.description === 'string' ? payload.description.trim() : '';
  if (!rawDesc) {
    errors.description = 'Job description is required.';
  } else if (rawDesc.length < 20) {
    errors.description = 'Job description must be at least 20 characters.';
  } else if (rawDesc.length > 2000) {
    errors.description = 'Job description must be 2000 characters or fewer.';
  }

  const rawCategory = typeof payload.category === 'string' ? payload.category.trim() : '';
  const matchedCategory = JOB_CATEGORIES.find(
    (c) => c.toLowerCase() === rawCategory.toLowerCase()
  );
  if (!matchedCategory) {
    errors.category = `Select a valid category (${JOB_CATEGORIES.join(', ')}).`;
  }

  const locationCheck = validateRequiredText(payload.location, 'Location', 2, 100);
  if (!locationCheck.valid) errors.location = locationCheck.error;

  const salaryInput = payload.salary ?? payload.salaryRange;
  const salaryCheck = validateRequiredText(salaryInput, 'Salary', 2, 60);
  if (!salaryCheck.valid) errors.salary = salaryCheck.error;

  const emailCheck = validateEmail(payload.contactEmail);
  if (!emailCheck.valid) errors.contactEmail = emailCheck.error;

  let contactPhone = '';
  if (payload.contactPhone !== undefined && payload.contactPhone !== null && String(payload.contactPhone).trim() !== '') {
    const phoneCheck = validatePhone(payload.contactPhone);
    if (!phoneCheck.valid) errors.contactPhone = phoneCheck.error;
    else contactPhone = phoneCheck.value;
  }

  const rawWorkMode =
    payload.workMode && typeof payload.workMode === 'string' ? payload.workMode.trim() : 'Hybrid';
  const matchedWorkMode = WORK_MODES.find((m) => m.toLowerCase() === rawWorkMode.toLowerCase());
  if (!matchedWorkMode) {
    errors.workMode = `Select a valid work mode (${WORK_MODES.join(', ')}).`;
  }

  const rawEmploymentType =
    payload.employmentType && typeof payload.employmentType === 'string'
      ? payload.employmentType.trim()
      : 'Full-time';
  const matchedEmploymentType = EMPLOYMENT_TYPES.find(
    (t) => t.toLowerCase() === rawEmploymentType.toLowerCase()
  );
  if (!matchedEmploymentType) {
    errors.employmentType = `Select a valid employment type (${EMPLOYMENT_TYPES.join(', ')}).`;
  }

  const expCheck = validateOptionalText(payload.experienceLevel, 'Experience level', 50);
  if (!expCheck.valid) errors.experienceLevel = expCheck.error;

  const skillsCheck = validateOptionalText(payload.skills, 'Skills', 300);
  if (!skillsCheck.valid) errors.skills = skillsCheck.error;

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: {},
    data: {
      title: titleCheck.value,
      company: companyCheck.value,
      category: matchedCategory,
      location: locationCheck.value,
      workMode: matchedWorkMode,
      employmentType: matchedEmploymentType,
      salaryRange: salaryCheck.value,
      experienceLevel: expCheck.provided && expCheck.value ? expCheck.value : '0-2 years',
      description: rawDesc,
      skills: skillsCheck.provided ? skillsCheck.value : '',
      contactEmail: emailCheck.value,
      contactPhone,
    },
  };
}

function validateJobApplicationInput(payload) {
  if (payload === undefined || payload === null) {
    return { valid: true, errors: {}, data: { coverNote: '' } };
  }
  if (typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const coverNoteCheck = validateOptionalText(payload.coverNote, 'Cover note', 1000);
  if (!coverNoteCheck.valid) {
    return {
      valid: false,
      errors: { coverNote: coverNoteCheck.error },
      data: null,
    };
  }
  return {
    valid: true,
    errors: {},
    data: { coverNote: coverNoteCheck.provided ? coverNoteCheck.value : '' },
  };
}

const APPLICATION_STATUSES = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview',
  'Accepted',
  'Rejected',
  'Withdrawn',
];

function validateApplicationStatusInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const errors = {};
  const rawStatus = typeof payload.status === 'string' ? payload.status.trim() : '';
  const matched = APPLICATION_STATUSES.find(
    (s) => s.toLowerCase() === rawStatus.toLowerCase()
  );
  if (!matched) {
    errors.status = `Select a valid status (${APPLICATION_STATUSES.join(', ')}).`;
  }

  const reviewNoteCheck = validateOptionalText(payload.reviewNote, 'Review note', 500);
  if (!reviewNoteCheck.valid) {
    errors.reviewNote = reviewNoteCheck.error;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  const data = { status: matched };
  if (reviewNoteCheck.provided) {
    data.reviewNote = reviewNoteCheck.value;
  }
  return { valid: true, errors: {}, data };
}

const JOB_STATUSES = ['Open', 'Assigned', 'Completed'];

const JOB_STATUS_TRANSITIONS = {
  Open: ['Open', 'Assigned', 'Completed'],
  Assigned: ['Open', 'Assigned', 'Completed'],
  Completed: ['Completed'],
};

function validateJobStatusInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const rawStatus = typeof payload.status === 'string' ? payload.status.trim() : '';
  const matched = JOB_STATUSES.find((s) => s.toLowerCase() === rawStatus.toLowerCase());
  if (!matched) {
    return {
      valid: false,
      errors: { status: `Select a valid job status (${JOB_STATUSES.join(', ')}).` },
      data: null,
    };
  }
  return { valid: true, errors: {}, data: { status: matched } };
}

function validateDirectMessageInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const rawBody = typeof payload.body === 'string' ? payload.body.trim() : '';
  if (!rawBody) {
    return {
      valid: false,
      errors: { body: 'Message text is required.' },
      data: null,
    };
  }
  if (rawBody.length > 1000) {
    return {
      valid: false,
      errors: { body: 'Message must be 1000 characters or fewer.' },
      data: null,
    };
  }
  return { valid: true, errors: {}, data: { body: rawBody } };
}

const USER_ROLES = ['user', 'poster', 'admin'];
const REPORT_TARGET_TYPES = ['job', 'user'];
const REPORT_STATUSES = ['Open', 'Reviewed', 'Resolved', 'Dismissed'];

function validateAdminUserUpdateInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const errors = {};
  const data = {};

  if (payload.role !== undefined) {
    const rawRole = typeof payload.role === 'string' ? payload.role.trim().toLowerCase() : '';
    if (!USER_ROLES.includes(rawRole)) {
      errors.role = `Select a valid role (${USER_ROLES.join(', ')}).`;
    } else {
      data.role = rawRole;
    }
  }

  if (payload.isSuspended !== undefined) {
    if (typeof payload.isSuspended !== 'boolean') {
      errors.isSuspended = 'isSuspended must be a boolean.';
    } else {
      data.isSuspended = payload.isSuspended;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }
  if (Object.keys(data).length === 0) {
    return {
      valid: false,
      errors: { form: 'Provide role or isSuspended to update.' },
      data: null,
    };
  }
  return { valid: true, errors: {}, data };
}

function validateReportInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const errors = {};
  const rawType = typeof payload.targetType === 'string' ? payload.targetType.trim().toLowerCase() : '';
  if (!REPORT_TARGET_TYPES.includes(rawType)) {
    errors.targetType = `Select a valid target type (${REPORT_TARGET_TYPES.join(', ')}).`;
  }
  const targetId = Number(payload.targetId);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    errors.targetId = 'Provide a valid numeric target ID.';
  }
  const reasonCheck = validateRequiredText(payload.reason, 'Reason', 10, 500);
  if (!reasonCheck.valid) {
    errors.reason = reasonCheck.error;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }
  return {
    valid: true,
    errors: {},
    data: { targetType: rawType, targetId, reason: reasonCheck.value },
  };
}

function validateReportUpdateInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const errors = {};
  const rawStatus = typeof payload.status === 'string' ? payload.status.trim() : '';
  const matchedStatus = REPORT_STATUSES.find((s) => s.toLowerCase() === rawStatus.toLowerCase());
  if (!matchedStatus) {
    errors.status = `Select a valid report status (${REPORT_STATUSES.join(', ')}).`;
  }
  const noteCheck = validateOptionalText(payload.resolutionNote, 'Resolution note', 500);
  if (!noteCheck.valid) {
    errors.resolutionNote = noteCheck.error;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }
  const data = { status: matchedStatus };
  if (noteCheck.provided) data.resolutionNote = noteCheck.value;
  return { valid: true, errors: {}, data };
}

function validateForgotPasswordInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const emailCheck = validateEmail(payload.email);
  if (!emailCheck.valid) {
    return { valid: false, errors: { email: emailCheck.error }, data: null };
  }
  return { valid: true, errors: {}, data: { email: emailCheck.value } };
}

function validateResetPasswordInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  const errors = {};
  const token = typeof payload.token === 'string' ? payload.token.trim() : '';
  if (!token || token.length < 20 || token.length > 256) {
    errors.token = 'A valid password recovery token is required.';
  }
  const pwCheck = validatePassword(payload.newPassword);
  if (!pwCheck.valid) {
    errors.newPassword = pwCheck.error;
  }
  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }
  return { valid: true, errors: {}, data: { token, newPassword: payload.newPassword } };
}

function validateDeleteAccountInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'Request body must be a JSON object.' },
      data: null,
    };
  }
  if (typeof payload.password !== 'string' || payload.password.length === 0) {
    return {
      valid: false,
      errors: { password: 'Enter your current password to confirm account deletion.' },
      data: null,
    };
  }
  return { valid: true, errors: {}, data: { password: payload.password } };
}

module.exports = {
  JOB_CATEGORIES,
  WORK_MODES,
  EMPLOYMENT_TYPES,
  JOB_STATUSES,
  JOB_STATUS_TRANSITIONS,
  APPLICATION_STATUSES,
  USER_ROLES,
  PROFILE_VISIBILITIES,
  REPORT_TARGET_TYPES,
  REPORT_STATUSES,
  normalizeName,
  normalizeEmail,
  normalizePhone,
  validateName,
  validateEmail,
  validatePhone,
  validatePassword,
  validateRegistrationInput,
  validateLoginInput,
  validateForgotPasswordInput,
  validateResetPasswordInput,
  validateDeleteAccountInput,
  validateProfileUpdateInput,
  validateMessageInput,
  validateJobPostInput,
  validateJobStatusInput,
  validateJobApplicationInput,
  validateApplicationStatusInput,
  validateDirectMessageInput,
  validateAdminUserUpdateInput,
  validateReportInput,
  validateReportUpdateInput,
};
