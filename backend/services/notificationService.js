const { Notification } = require('../models');

async function createNotifications(rows, io = null) {
  if (!rows || rows.length === 0) return [];
  const created = await Notification.bulkCreate(rows);
  if (io) {
    for (const notif of created) {
      io.to(`user:${notif.user_id}`).emit('notification_new', notif.toJSON());
    }
  }
  return created;
}

async function notifyConversationMembers({
  memberIds,
  senderId,
  conversationType,
  referenceId,
  message,
  typeOverride = null,
  io = null,
}) {
  const type =
    typeOverride || (conversationType === 'private' ? 'private_message' : 'group_message');
  const rows = memberIds
    .filter((id) => String(id) !== String(senderId))
    .map((userId) => ({
      user_id: userId,
      notification_type: type,
      reference_id: referenceId,
      message: message.slice(0, 480),
      is_read: false,
    }));
  return createNotifications(rows, io);
}

module.exports = { createNotifications, notifyConversationMembers };
