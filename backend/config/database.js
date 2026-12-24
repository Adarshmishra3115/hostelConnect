const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const host = process.env.DB_HOST || '127.0.0.1';
const isLoopback = host === '127.0.0.1' || host === 'localhost';

const base = {
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  host,
  port: Number(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  dialectOptions: {
    // MySQL 8 default caching_sha2_password requires RSA key retrieval on non-TLS loopback.
    allowPublicKeyRetrieval:
      process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true' || isLoopback,
  },
  timezone: '+00:00',
  logging: false,
  define: {
    underscored: true,
    charset: 'utf8mb4',
    collate: 'utf8mb4_unicode_ci',
  },
  pool: {
    max: Number(process.env.DB_POOL_MAX) || 20,
    min: Number(process.env.DB_POOL_MIN) || 2,
    acquire: 30000,
    idle: 10000,
  },
};

const cliConfig = {
  development: { ...base, database: process.env.DB_NAME || 'hostelconnect' },
  test: { ...base, database: process.env.DB_NAME_TEST || 'hostelconnect_test' },
  production: { ...base, database: process.env.DB_NAME || 'hostelconnect' },
};

const env = process.env.NODE_ENV || 'development';
const active = cliConfig[env] || cliConfig.development;
const sequelize = new Sequelize(active.database, active.username, active.password, active);

module.exports = {
  ...cliConfig,
  sequelize,
  Sequelize,
};
