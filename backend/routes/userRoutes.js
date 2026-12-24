const express = require('express');
const { body, param } = require('express-validator');
const userController = require('../controllers/userController');
const { requireAuth } = require('../middleware/authMiddleware');
const { uploadAvatar } = require('../middleware/uploadMiddleware');
const { validate } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', userController.listUsers);
router.get('/avatar/:filename', userController.getAvatar);
router.get('/:id', [param('id').isInt({ min: 1 })], validate, userController.getUserById);
router.patch(
  '/me',
  [
    body('full_name').optional().trim().isLength({ min: 2, max: 120 }),
    body('hostel_block').optional().trim().isLength({ min: 1, max: 40 }),
    body('room_number').optional().trim().isLength({ min: 1, max: 20 }),
  ],
  validate,
  userController.updateMe
);
router.post('/me/avatar', uploadAvatar.single('avatar'), userController.uploadAvatar);

module.exports = router;
