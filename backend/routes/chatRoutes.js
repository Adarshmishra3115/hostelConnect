const express = require('express');
const { body, param } = require('express-validator');
const chatController = require('../controllers/chatController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', chatController.listConversations);
router.post(
  '/private',
  [body('user_id').isInt({ min: 1 }).withMessage('Valid user_id is required.')],
  validate,
  chatController.openPrivateChat
);
router.get(
  '/:id/messages',
  [param('id').isInt({ min: 1 })],
  validate,
  chatController.getMessages
);
router.post(
  '/:id/messages',
  [
    param('id').isInt({ min: 1 }),
    body('message_content').trim().isLength({ min: 1, max: 5000 }).withMessage('Message must be 1–5000 characters.'),
    body('reply_to_message_id').optional({ nullable: true }).isInt({ min: 1 }),
  ],
  validate,
  chatController.sendMessage
);
router.delete(
  '/:id/messages/:msgId',
  [param('id').isInt({ min: 1 }), param('msgId').isInt({ min: 1 })],
  validate,
  chatController.deleteMessage
);
router.post(
  '/:id/read',
  [param('id').isInt({ min: 1 }), body('message_id').optional({ nullable: true }).isInt({ min: 1 })],
  validate,
  chatController.markRead
);

module.exports = router;
