const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const appConfig = require('../config/appConfig');
const { sequelize, Attachment, Message, Conversation, ConversationMember, User } = require('../models');
const chatService = require('../services/chatService');
const fileService = require('../services/fileService');
const notificationService = require('../services/notificationService');
const { AppError } = require('../middleware/errorMiddleware');

async function uploadFile(req, res, next) {
  const file = req.file;
  try {
    if (!file) throw new AppError(400, 'No file uploaded.');
    const convId = Number(req.body.conversation_id);
    if (!Number.isInteger(convId) || convId <= 0) {
      throw new AppError(400, 'Valid conversation_id is required.');
    }

    const { conversation } = await chatService.assertConversationMember(convId, req.user.id);
    const rule = fileService.getExtensionRule(file.originalname);
    if (!rule || !fileService.verifyFileSignature(file.path, rule.ext)) {
      fileService.safeUnlink(file.path);
      throw new AppError(400, 'File failed security signature verification.');
    }

    const relativePath = path.relative(appConfig.uploadsDir, file.path).replace(/\\/g, '/');
    const caption = String(req.body.caption || '').trim().slice(0, 1000);
    const safeOriginalName = path.basename(file.originalname).slice(0, 255);

    const { msg, attachment } = await sequelize.transaction(async (t) => {
      const m = await Message.create(
        {
          conversation_id: convId,
          sender_id: req.user.id,
          message_type: rule.msgType,
          message_content: caption || null,
        },
        { transaction: t }
      );
      const att = await Attachment.create(
        {
          message_id: m.id,
          uploaded_by: req.user.id,
          original_filename: safeOriginalName,
          stored_filename: file.filename,
          file_path: relativePath,
          mime_type: file.mimetype,
          file_size: file.size,
        },
        { transaction: t }
      );
      await Conversation.update({ updated_at: new Date() }, { where: { id: convId }, transaction: t });
      await ConversationMember.update(
        { last_read_message_id: m.id },
        { where: { conversation_id: convId, user_id: req.user.id }, transaction: t }
      );
      return { msg: m, attachment: att };
    });

    const fullMsg = chatService.serializeMessage(
      await Message.findByPk(msg.id, { include: chatService.MESSAGE_INCLUDE })
    );

    const io = req.app.get('io');
    if (io) io.to(`conv:${convId}`).emit('receive_message', fullMsg);

    const memberIds = await chatService.getMemberIds(convId);
    if (io) {
      for (const uid of memberIds) {
        io.to(`user:${uid}`).emit('conversation_updated', {
          conversation_id: convId,
          last_message: fullMsg,
        });
      }
    }
    await notificationService.notifyConversationMembers({
      memberIds,
      senderId: req.user.id,
      conversationType: conversation.conversation_type,
      referenceId: convId,
      typeOverride: 'file_shared',
      message: `${req.user.full_name} shared "${safeOriginalName}".`,
      io,
    });

    return res.status(201).json({ message: fullMsg, attachment });
  } catch (err) {
    if (file) fileService.safeUnlink(file.path);
    return next(err);
  }
}

async function listSharedFiles(req, res, next) {
  try {
    const memberships = await ConversationMember.findAll({
      where: { user_id: req.user.id },
      attributes: ['conversation_id'],
    });
    const convIds = memberships.map((m) => m.conversation_id);
    if (convIds.length === 0) return res.json({ files: [] });

    const q = String(req.query.q || '').trim();
    const attWhere = q ? { original_filename: { [Op.like]: `%${q}%` } } : {};

    const files = await Attachment.findAll({
      where: attWhere,
      include: [
        {
          model: Message,
          as: 'message',
          where: { conversation_id: { [Op.in]: convIds }, is_deleted: false },
          attributes: ['id', 'conversation_id', 'message_type', 'created_at'],
          include: [
            {
              model: Conversation,
              as: 'conversation',
              attributes: ['id', 'conversation_type', 'conversation_name'],
            },
          ],
        },
        { model: User, as: 'uploader', attributes: ['id', 'full_name', 'username'] },
      ],
      order: [['created_at', 'DESC']],
      limit: 100,
    });

    return res.json({ files });
  } catch (err) {
    return next(err);
  }
}

async function loadAuthorizedAttachment(req) {
  const att = await Attachment.findByPk(req.params.id, {
    include: [{ model: Message, as: 'message', attributes: ['id', 'conversation_id', 'is_deleted'] }],
  });
  if (!att || !att.message) throw new AppError(404, 'File not found.');
  if (att.message.is_deleted && req.user.role !== 'admin') {
    throw new AppError(404, 'File has been deleted.');
  }
  await chatService.assertConversationMember(att.message.conversation_id, req.user.id, {
    isAdmin: req.user.role === 'admin',
  });
  const fullPath = fileService.safeResolve(appConfig.uploadsDir, att.file_path);
  if (!fs.existsSync(fullPath)) throw new AppError(404, 'Stored file is missing on server.');
  return { att, fullPath };
}

async function downloadFile(req, res, next) {
  try {
    const { att, fullPath } = await loadAuthorizedAttachment(req);
    return res.download(fullPath, att.original_filename);
  } catch (err) {
    return next(err);
  }
}

async function previewFile(req, res, next) {
  try {
    const { att, fullPath } = await loadAuthorizedAttachment(req);
    if (!att.mime_type.startsWith('image/') && !att.mime_type.startsWith('video/') && att.mime_type !== 'application/pdf') {
      return res.download(fullPath, att.original_filename);
    }
    res.setHeader('Content-Type', att.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(fullPath);
  } catch (err) {
    return next(err);
  }
}

async function deleteFile(req, res, next) {
  try {
    const att = await Attachment.findByPk(req.params.id, {
      include: [{ model: Message, as: 'message' }],
    });
    if (!att) throw new AppError(404, 'File not found.');
    const canDelete =
      req.user.role === 'admin' || String(att.uploaded_by) === String(req.user.id);
    if (!canDelete) throw new AppError(403, 'Not authorized to delete this file.');

    let fullPath = null;
    try {
      fullPath = fileService.safeResolve(appConfig.uploadsDir, att.file_path);
    } catch {}

    const convId = att.message ? att.message.conversation_id : null;
    const msgId = att.message ? att.message.id : null;

    await sequelize.transaction(async (t) => {
      if (att.message) {
        att.message.is_deleted = true;
        await att.message.save({ transaction: t });
      }
      await att.destroy({ transaction: t });
    });
    fileService.safeUnlink(fullPath);

    const io = req.app.get('io');
    if (io && convId && msgId) {
      io.to(`conv:${convId}`).emit('message_deleted', { id: msgId, conversation_id: convId });
    }
    return res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) {
    return next(err);
  }
}

module.exports = { uploadFile, listSharedFiles, downloadFile, previewFile, deleteFile };
