'use strict';

const ROLES = Object.freeze(['user', 'poster', 'admin']);

const ROLE_PERMISSIONS = Object.freeze({
  user: Object.freeze([
    'profile:read_public',
    'profile:update_own',
    'message:create',
    'message:manage_own',
    'job:read',
    'job:create',
    'job:manage_own',
    'application:create',
    'application:read_own',
    'application:withdraw_own',
    'poster:jobs:read',
    'poster:applications:read',
    'poster:applications:update',
    'conversation:participate',
    'notification:manage_own',
    'report:create',
  ]),
  poster: Object.freeze([
    'profile:read_public',
    'profile:update_own',
    'message:create',
    'message:manage_own',
    'job:read',
    'job:create',
    'job:manage_own',
    'poster:jobs:read',
    'poster:applications:read',
    'poster:applications:update',
    'conversation:participate',
    'notification:manage_own',
    'report:create',
  ]),
  admin: Object.freeze([
    'profile:read_public',
    'profile:update_own',
    'message:create',
    'message:manage_own',
    'job:read',
    'job:create',
    'job:manage_own',
    'application:create',
    'application:read_own',
    'application:withdraw_own',
    'poster:jobs:read',
    'poster:applications:read',
    'poster:applications:update',
    'conversation:participate',
    'notification:manage_own',
    'report:create',
    'admin:overview',
    'admin:users:read',
    'admin:users:write',
    'admin:jobs:read',
    'admin:jobs:moderate',
    'admin:jobs:delete',
    'admin:reports:read',
    'admin:reports:write',
    'admin:rbac:read',
  ]),
});

const ROLE_SETS = Object.freeze({
  user: new Set(ROLE_PERMISSIONS.user),
  poster: new Set(ROLE_PERMISSIONS.poster),
  admin: new Set(ROLE_PERMISSIONS.admin),
});

function normalizeRole(role) {
  if (typeof role !== 'string') return 'user';
  const lowered = role.trim().toLowerCase();
  return ROLES.includes(lowered) ? lowered : 'user';
}

function getEffectivePermissions(role) {
  const normalized = normalizeRole(role);
  return [...ROLE_PERMISSIONS[normalized]];
}

function hasPermission(user, permission) {
  if (!user || user.isSuspended) return false;
  const role = normalizeRole(user.role);
  return ROLE_SETS[role].has(permission);
}

function isAdmin(user) {
  return Boolean(user && !user.isSuspended && normalizeRole(user.role) === 'admin');
}

function canManageUserProfile(actor, targetUserId) {
  if (!actor || actor.isSuspended) return false;
  return Number(actor.id) === Number(targetUserId);
}

function canManageJob(actor, jobOwnerId, { allowAdmin = false } = {}) {
  if (!actor || actor.isSuspended) return false;
  if (allowAdmin && isAdmin(actor)) return true;
  return jobOwnerId !== null && jobOwnerId !== undefined && Number(jobOwnerId) === Number(actor.id);
}

function canReviewJobApplicants(actor, jobOwnerId) {
  if (!actor || actor.isSuspended) return false;
  if (!hasPermission(actor, 'poster:applications:read')) return false;
  return jobOwnerId !== null && jobOwnerId !== undefined && Number(jobOwnerId) === Number(actor.id);
}

function canAccessConversation(actor, posterUserId, applicantUserId) {
  if (!actor || actor.isSuspended) return false;
  if (!hasPermission(actor, 'conversation:participate')) return false;
  const uid = Number(actor.id);
  return uid === Number(posterUserId) || uid === Number(applicantUserId);
}

function getRbacMatrix() {
  return {
    roles: [...ROLES],
    permissions: Object.fromEntries(ROLES.map((r) => [r, [...ROLE_PERMISSIONS[r]]])),
  };
}

function createAuditLogger(db) {
  const insertAuditStmt = db.prepare(`
    INSERT INTO security_audit_logs (
      actor_user_id, actor_role, action, resource_type, resource_id, outcome, details
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const listAuditStmt = db.prepare(`
    SELECT l.id, l.actor_user_id, l.actor_role, l.action, l.resource_type, l.resource_id,
           l.outcome, l.details, l.created_at, u.full_name AS actor_name
    FROM security_audit_logs l
    LEFT JOIN users u ON u.id = l.actor_user_id
    ORDER BY l.id DESC
    LIMIT ?
  `);

  function record({
    actorUserId = null,
    actorRole = 'anonymous',
    action,
    resourceType = '',
    resourceId = '',
    outcome = 'ALLOWED',
    details = '',
  }) {
    try {
      insertAuditStmt.run(
        actorUserId === null || actorUserId === undefined ? null : Number(actorUserId),
        String(actorRole || 'anonymous'),
        String(action || 'unknown'),
        String(resourceType || ''),
        String(resourceId ?? ''),
        String(outcome || 'ALLOWED'),
        String(details || '').slice(0, 500)
      );
    } catch {
      // Never break request handling if audit logging encounters a transient error.
    }
  }

  function listRecent(limit = 50) {
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    return listAuditStmt.all(safeLimit).map((row) => ({
      id: row.id,
      actorUserId: row.actor_user_id ?? null,
      actorName: row.actor_name || 'System',
      actorRole: row.actor_role,
      action: row.action,
      resourceType: row.resource_type,
      resourceId: row.resource_id,
      outcome: row.outcome,
      details: row.details,
      createdAt: row.created_at,
    }));
  }

  return { record, listRecent };
}

module.exports = {
  ROLES,
  ROLE_PERMISSIONS,
  normalizeRole,
  getEffectivePermissions,
  hasPermission,
  isAdmin,
  canManageUserProfile,
  canManageJob,
  canReviewJobApplicants,
  canAccessConversation,
  getRbacMatrix,
  createAuditLogger,
};
