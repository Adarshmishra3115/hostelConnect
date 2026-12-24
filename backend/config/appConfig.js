const fs = require('fs');
const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const STORAGE_DIR = path.join(ROOT_DIR, 'storage');
const UPLOADS_DIR = path.join(STORAGE_DIR, 'uploads');
const AVATARS_DIR = path.join(STORAGE_DIR, 'avatars');
const SETTINGS_FILE = path.join(STORAGE_DIR, 'settings.json');
const FRONTEND_DIST_DIR = path.join(ROOT_DIR, 'frontend', 'dist');

const UPLOAD_SUBDIRS = ['images', 'documents', 'videos', 'other'];

function ensureStorageDirs() {
  fs.mkdirSync(AVATARS_DIR, { recursive: true });
  for (const sub of UPLOAD_SUBDIRS) {
    fs.mkdirSync(path.join(UPLOADS_DIR, sub), { recursive: true });
  }
}

// shortcut: file-backed runtime settings avoid a 9th table; move to an app_settings table if running multiple server nodes.
function getSettings() {
  const defaults = {
    registrationRequiresApproval:
      String(process.env.REGISTRATION_REQUIRES_APPROVAL ?? 'true').toLowerCase() === 'true',
    allowStudentGroups: true,
    maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB) || 50,
  };
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return defaults;
    return { ...defaults, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) };
  } catch {
    return defaults;
  }
}

function updateSettings(patch) {
  ensureStorageDirs();
  const next = { ...getSettings(), ...patch };
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

function getLocalIpv4Addresses() {
  const nets = os.networkInterfaces();
  const addrs = [];
  for (const [name, entries] of Object.entries(nets)) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addrs.push({ interface: name, address: entry.address });
      }
    }
  }
  return addrs;
}

const config = {
  env: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '0.0.0.0',
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-change-session-secret-in-env',
  cookieSecure: String(process.env.COOKIE_SECURE || 'false').toLowerCase() === 'true',
  sessionMaxAgeMs: (Number(process.env.SESSION_MAX_AGE_HOURS) || 24) * 60 * 60 * 1000,
  maxFileSizeBytes: (Number(process.env.MAX_FILE_SIZE_MB) || 50) * 1024 * 1024,
  maxAvatarSizeBytes: (Number(process.env.MAX_AVATAR_SIZE_MB) || 5) * 1024 * 1024,
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
  rootDir: ROOT_DIR,
  storageDir: STORAGE_DIR,
  uploadsDir: UPLOADS_DIR,
  avatarsDir: AVATARS_DIR,
  frontendDistDir: FRONTEND_DIST_DIR,
  uploadSubdirs: UPLOAD_SUBDIRS,
  ensureStorageDirs,
  getSettings,
  updateSettings,
  getLocalIpv4Addresses,
};

module.exports = config;
