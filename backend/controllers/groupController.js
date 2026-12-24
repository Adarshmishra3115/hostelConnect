const { Op } = require('sequelize');
const appConfig = require('../config/appConfig');
const { sequelize, Conversation, ConversationMember, User } = require('../models');
const chatService = require('../services/chatService');
const presenceService = require('../services/presenceService');
const notificationService = require('../services/notificationService');
const { AppError } = require('../middleware/errorMiddleware');

async function createGroupRecord({ name, creatorId, memberIds = [], isOfficial = false, io = null }) {
  const uniqueIds = Array.from(
    new Set([Number(creatorId), ...memberIds.map((id) => Number(id)).filter(Boolean)])
  );
  const activeUsers = await User.findAll({
    where: { id: { [Op.in]: uniqueIds }, account_status: 'active' },
    attributes: ['id'],
  });
  const validIds = activeUsers.map((u) => Number(u.id));
  if (!validIds.includes(Number(creatorId))) {
    throw new AppError(400, 'Creator must be an active user.');
  }

  const conv = await sequelize.transaction(async (t) => {
    const group = await Conversation.create(
      {
        conversation_type: 'group',
        conversation_name: name.trim(),
        is_official: Boolean(isOfficial),
        created_by: creatorId,
      },
      { transaction: t }
    );
    await ConversationMember.bulkCreate(
      validIds.map((uid) => ({
        conversation_id: group.id,
        user_id: uid,
        role: uid === Number(creatorId) ? 'admin' : 'member',
      })),
      { transaction: t }
    );
    return group;
  });

  await notificationService.notifyConversationMembers({
    memberIds: validIds,
    senderId: creatorId,
    conversationType: 'group',
    referenceId: conv.id,
    typeOverride: 'group_invite',
    message: `You were added to group "${conv.conversation_name}".`,
    io,
  });

  if (io) {
    for (const uid of validIds) {
      io.to(`user:${uid}`).emit('conversation_updated', { conversation_id: conv.id });
    }
  }

  return conv;
}

async function createGroup(req, res, next) {
  try {
    if (req.user.role !== 'admin' && !appConfig.getSettings().allowStudentGroups) {
      throw new AppError(403, 'Group creation by students is currently disabled.');
    }
    const conv = await createGroupRecord({
      name: req.body.name,
      creatorId: req.user.id,
      memberIds: req.body.member_ids || [],
      isOfficial: false,
      io: req.app.get('io'),
    });
    return res.status(201).json({ group: conv });
  } catch (err) {
    return next(err);
  }
}

async function getGroup(req, res, next) {
  try {
    const convId = Number(req.params.id);
    const { conversation } = await chatService.assertConversationMember(convId, req.user.id, {
      isAdmin: req.user.role === 'admin',
    });
    if (conversation.conversation_type !== 'group') {
      throw new AppError(400, 'Conversation is not a group.');
    }
    const rows = await ConversationMember.findAll({
      where: { conversation_id: convId },
      include: [{ model: User, as: 'user', attributes: chatService.PUBLIC_USER_ATTRS }],
      order: [['joined_at', 'ASC']],
    });
    const members = rows.map((r) => ({
      user_id: r.user_id,
      role: r.role,
      joined_at: r.joined_at,
      user: r.user ? { ...r.user.toJSON(), is_online: presenceService.isOnline(r.user.id) } : null,
    }));
    return res.json({ group: { ...conversation.toJSON(), members } });
  } catch (err) {
    return next(err);
  }
}

async function updateGroup(req, res, next) {
  try {
    const convId = Number(req.params.id);
    const { conversation, membership } = await chatService.assertConversationMember(
      convId,
      req.user.id,
      { isAdmin: req.user.role === 'admin' }
    );
    if (conversation.conversation_type !== 'group') {
      throw new AppError(400, 'Conversation is not a group.');
    }
    if (req.user.role !== 'admin' && (!membership || membership.role !== 'admin')) {
      throw new AppError(403, 'Only group admins can rename this group.');
    }
    conversation.conversation_name = req.body.name.trim();
    await conversation.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${convId}`).emit('conversation_updated', {
        conversation_id: convId,
        conversation_name: conversation.conversation_name,
      });
    }
    return res.json({ group: conversation });
  } catch (err) {
    return next(err);
  }
}

async function addMembers(req, res, next) {
  try {
    const convId = Number(req.params.id);
    const { conversation, membership } = await chatService.assertConversationMember(
      convId,
      req.user.id,
      { isAdmin: req.user.role === 'admin' }
    );
    if (conversation.conversation_type !== 'group') {
      throw new AppError(400, 'Conversation is not a group.');
    }
    if (req.user.role !== 'admin' && (!membership || membership.role !== 'admin')) {
      throw new AppError(403, 'Only group admins can add members.');
    }

    const requestedIds = Array.from(new Set((req.body.user_ids || []).map(Number).filter(Boolean)));
    const validUsers = await User.findAll({
      where: { id: { [Op.in]: requestedIds }, account_status: 'active' },
      attributes: ['id'],
    });
    const existing = await ConversationMember.findAll({
      where: { conversation_id: convId, user_id: { [Op.in]: validUsers.map((u) => u.id) } },
      attributes: ['user_id'],
    });
    const existingSet = new Set(existing.map((e) => Number(e.user_id)));
    const toAdd = validUsers.map((u) => Number(u.id)).filter((id) => !existingSet.has(id));

    if (toAdd.length > 0) {
      await ConversationMember.bulkCreate(
        toAdd.map((uid) => ({ conversation_id: convId, user_id: uid, role: 'member' }))
      );
      const io = req.app.get('io');
      await notificationService.notifyConversationMembers({
        memberIds: toAdd,
        senderId: req.user.id,
        conversationType: 'group',
        referenceId: convId,
        typeOverride: 'group_invite',
        message: `You were added to group "${conversation.conversation_name}".`,
        io,
      });
      if (io) {
        for (const uid of toAdd) {
          io.to(`user:${uid}`).emit('conversation_updated', { conversation_id: convId });
        }
      }
    }
    return res.status(200).json({ added: toAdd });
  } catch (err) {
    return next(err);
  }
}

async function removeMember(req, res, next) {
  try {
    const convId = Number(req.params.id);
    const targetUserId = Number(req.params.userId);
    const { conversation, membership } = await chatService.assertConversationMember(
      convId,
      req.user.id,
      { isAdmin: req.user.role === 'admin' }
    );
    if (conversation.conversation_type !== 'group') {
      throw new AppError(400, 'Conversation is not a group.');
    }
    const isSelf = targetUserId === Number(req.user.id);
    const isGroupAdmin = membership && membership.role === 'admin';
    if (!isSelf && req.user.role !== 'admin' && !isGroupAdmin) {
      throw new AppError(403, 'Only group admins can remove other members.');
    }

    const removed = await ConversationMember.destroy({
      where: { conversation_id: convId, user_id: targetUserId },
    });
    if (!removed) throw new AppError(404, 'Member not found in this group.');

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${targetUserId}`).emit('conversation_updated', {
        conversation_id: convId,
        removed: true,
      });
      // Kick user's sockets out of the conversation room immediately
      io.in(`user:${targetUserId}`).socketsLeave(`conv:${convId}`);
    }
    return res.json({ removed_user_id: targetUserId });
  } catch (err) {
    return next(err);
  }
}

module.exports = { createGroupRecord, createGroup, getGroup, updateGroup, addMembers, removeMember };
