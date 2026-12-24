const { Op } = require('sequelize');
const appConfig = require('../config/appConfig');
const { sessionStore } = require('../config/session');
const {
  User,
  Conversation,
  Message,
  Attachment,
  Announcement,
} = require('../models');
const presenceService = require('../services/presenceService');
const fileService = require('../services/fileService');
const notificationService = require('../services/notificationService');
const { createGroupRecord } = require('./groupController');
const { sanitizeUser } = require('./authController');
const { AppError } = require('../middleware/errorMiddleware');

async function getStats(req, res, next) {
  try {
    const [
      totalStudents,
      pendingStudents,
      totalConversations,
      totalGroups,
      totalMessages,
      totalFiles,
      storageUsageBytes,
    ] = await Promise.all([
      User.count({ where: { role: 'student' } }),
      User.count({ where: { role: 'student', account_status: 'pending' } }),
      Conversation.count(),
      Conversation.count({ where: { conversation_type: 'group' } }),
      Message.count({ where: { is_deleted: false } }),
      Attachment.count(),
      fileService.getStorageUsageBytes(),
    ]);

    const onlineCount = presenceService.getOnlineCount();
    const addresses = appConfig.getLocalIpv4Addresses();
    const lanUrls = addresses.map((a) => ({
      interface: a.interface,
      url: `http://${a.address}:${appConfig.port}`,
    }));

    return res.json({
      stats: {
        total_students: totalStudents,
        pending_students: pendingStudents,
        online_users: onlineCount,
        offline_users: Math.max(totalStudents - onlineCount, 0),
        total_conversations: totalConversations,
        total_groups: totalGroups,
        total_messages: totalMessages,
        total_files: totalFiles,
        storage_usage_bytes: storageUsageBytes,
      },
      server: {
        host: appConfig.host,
        port: appConfig.port,
        lan_urls: lanUrls,
      },
      settings: appConfig.getSettings(),
    });
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    const status = req.query.status;
    const where = {};
    if (status && ['pending', 'active', 'deactivated'].includes(status)) {
      where.account_status = status;
    }
    if (q) {
      where[Op.or] = [
        { full_name: { [Op.like]: `%${q}%` } },
        { username: { [Op.like]: `%${q}%` } },
        { hostel_block: { [Op.like]: `%${q}%` } },
        { room_number: { [Op.like]: `%${q}%` } },
      ];
    }

    const users = await User.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: 300,
    });
    return res.json({
      users: users.map((u) => ({ ...sanitizeUser(u), is_online: presenceService.isOnline(u.id) })),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const targetId = Number(req.params.id);
    const { account_status } = req.body;
    if (targetId === Number(req.user.id) && account_status !== 'active') {
      throw new AppError(400, 'You cannot deactivate your own admin account.');
    }
    const user = await User.findByPk(targetId);
    if (!user) throw new AppError(404, 'User not found.');

    user.account_status = account_status;
    await user.save();

    if (account_status === 'deactivated') {
      await sessionStore.destroyByUserId(user.id);
      presenceService.disconnectUser(req.app.get('io'), user.id);
    }

    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
}

async function createAnnouncement(req, res, next) {
  try {
    const title = req.body.title.trim();
    const content = req.body.content.trim();
    const ann = await Announcement.create({
      admin_id: req.user.id,
      title,
      content,
    });

    const activeUsers = await User.findAll({
      where: { account_status: 'active' },
      attributes: ['id'],
    });
    const io = req.app.get('io');
    const payload = {
      ...ann.toJSON(),
      admin: { id: req.user.id, full_name: req.user.full_name, username: req.user.username },
    };
    if (io) io.emit('announcement_new', payload);

    await notificationService.createNotifications(
      activeUsers.map((u) => ({
        user_id: u.id,
        notification_type: 'announcement',
        reference_id: ann.id,
        message: `Announcement: ${title}`,
        is_read: false,
      })),
      io
    );

    return res.status(201).json({ announcement: payload });
  } catch (err) {
    return next(err);
  }
}

async function deleteAnnouncement(req, res, next) {
  try {
    const deleted = await Announcement.destroy({ where: { id: req.params.id } });
    if (!deleted) throw new AppError(404, 'Announcement not found.');
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
}

async function createOfficialGroup(req, res, next) {
  try {
    const group = await createGroupRecord({
      name: req.body.name,
      creatorId: req.user.id,
      memberIds: req.body.member_ids || [],
      isOfficial: true,
      io: req.app.get('io'),
    });
    return res.status(201).json({ group });
  } catch (err) {
    return next(err);
  }
}

async function listGroups(req, res, next) {
  try {
    const groups = await Conversation.findAll({
      where: { conversation_type: 'group' },
      order: [['updated_at', 'DESC']],
      limit: 100,
    });
    return res.json({ groups });
  } catch (err) {
    return next(err);
  }
}

async function listRecentMessages(req, res, next) {
  try {
    const messages = await Message.findAll({
      where: { is_deleted: false },
      include: [
        { model: User, as: 'sender', attributes: ['id', 'full_name', 'username'] },
        { model: Conversation, as: 'conversation', attributes: ['id', 'conversation_type', 'conversation_name'] },
      ],
      order: [['created_at', 'DESC']],
      limit: 100,
    });
    return res.json({ messages });
  } catch (err) {
    return next(err);
  }
}

async function deleteMessage(req, res, next) {
  try {
    const msg = await Message.findByPk(req.params.id);
    if (!msg) throw new AppError(404, 'Message not found.');
    msg.is_deleted = true;
    await msg.save();
    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${msg.conversation_id}`).emit('message_deleted', {
        id: msg.id,
        conversation_id: msg.conversation_id,
      });
    }
    return res.json({ deleted: true, id: msg.id });
  } catch (err) {
    return next(err);
  }
}

async function listFiles(req, res, next) {
  try {
    const files = await Attachment.findAll({
      include: [
        { model: User, as: 'uploader', attributes: ['id', 'full_name', 'username'] },
        {
          model: Message,
          as: 'message',
          attributes: ['id', 'conversation_id', 'is_deleted'],
          include: [{ model: Conversation, as: 'conversation', attributes: ['id', 'conversation_name', 'conversation_type'] }],
        },
      ],
      order: [['created_at', 'DESC']],
      limit: 200,
    });
    return res.json({ files });
  } catch (err) {
    return next(err);
  }
}

function getSettings(req, res) {
  return res.json({ settings: appConfig.getSettings() });
}

function updateSettings(req, res) {
  const patch = {};
  if (typeof req.body.registrationRequiresApproval === 'boolean') {
    patch.registrationRequiresApproval = req.body.registrationRequiresApproval;
  }
  if (typeof req.body.allowStudentGroups === 'boolean') {
    patch.allowStudentGroups = req.body.allowStudentGroups;
  }
  return res.json({ settings: appConfig.updateSettings(patch) });
}

module.exports = {
  getStats,
  listUsers,
  updateUserStatus,
  createAnnouncement,
  deleteAnnouncement,
  createOfficialGroup,
  listGroups,
  listRecentMessages,
  deleteMessage,
  listFiles,
  getSettings,
  updateSettings,
};
