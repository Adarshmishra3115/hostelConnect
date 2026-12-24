const { Op, fn, col } = require('sequelize');
const {
  sequelize,
  User,
  Conversation,
  ConversationMember,
  Message,
  Attachment,
} = require('../models');
const { AppError } = require('../middleware/errorMiddleware');
const presenceService = require('./presenceService');

const PUBLIC_USER_ATTRS = [
  'id',
  'full_name',
  'username',
  'hostel_block',
  'room_number',
  'profile_picture',
  'role',
  'account_status',
  'last_seen_at',
];

const MESSAGE_INCLUDE = [
  { model: User, as: 'sender', attributes: PUBLIC_USER_ATTRS },
  {
    model: Attachment,
    as: 'attachments',
    attributes: ['id', 'original_filename', 'mime_type', 'file_size', 'created_at'],
  },
  {
    model: Message,
    as: 'replyTo',
    attributes: ['id', 'sender_id', 'message_type', 'message_content', 'is_deleted'],
    include: [{ model: User, as: 'sender', attributes: ['id', 'full_name', 'username'] }],
  },
];

function makeDirectKey(a, b) {
  const x = Number(a);
  const y = Number(b);
  return `${Math.min(x, y)}:${Math.max(x, y)}`;
}

async function assertConversationMember(conversationId, userId, { isAdmin = false } = {}) {
  const conversation = await Conversation.findByPk(conversationId);
  if (!conversation) {
    throw new AppError(404, 'Conversation not found.');
  }
  const membership = await ConversationMember.findOne({
    where: { conversation_id: conversationId, user_id: userId },
  });
  if (!membership && !isAdmin) {
    throw new AppError(403, 'You do not have access to this conversation.');
  }
  return { conversation, membership };
}

async function getMemberIds(conversationId) {
  const rows = await ConversationMember.findAll({
    where: { conversation_id: conversationId },
    attributes: ['user_id'],
  });
  return rows.map((r) => r.user_id);
}

async function getOrCreatePrivateConversation(userId, targetUserId) {
  if (String(userId) === String(targetUserId)) {
    throw new AppError(400, 'You cannot start a private conversation with yourself.');
  }
  const target = await User.findByPk(targetUserId, { attributes: PUBLIC_USER_ATTRS });
  if (!target || target.account_status !== 'active') {
    throw new AppError(404, 'Target student not found or inactive.');
  }

  const directKey = makeDirectKey(userId, targetUserId);
  let conv = await Conversation.findOne({ where: { direct_key: directKey } });

  if (!conv) {
    const t = await sequelize.transaction();
    try {
      conv = await Conversation.create(
        {
          conversation_type: 'private',
          direct_key: directKey,
          created_by: userId,
        },
        { transaction: t }
      );
      await ConversationMember.bulkCreate(
        [
          { conversation_id: conv.id, user_id: userId, role: 'member' },
          { conversation_id: conv.id, user_id: targetUserId, role: 'member' },
        ],
        { transaction: t }
      );
      await t.commit();
    } catch (err) {
      await t.rollback();
      if (err.name === 'SequelizeUniqueConstraintError') {
        conv = await Conversation.findOne({ where: { direct_key: directKey } });
      } else {
        throw err;
      }
    }
  }

  return conv;
}

function serializeMessage(msg) {
  const json = typeof msg.toJSON === 'function' ? msg.toJSON() : { ...msg };
  if (json.is_deleted) {
    json.message_content = 'This message was deleted.';
    json.attachments = [];
  }
  if (json.replyTo && json.replyTo.is_deleted) {
    json.replyTo = { ...json.replyTo, message_content: 'This message was deleted.' };
  }
  return json;
}

async function listUserConversations(userId) {
  const memberships = await ConversationMember.findAll({
    where: { user_id: userId },
    include: [
      {
        model: Conversation,
        as: 'conversation',
        include: [
          {
            model: ConversationMember,
            as: 'members',
            include: [{ model: User, as: 'user', attributes: PUBLIC_USER_ATTRS }],
          },
        ],
      },
    ],
  });

  if (memberships.length === 0) return [];

  const convIds = memberships.map((m) => m.conversation_id);

  // Batch latest message id per conversation in one query
  const latestRows = await Message.findAll({
    attributes: ['conversation_id', [fn('MAX', col('id')), 'max_id']],
    where: { conversation_id: { [Op.in]: convIds } },
    group: ['conversation_id'],
    raw: true,
  });
  const latestIds = latestRows.map((r) => r.max_id).filter(Boolean);
  const latestMap = new Map();
  if (latestIds.length > 0) {
    const latestMsgs = await Message.findAll({
      where: { id: { [Op.in]: latestIds } },
      include: MESSAGE_INCLUDE,
    });
    for (const msg of latestMsgs) {
      latestMap.set(String(msg.conversation_id), serializeMessage(msg));
    }
  }

  const results = await Promise.all(
    memberships.map(async (m) => {
      const conv = m.conversation;
      const lastReadId = Number(m.last_read_message_id || 0);
      const unreadCount = await Message.count({
        where: {
          conversation_id: conv.id,
          id: { [Op.gt]: lastReadId },
          sender_id: { [Op.ne]: userId },
          is_deleted: false,
        },
      });

      const members = (conv.members || []).map((cm) => {
        const u = cm.user ? cm.user.toJSON() : null;
        return {
          user_id: cm.user_id,
          role: cm.role,
          joined_at: cm.joined_at,
          user: u ? { ...u, is_online: presenceService.isOnline(u.id) } : null,
        };
      });

      const peer =
        conv.conversation_type === 'private'
          ? members.find((cm) => String(cm.user_id) !== String(userId))?.user || null
          : null;

      return {
        id: conv.id,
        conversation_type: conv.conversation_type,
        conversation_name:
          conv.conversation_type === 'private' ? peer?.full_name || 'Student' : conv.conversation_name,
        is_official: conv.is_official,
        created_by: conv.created_by,
        created_at: conv.created_at,
        updated_at: conv.updated_at,
        my_role: m.role,
        last_read_message_id: m.last_read_message_id,
        unread_count: unreadCount,
        peer,
        members,
        member_count: members.length,
        last_message: latestMap.get(String(conv.id)) || null,
      };
    })
  );

  results.sort((a, b) => {
    const ta = new Date(a.last_message?.created_at || a.updated_at).getTime();
    const tb = new Date(b.last_message?.created_at || b.updated_at).getTime();
    return tb - ta;
  });

  return results;
}

