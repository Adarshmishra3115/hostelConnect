const crypto = require('crypto');
const path = require('path');
const multer = require('multer');
const appConfig = require('../config/appConfig');
const { getExtensionRule } = require('../services/fileService');
const { AppError } = require('./errorMiddleware');

appConfig.ensureStorageDirs();

const fileStorage = multer.diskStorage({
  destination(req, file, cb) {
    const rule = getExtensionRule(file.originalname);
    const sub = rule ? rule.category : 'other';
    cb(null, path.join(appConfig.uploadsDir, sub));
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadFile = multer({
  storage: fileStorage,
  limits: {
    fileSize: appConfig.maxFileSizeBytes,
    files: 1,
  },
  fileFilter(req, file, cb) {
    const rule = getExtensionRule(file.originalname);
    if (!rule) {
      return cb(new AppError(400, 'File type is not permitted.'));
    }
    if (!rule.mimes.includes(file.mimetype)) {
      return cb(new AppError(400, 'File MIME type does not match its extension.'));
    }
    return cb(null, true);
  },
});

const avatarStorage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, appConfig.avatarsDir);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: appConfig.maxAvatarSizeBytes, files: 1 },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!['.jpg', '.jpeg', '.png'].includes(ext) || !['image/jpeg', 'image/png'].includes(file.mimetype)) {
      return cb(new AppError(400, 'Avatar must be a JPG or PNG image.'));
    }
    return cb(null, true);
  },
});

module.exports = { uploadFile, uploadAvatar };
