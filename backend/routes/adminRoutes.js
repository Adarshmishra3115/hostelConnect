const express = require('express');
const { body, param } = require('express-validator');
const adminController = require('../controllers/adminController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { validate } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', adminController.getStats);
router.get('/users', adminController.listUsers);
router.patch(
  '/users/:id/status',
  [
    param('id').isInt({ min: 1 }),
    body('account_status').isIn(['pending', 'active', 'deactivated']).withMessage('Invalid account status.'),
  ],
  validate,
  adminController.updateUserStatus
);
router.post(
  '/announcements',
  [
    body('title').trim().isLength({ min: 2, max: 180 }).withMessage('Title must be 2–180 characters.'),
    body('content').trim().isLength({ min: 2, max: 5000 }).withMessage('Content is required.'),
  ],
  validate,
  adminController.createAnnouncement
);
router.delete('/announcements/:id', [param('id').isInt({ min: 1 })], validate, adminController.deleteAnnouncement);
router.get('/groups', adminController.listGroups);
router.post(
  '/groups',
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Group name must be 2–120 characters.'),
    body('member_ids').optional().isArray(),
  ],
  validate,
  adminController.createOfficialGroup
);
router.get('/messages', adminController.listRecentMessages);
router.delete('/messages/:id', [param('id').isInt({ min: 1 })], validate, adminController.deleteMessage);
router.get('/files', adminController.listFiles);
router.get('/settings', adminController.getSettings);
router.patch('/settings', adminController.updateSettings);

module.exports = router;
