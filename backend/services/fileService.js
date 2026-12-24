const fs = require('fs');
const path = require('path');
const appConfig = require('../config/appConfig');
const { Attachment } = require('../models');

const ALLOWED_EXTENSIONS = {
  '.jpg': { category: 'images', mimes: ['image/jpeg'], msgType: 'image' },
  '.jpeg': { category: 'images', mimes: ['image/jpeg'], msgType: 'image' },
  '.png': { category: 'images', mimes: ['image/png'], msgType: 'image' },
  '.pdf': { category: 'documents', mimes: ['application/pdf'], msgType: 'file' },
  '.doc': { category: 'documents', mimes: ['application/msword'], msgType: 'file' },
  '.docx': {
    category: 'documents',
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    msgType: 'file',
  },
  '.xls': { category: 'documents', mimes: ['application/vnd.ms-excel'], msgType: 'file' },
  '.xlsx': {
    category: 'documents',
    mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    msgType: 'file',
  },
  '.ppt': { category: 'documents', mimes: ['application/vnd.ms-powerpoint'], msgType: 'file' },
  '.pptx': {
    category: 'documents',
    mimes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    msgType: 'file',
  },
  '.txt': { category: 'documents', mimes: ['text/plain'], msgType: 'file' },
  '.zip': {
    category: 'other',
    mimes: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
    msgType: 'file',
  },
  '.mp4': { category: 'videos', mimes: ['video/mp4'], msgType: 'video' },
  '.webm': { category: 'videos', mimes: ['video/webm'], msgType: 'video' },
  '.mov': { category: 'videos', mimes: ['video/quicktime', 'video/mp4'], msgType: 'video' },
};

const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.ps1', '.msi', '.dll', '.js', '.mjs', '.cjs', '.vbs', '.php', '.py', '.jar', '.html', '.htm', '.svg',
]);

function getExtensionRule(originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) return null;
  return ALLOWED_EXTENSIONS[ext] ? { ext, ...ALLOWED_EXTENSIONS[ext] } : null;
}

function readHeaderBytes(filePath, length = 32) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

function isExecutableHeader(buf) {
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return true; // PE/MZ
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true; // ELF
  if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) return true; // #!
  return false;
}

function verifyFileSignature(filePath, ext) {
  const buf = readHeaderBytes(filePath, 32);
  if (buf.length === 0) return ext === '.txt';
  if (isExecutableHeader(buf)) return false;

  const startsWith = (...bytes) =>
    buf.length >= bytes.length && bytes.every((b, idx) => buf[idx] === b);

  switch (ext) {
    case '.pdf':
      return startsWith(0x25, 0x50, 0x44, 0x46); // %PDF
    case '.png':
      return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case '.jpg':
    case '.jpeg':
      return startsWith(0xff, 0xd8, 0xff);
    case '.zip':
    case '.docx':
    case '.xlsx':
    case '.pptx':
      return (
        startsWith(0x50, 0x4b, 0x03, 0x04) ||
        startsWith(0x50, 0x4b, 0x05, 0x06) ||
        startsWith(0x50, 0x4b, 0x07, 0x08)
      );
    case '.doc':
    case '.xls':
    case '.ppt':
      return startsWith(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1); // OLE2
    case '.mp4':
    case '.mov':
      return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    case '.webm':
      return startsWith(0x1a, 0x45, 0xdf, 0xa3);
    case '.txt':
      return !buf.includes(0x00);
    default:
      return false;
  }
}

function safeResolve(baseDir, relativePath) {
  const base = path.resolve(baseDir);
  const resolved = path.resolve(base, relativePath);
  if (!resolved.startsWith(base + path.sep)) {
    throw new Error('Invalid file path.');
  }
  return resolved;
}

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {}
}

async function getStorageUsageBytes() {
  const total = await Attachment.sum('file_size');
  return Number(total || 0);
}

module.exports = {
  ALLOWED_EXTENSIONS,
  getExtensionRule,
  verifyFileSignature,
  safeResolve,
  safeUnlink,
  getStorageUsageBytes,
};
