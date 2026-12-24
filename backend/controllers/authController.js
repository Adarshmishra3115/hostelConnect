const bcrypt = require('bcrypt');
const appConfig = require('../config/appConfig');
const { User } = require('../models');
const { AppError } = require('../middleware/errorMiddleware');

function sanitizeUser(user) {
  return {
    id: user.id,
    full_name: user.full_name,
    username: user.username,
    hostel_block: user.hostel_block,
    room_number: user.room_number,
    profile_picture: user.profile_picture,
    role: user.role,
    account_status: user.account_status,
    last_seen_at: user.last_seen_at,
    created_at: user.created_at,
  };
}

async function register(req, res, next) {
  try {
    const fullName = req.body.full_name.trim();
    const username = req.body.username.trim().toLowerCase();
    const hostelBlock = req.body.hostel_block.trim();
    const roomNumber = req.body.room_number.trim();

    const existing = await User.findOne({ where: { username } });
    if (existing) {
      throw new AppError(409, 'Username is already taken.');
    }

    const requiresApproval = appConfig.getSettings().registrationRequiresApproval;
    const passwordHash = await bcrypt.hash(req.body.password, appConfig.bcryptRounds);

    const user = await User.create({
      full_name: fullName,
      username,
      password_hash: passwordHash,
      hostel_block: hostelBlock,
      room_number: roomNumber,
      role: 'student',
      account_status: requiresApproval ? 'pending' : 'active',
    });

    if (requiresApproval) {
      return res.status(201).json({
        message: 'Registration submitted. Waiting for admin approval.',
        requiresApproval: true,
        user: sanitizeUser(user),
      });
    }

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.status(201).json({
          message: 'Registration successful.',
          requiresApproval: false,
          user: sanitizeUser(user),
        });
      });
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const username = req.body.username.trim().toLowerCase();
    const user = await User.scope('withPassword').findOne({ where: { username } });
    if (!user) {
      throw new AppError(401, 'Invalid username or password.');
    }

    const match = await bcrypt.compare(req.body.password, user.password_hash);
    if (!match) {
      throw new AppError(401, 'Invalid username or password.');
    }

    if (user.account_status === 'pending') {
      throw new AppError(403, 'Your account is pending admin approval.');
    }
    if (user.account_status === 'deactivated') {
      throw new AppError(403, 'Your account has been deactivated. Contact the hostel admin.');
    }

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.json({ user: sanitizeUser(user) });
      });
    });
  } catch (err) {
    return next(err);
  }
}

function logout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('hc.sid', { path: '/' });
    return res.json({ message: 'Logged out.' });
  });
}

function me(req, res) {
  return res.json({ user: sanitizeUser(req.user) });
}

module.exports = { register, login, logout, me, sanitizeUser };
