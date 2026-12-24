const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const appConfig = require('./config/appConfig');
const { sessionMiddleware } = require('./config/session');
const { requireAuth } = require('./middleware/authMiddleware');
const { listAnnouncements } = require('./controllers/notificationController');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const chatRoutes = require('./routes/chatRoutes');
const groupRoutes = require('./routes/groupRoutes');
const fileRoutes = require('./routes/fileRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');

function createApp() {
  appConfig.ensureStorageDirs();
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Only enforce HTTPS-only headers when actually serving TLS (COOKIE_SECURE=true).
      strictTransportSecurity: appConfig.cookieSecure,
      crossOriginOpenerPolicy: appConfig.cookieSecure ? { policy: 'same-origin' } : false,
      originAgentCluster: appConfig.cookieSecure,
      crossOriginResourcePolicy: { policy: 'same-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: appConfig.cookieSecure ? [] : null,
        },
      },
    })
  );

  if (appConfig.env !== 'production') {
    app.use(
      cors({
        origin: [
          appConfig.corsOrigin,
          /^http:\/\/localhost:\d+$/,
          /^http:\/\/127\.0\.0\.1:\d+$/,
          /^http:\/\/(10|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+:\d+$/,
        ],
        credentials: true,
      })
    );
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sessionMiddleware);

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    skip: () => process.env.NODE_ENV === 'test',
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded. Please slow down.' },
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', app: 'HostelConnect' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/chats', chatRoutes);
  app.use('/api/groups', groupRoutes);
  app.use('/api/files', fileRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.get('/api/announcements', requireAuth, listAnnouncements);
  app.use('/api/admin', adminRoutes);

  // Serve built React app in production (never intercept /api or /socket.io)
  const indexHtml = path.join(appConfig.frontendDistDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(appConfig.frontendDistDir));
    app.get(/^\/(?!api(?:\/|$)|socket\.io(?:\/|$)).*/, (req, res) => {
      res.sendFile(indexHtml);
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
