'use strict';

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|secret|token|authorization|cookie|hash|credential|api[-_]?key|nonce|salt/i;

const SECRET_VALUE_PATTERNS = [
  /Bearer\s+[A-Za-z0-9\-_=.]+/gi,
  /eyJ[A-Za-z0-9\-_]+\.eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g,
  /argon2id\$[^\s,;]+/gi,
  /scrypt\$[^\s,;]+/gi,
];

function maskEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function maskPhone(phone) {
  if (typeof phone !== 'string' || !phone.trim()) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length <= 4) return '••••';
  const prefix = phone.trim().startsWith('+') ? '+' : '';
  return `${prefix}${'•'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

function redactSensitiveText(input) {
  if (input === null || input === undefined) return '';
  let text = String(input);
  for (const pattern of SECRET_VALUE_PATTERNS) {
    text = text.replace(pattern, '[REDACTED]');
  }
  return text.replace(
    /((?:password|secret|token|authorization|api[-_]?key)\s*[:=]\s*)[^\s,;]+/gi,
    '$1[REDACTED]'
  );
}

function sanitizeForLog(value, depth = 0) {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactSensitiveText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeForLog(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeForLog(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

module.exports = {
  maskEmail,
  maskPhone,
  redactSensitiveText,
  sanitizeForLog,
};
