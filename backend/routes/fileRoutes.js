const express = require('express');
const { param } = require('express-validator');
const fileController = require('../controllers/fileController');
const { requireAuth } = require('../middleware/authMiddleware');
const { uploadFile } = require('../middleware/uploadMiddleware');
const { validate } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', fileController.listSharedFiles);
router.post('/upload', uploadFile.single('file'), fileController.uploadFile);
router.get('/:id/download', [param('id').isInt({ min: 1 })], validate, fileController.downloadFile);
router.get('/:id/preview', [param('id').isInt({ min: 1 })], validate, fileController.previewFile);
router.delete('/:id', [param('id').isInt({ min: 1 })], validate, fileController.deleteFile);

module.exports = router;
