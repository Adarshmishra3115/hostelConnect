const express = require('express');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

router.post(
  '/register',
  authLimiter,
  [
    body('full_name').trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be 2–120 characters.'),
    body('username')
      .trim()
      .isLength({ min: 3, max: 60 })
      .matches(/^[a-zA-Z0-9_.-]+$/)
      .withMessage('Username must be 3–60 characters (letters, numbers, _, ., -).'),
    body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters.'),
    body('confirm_password')
      .custom((val, { req }) => val === req.body.password)
      .withMessage('Passwords do not match.'),
    body('hostel_block').trim().isLength({ min: 1, max: 40 }).withMessage('Hostel block is required.'),
    body('room_number').trim().isLength({ min: 1, max: 20 }).withMessage('Room number is required.'),
  ],
  validate,
  authController.register
);

router.post(
  '/login',
  authLimiter,
  [
    body('username').trim().notEmpty().withMessage('Username is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  authController.login
);

router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);

module.exports = router;
