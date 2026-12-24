const express = require('express');
const { body, param } = require('express-validator');
const groupController = require('../controllers/groupController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(requireAuth);

router.post(
  '/',
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Group name must be 2–120 characters.'),
    body('member_ids').optional().isArray(),
  ],
  validate,
  groupController.createGroup
);
router.get('/:id', [param('id').isInt({ min: 1 })], validate, groupController.getGroup);
router.patch(
  '/:id',
  [
    param('id').isInt({ min: 1 }),
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Group name must be 2–120 characters.'),
  ],
  validate,
  groupController.updateGroup
);
router.post(
  '/:id/members',
  [param('id').isInt({ min: 1 }), body('user_ids').isArray({ min: 1 })],
  validate,
  groupController.addMembers
);
router.delete(
  '/:id/members/:userId',
  [param('id').isInt({ min: 1 }), param('userId').isInt({ min: 1 })],
  validate,
  groupController.removeMember
);

module.exports = router;
