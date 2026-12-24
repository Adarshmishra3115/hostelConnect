const { Server } = require('socket.io');
const appConfig = require('./appConfig');
const { sessionMiddleware } = require('./session');
const { User } = require('../models');
const { registerPresenceHandlers } = require('../sockets/presenceSocket');
const { registerChatHandlers } = require('../sockets/chatSocket');

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: appConfig.env === 'production' ? true : [appConfig.corsOrigin, /^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/, /^http:\/\/(10|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+:\d+$/],
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  // Reuse Express session middleware for Socket.IO auth
  io.engine.use(sessionMiddleware);

  io.use(async (socket, next) => {
    try {
      const req = socket.request;
      const userId = req.session && req.session.userId;
      if (!userId) return next(new Error('Unauthorized'));
      const user = await User.findByPk(userId);
      if (!user || user.account_status !== 'active') {
        return next(new Error('Account inactive'));
      }
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    registerPresenceHandlers(io, socket);
    registerChatHandlers(io, socket);
  });

  return io;
}

module.exports = { initSocketServer };