async function getMessages(conversationId, userId, { before = null, limit = 30, isAdmin = false } = {}) {
  await assertConversationMember(conversationId, userId, { isAdmin });
  const pageSize = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const where = { conversation_id: conversationId };
  if (before) {
    where.id = { [Op.lt]: Number(before) };
  }

  const rows = await Message.findAll({
    where,
    include: MESSAGE_INCLUDE,
    order: [['id', 'DESC']],
    limit: pageSize + 1,
  });

  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  page.reverse();

  return {
    messages: page.map(serializeMessage),
    has_more: hasMore,
    next_cursor: hasMore && page.length > 0 ? page[0].id : null,
  };
}

async function createMessage({
  conversationId,
  senderId,
  messageType = 'text',
  messageContent = '',
  replyToMessageId = null,
}) {
  const { conversation } = await assertConversationMember(conversationId, senderId);
  const trimmed = String(messageContent || '').trim();
  if (messageType === 'text' && !trimmed) {
    throw new AppError(400, 'Message content cannot be empty.');
  }
  if (trimmed.length > 5000) {
    throw new AppError(400, 'Message content cannot exceed 5000 characters.');
  }

  if (replyToMessageId) {
    const target = await Message.findOne({
      where: { id: replyToMessageId, conversation_id: conversationId },
      attributes: ['id'],
    });
    if (!target) {
      throw new AppError(400, 'Replied message does not exist in this conversation.');
    }
  }

  const created = await sequelize.transaction(async (t) => {
    const msg = await Message.create(
      {
        conversation_id: conversationId,
        sender_id: senderId,
        message_type: messageType,
        message_content: trimmed || null,
        reply_to_message_id: replyToMessageId || null,
      },
      { transaction: t }
    );
    await Conversation.update({ updated_at: new Date() }, { where: { id: conversationId }, transaction: t });
    await ConversationMember.update(
      { last_read_message_id: msg.id },
      { where: { conversation_id: conversationId, user_id: senderId }, transaction: t }
    );
    return msg;
  });

  const full = await Message.findByPk(created.id, { include: MESSAGE_INCLUDE });
  return { message: serializeMessage(full), conversation };
}

async function softDeleteMessage(conversationId, messageId, user) {
  const { membership } = await assertConversationMember(conversationId, user.id, {
    isAdmin: user.role === 'admin',
  });
  const msg = await Message.findOne({ where: { id: messageId, conversation_id: conversationId } });
  if (!msg) {
    throw new AppError(404, 'Message not found.');
  }
  const canDelete =
    user.role === 'admin' ||
    String(msg.sender_id) === String(user.id) ||
    (membership && membership.role === 'admin');
  if (!canDelete) {
    throw new AppError(403, 'You are not allowed to delete this message.');
  }
  msg.is_deleted = true;
  await msg.save();
  return { id: msg.id, conversation_id: msg.conversation_id };
}

async function markConversationRead(conversationId, userId, lastMessageId = null) {
  const { membership } = await assertConversationMember(conversationId, userId);
  let targetId = lastMessageId ? Number(lastMessageId) : null;
  if (!targetId) {
    targetId = await Message.max('id', { where: { conversation_id: conversationId } });
  } else {
    const exists = await Message.findOne({
      where: { id: targetId, conversation_id: conversationId },
      attributes: ['id'],
    });
    if (!exists) throw new AppError(400, 'Invalid message ID for this conversation.');
  }
  if (targetId && targetId > Number(membership.last_read_message_id || 0)) {
    membership.last_read_message_id = targetId;
    await membership.save();
  }
  return { conversation_id: Number(conversationId), user_id: userId, last_read_message_id: membership.last_read_message_id };
}

module.exports = {
  PUBLIC_USER_ATTRS,
  MESSAGE_INCLUDE,
  makeDirectKey,
  assertConversationMember,
  getMemberIds,
  getOrCreatePrivateConversation,
  listUserConversations,
  getMessages,
  createMessage,
  softDeleteMessage,
  markConversationRead,
  serializeMessage,
};
