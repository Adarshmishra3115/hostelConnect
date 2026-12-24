const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const appConfig = require('../config/appConfig');
const { User } = require('../models');
const presenceService = require('../services/presenceService');
const { verifyFileSignature, safeResolve, safeUnlink } = require('../services/fileService');
const { sanitizeUser } = require('./authController');
const { AppError } = require('../middleware/errorMiddleware');

async function listUsers(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    const where = { account_status: 'active' };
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
      order: [['full_name', 'ASC']],
      limit: 200,
    });

    const data = users.map((u) => ({
      ...sanitizeUser(u),
      is_online: presenceService.isOnline(u.id),
    }));
    return res.json({ users: data });
  } catch (err) {
    return next(err);
  }
}

async function getUserById(req, res, next) {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user || user.account_status !== 'active') {
      throw new AppError(404, 'Student not found.');
    }
    return res.json({
      user: { ...sanitizeUser(user), is_online: presenceService.isOnline(user.id) },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    const updates = {};
    if (req.body.full_name !== undefined) updates.full_name = req.body.full_name.trim();
    if (req.body.hostel_block !== undefined) updates.hostel_block = req.body.hostel_block.trim();
    if (req.body.room_number !== undefined) updates.room_number = req.body.room_number.trim();
    await req.user.update(updates);
    return res.json({ user: sanitizeUser(req.user) });
  } catch (err) {
    return next(err);
  }
}

async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) throw new AppError(400, 'Please upload an image file.');
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!verifyFileSignature(req.file.path, ext)) {
      safeUnlink(req.file.path);
      throw new AppError(400, 'Invalid image file signature.');
    }

    const oldFile = req.user.profile_picture;
    req.user.profile_picture = req.file.filename;
    await req.user.save();

    if (oldFile) {
      try {
        safeUnlink(safeResolve(appConfig.avatarsDir, oldFile));
      } catch {}
    }

    return res.json({ user: sanitizeUser(req.user) });
  } catch (err) {
    if (req.file) safeUnlink(req.file.path);
    return next(err);
  }
}

function getAvatar(req, res, next) {
  try {
    const filename = path.basename(req.params.filename || '');
    const fullPath = safeResolve(appConfig.avatarsDir, filename);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Avatar not found.' });
    }
    return res.sendFile(fullPath);
  } catch {
    return next(new AppError(400, 'Invalid avatar path.'));
  }
}

module.exports = { listUsers, getUserById, updateMe, uploadAvatar, getAvatar };
