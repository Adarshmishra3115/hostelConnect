const http = require('http');
const appConfig = require('./config/appConfig');
const { sequelize } = require('./models');
const { sessionStore } = require('./config/session');
const { initSocketServer } = require('./config/socket');
const { createApp } = require('./app');

async function start() {
  try {
    await sequelize.authenticate();
  } catch (err) {
    console.error('[DB] Failed to connect to MySQL:', err.message);
    console.error('[DB] Check DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in .env and ensure MySQL is running.');
    process.exit(1);
  }

  const app = createApp();
  const server = http.createServer(app);
  const io = initSocketServer(server);
  app.set('io', io);

  // Periodically prune expired sessions from MySQL
  const pruneTimer = setInterval(() => {
    sessionStore.pruneExpired().catch(() => {});
  }, 60 * 60 * 1000);
  pruneTimer.unref();

  server.listen(appConfig.port, appConfig.host, () => {
    const addrs = appConfig.getLocalIpv4Addresses();
    console.log('\nHOSTELCONNECT IS RUNNING');
    console.log(`  Local:   http://localhost:${appConfig.port}`);
    if (addrs.length > 0) {
      for (const a of addrs) {
        console.log(`  LAN (${a.interface}): http://${a.address}:${appConfig.port}`);
      }
    } else {
      console.log(`  LAN:     http://<server-ip>:${appConfig.port} (no external IPv4 interface detected)`);
    }
    console.log('');
  });

  function shutdown(signal) {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    clearInterval(pruneTimer);
    io.close(() => {
      server.close(async () => {
        try {
          await sequelize.close();
        } catch {}
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(1), 5000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
