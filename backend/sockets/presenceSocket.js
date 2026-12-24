const presenceService = require('../services/presenceService');

function registerPresenceHandlers(io, socket) {
  const userId = socket.user.id;
  socket.join(`user:${userId}`);

  const wasOffline = presenceService.addConnection(userId, socket.id);
  if (wasOffline) {
    io.emit('user_online', { user_id: userId, online_count: presenceService.getOnlineCount() });
  }

  socket.on('disconnect', async () => {
    const { wentOffline, lastSeenAt } = await presenceService.removeConnection(userId, socket.id);
    if (wentOffline) {
      io.emit('user_offline', {
        user_id: userId,
        last_seen_at: lastSeenAt,
        online_count: presenceService.getOnlineCount(),
      });
    }
  });
}

module.exports = { registerPresenceHandlers };
