const { Notification, Announcement, User } = require('../models');
const { AppError } = require('../middleware/errorMiddleware');

async function listNotifications(req, res, next) {
  try {
    const notifications = await Notification.findAll({
      where: { user_id: req.user.id },
      order: [['created_at', 'DESC']],
      limit: 50,
    });
    const unreadCount = await Notification.count({
      where: { user_id: req.user.id, is_read: false },
    });
    return res.json({ notifications, unread_count: unreadCount });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const notif = await Notification.findOne({
      where: { id: req.params.id, user_id: req.user.id },
    });
    if (!notif) throw new AppError(404, 'Notification not found.');
    notif.is_read = true;
    await notif.save();
    return res.json({ notification: notif });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await Notification.update(
      { is_read: true },
      { where: { user_id: req.user.id, is_read: false } }
    );
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

async function listAnnouncements(req, res, next) {
  try {
    const announcements = await Announcement.findAll({
      include: [{ model: User, as: 'admin', attributes: ['id', 'full_name', 'username'] }],
      order: [['created_at', 'DESC']],
      limit: 30,
    });
    return res.json({ announcements });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listNotifications, markRead, markAllRead, listAnnouncements };
