const { User } = require('../models');

// Map<userId(string), Set<socketId>>
const onlineSockets = new Map();

function keyOf(userId) {
  return String(userId);
}

function addConnection(userId, socketId) {
  const k = keyOf(userId);
  let set = onlineSockets.get(k);
  const wasOffline = !set || set.size === 0;
  if (!set) {
    set = new Set();
    onlineSockets.set(k, set);
  }
  set.add(socketId);
  return wasOffline;
}

async function removeConnection(userId, socketId) {
  const k = keyOf(userId);
  const set = onlineSockets.get(k);
  if (!set) return { wentOffline: false, lastSeenAt: null };
  set.delete(socketId);
  if (set.size > 0) return { wentOffline: false, lastSeenAt: null };

  onlineSockets.delete(k);
  const lastSeenAt = new Date();
  try {
    await User.update({ last_seen_at: lastSeenAt }, { where: { id: userId } });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.error('[Presence] Failed to update last_seen_at:', err.message);
  }
  return { wentOffline: true, lastSeenAt };
}

function isOnline(userId) {
  const set = onlineSockets.get(keyOf(userId));
  return Boolean(set && set.size > 0);
}

function getOnlineUserIds() {
  return Array.from(onlineSockets.keys()).map((id) => Number(id));
}

function getOnlineCount() {
  return onlineSockets.size;
}

function getSocketIdsForUser(userId) {
  const set = onlineSockets.get(keyOf(userId));
  return set ? Array.from(set) : [];
}

function disconnectUser(io, userId) {
  if (!io) return;
  for (const sid of getSocketIdsForUser(userId)) {
    const sock = io.sockets.sockets.get(sid);
    if (sock) sock.disconnect(true);
  }
}

function clearAll() {
  onlineSockets.clear();
}

module.exports = {
  addConnection,
  removeConnection,
  isOnline,
  getOnlineUserIds,
  getOnlineCount,
  getSocketIdsForUser,
  disconnectUser,
  clearAll,
};
