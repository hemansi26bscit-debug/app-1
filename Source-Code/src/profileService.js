'use strict';

const {
  validateProfileUpdateInput,
  validateMessageInput,
} = require('./validation');

function createProfileService(db) {
  const findProfileByIdStmt = db.prepare(`
    SELECT id, full_name, email, phone, headline, bio, location, skills,
           profile_visibility, share_contact_on_apply, created_at, updated_at
    FROM users
    WHERE id = ?
    LIMIT 1
  `);

  const findOtherUserByPhoneStmt = db.prepare(`
    SELECT id
    FROM users
    WHERE phone = ? AND id != ?
    LIMIT 1
  `);

  const updateProfileStmt = db.prepare(`
    UPDATE users
    SET full_name = ?,
        phone = ?,
        headline = ?,
        bio = ?,
        location = ?,
        skills = ?,
        profile_visibility = ?,
        share_contact_on_apply = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const listMessagesStmt = db.prepare(`
    SELECT m.id, m.user_id, u.full_name AS author_name, u.headline AS author_headline,
           m.content, m.created_at, m.updated_at
    FROM profile_messages m
    JOIN users u ON u.id = m.user_id
    ORDER BY m.id DESC
    LIMIT 100
  `);

  const findMessageByIdStmt = db.prepare(`
    SELECT m.id, m.user_id, u.full_name AS author_name, u.headline AS author_headline,
           m.content, m.created_at, m.updated_at
    FROM profile_messages m
    JOIN users u ON u.id = m.user_id
    WHERE m.id = ?
    LIMIT 1
  `);

  const insertMessageStmt = db.prepare(`
    INSERT INTO profile_messages (user_id, content)
    VALUES (?, ?)
  `);

  const updateMessageStmt = db.prepare(`
    UPDATE profile_messages
    SET content = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ? AND user_id = ?
  `);

  const deleteMessageStmt = db.prepare(`
    DELETE FROM profile_messages
    WHERE id = ? AND user_id = ?
  `);

  function mapProfile(row, includePrivate, viewerRole = 'user') {
    const visibility = row.profile_visibility || 'public';
    const hideDetails =
      !includePrivate &&
      viewerRole !== 'admin' &&
      (visibility === 'private' || (visibility === 'employers' && viewerRole !== 'poster'));

    if (hideDetails) {
      return {
        id: row.id,
        name: row.full_name,
        headline: row.headline,
        profileVisibility: visibility,
        isRestricted: true,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    }

    const profile = {
      id: row.id,
      name: row.full_name,
      headline: row.headline,
      bio: row.bio,
      location: row.location,
      skills: row.skills,
      profileVisibility: visibility,
      shareContactOnApply: Boolean(row.share_contact_on_apply ?? 1),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
    if (includePrivate) {
      profile.email = row.email;
      profile.phone = row.phone;
    }
    return profile;
  }

  function mapMessage(row, viewerUserId) {
    return {
      id: row.id,
      userId: row.user_id,
      authorName: row.author_name,
      authorHeadline: row.author_headline,
      content: row.content,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isOwner: Number(row.user_id) === Number(viewerUserId),
    };
  }

  function getProfile(targetUserId, viewerUserId, viewerRole = 'user') {
    const id = Number(targetUserId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid user ID.' };
    }
    const row = findProfileByIdStmt.get(id);
    if (!row) {
      return { ok: false, status: 404, error: 'User profile not found.' };
    }
    const isOwner = Number(viewerUserId) === id;
    return {
      ok: true,
      status: 200,
      isOwner,
      profile: mapProfile(row, isOwner, viewerRole),
    };
  }

  function updateProfile(authUserId, targetUserId, payload) {
    const authId = Number(authUserId);
    const targetId = Number(targetUserId);

    if (!Number.isInteger(targetId) || targetId <= 0) {
      return { ok: false, status: 400, error: 'Invalid user ID.' };
    }

    if (authId !== targetId) {
      return {
        ok: false,
        status: 403,
        error: 'You can only edit your own profile.',
      };
    }

    const current = findProfileByIdStmt.get(targetId);
    if (!current) {
      return { ok: false, status: 404, error: 'User profile not found.' };
    }

    const validation = validateProfileUpdateInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const next = {
      name: validation.data.name ?? current.full_name,
      phone: validation.data.phone ?? current.phone,
      headline: validation.data.headline ?? current.headline,
      bio: validation.data.bio ?? current.bio,
      location: validation.data.location ?? current.location,
      skills: validation.data.skills ?? current.skills,
      profileVisibility:
        validation.data.profileVisibility ?? current.profile_visibility ?? 'public',
      shareContactOnApply:
        validation.data.shareContactOnApply !== undefined
          ? validation.data.shareContactOnApply
            ? 1
            : 0
          : current.share_contact_on_apply ?? 1,
    };

    if (next.phone !== current.phone) {
      const duplicate = findOtherUserByPhoneStmt.get(next.phone, targetId);
      if (duplicate) {
        return {
          ok: false,
          status: 409,
          error: 'An account with this phone number already exists.',
          fields: { phone: 'An account with this phone number already exists.' },
        };
      }
    }

    try {
      updateProfileStmt.run(
        next.name,
        next.phone,
        next.headline,
        next.bio,
        next.location,
        next.skills,
        next.profileVisibility,
        next.shareContactOnApply,
        targetId
      );
    } catch (err) {
      const msg = String(err && err.message ? err.message : '');
      if (msg.includes('UNIQUE constraint failed') && msg.includes('phone')) {
        return {
          ok: false,
          status: 409,
          error: 'An account with this phone number already exists.',
          fields: { phone: 'An account with this phone number already exists.' },
        };
      }
      throw err;
    }

    const updated = findProfileByIdStmt.get(targetId);
    return {
      ok: true,
      status: 200,
      profile: mapProfile(updated, true),
    };
  }

  function listMessages(viewerUserId) {
    const rows = listMessagesStmt.all();
    return rows.map((row) => mapMessage(row, viewerUserId));
  }

  function createMessage(authUserId, payload) {
    const validation = validateMessageInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const result = insertMessageStmt.run(Number(authUserId), validation.data.content);
    const row = findMessageByIdStmt.get(result.lastInsertRowid);
    return {
      ok: true,
      status: 201,
      message: mapMessage(row, authUserId),
    };
  }

  function updateMessage(authUserId, messageId, payload) {
    const id = Number(messageId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid message ID.' };
    }

    const existing = findMessageByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Message not found.' };
    }

    if (Number(existing.user_id) !== Number(authUserId)) {
      return {
        ok: false,
        status: 403,
        error: 'You can only edit your own messages.',
      };
    }

    const validation = validateMessageInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    updateMessageStmt.run(validation.data.content, id, Number(authUserId));
    const updated = findMessageByIdStmt.get(id);
    return {
      ok: true,
      status: 200,
      message: mapMessage(updated, authUserId),
    };
  }

  function deleteMessage(authUserId, messageId) {
    const id = Number(messageId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: 'Invalid message ID.' };
    }

    const existing = findMessageByIdStmt.get(id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Message not found.' };
    }

    if (Number(existing.user_id) !== Number(authUserId)) {
      return {
        ok: false,
        status: 403,
        error: 'You can only delete your own messages.',
      };
    }

    deleteMessageStmt.run(id, Number(authUserId));
    return { ok: true, status: 200 };
  }

  return {
    getProfile,
    updateProfile,
    listMessages,
    createMessage,
    updateMessage,
    deleteMessage,
  };
}

module.exports = { createProfileService };
