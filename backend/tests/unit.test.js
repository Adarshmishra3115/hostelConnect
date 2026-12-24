const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createApp } = require('../app');
const fileService = require('../services/fileService');
const chatService = require('../services/chatService');
const presenceService = require('../services/presenceService');

describe('Security & Core Unit Checks', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-test-'));

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    presenceService.clearAll();
  });

  test('health endpoint returns ok without HTTPS-forcing headers on HTTP LAN', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['strict-transport-security']).toBeUndefined();
    expect(res.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
  });

  test('protected endpoints reject unauthenticated requests with 401', async () => {
    const app = createApp();
    for (const [method, url] of [
      ['get', '/api/auth/me'],
      ['get', '/api/users'],
      ['get', '/api/chats'],
      ['get', '/api/files'],
      ['get', '/api/notifications'],
      ['get', '/api/admin/stats'],
    ]) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
    }
  });

  test('makeDirectKey is order-independent', () => {
    expect(chatService.makeDirectKey(5, 12)).toBe('5:12');
    expect(chatService.makeDirectKey(12, 5)).toBe('5:12');
  });

  test('fileService blocks executables and allows permitted types', () => {
    expect(fileService.getExtensionRule('malware.exe')).toBeNull();
    expect(fileService.getExtensionRule('script.bat')).toBeNull();
    expect(fileService.getExtensionRule('page.html')).toBeNull();
    expect(fileService.getExtensionRule('icon.svg')).toBeNull();
    expect(fileService.getExtensionRule('notes.pdf').category).toBe('documents');
    expect(fileService.getExtensionRule('photo.png').category).toBe('images');
    expect(fileService.getExtensionRule('clip.mp4').category).toBe('videos');
    expect(fileService.getExtensionRule('pack.zip').category).toBe('other');
  });

  test('verifyFileSignature accepts real PDF/TXT and rejects spoofed MZ executable', () => {
    const goodPdf = path.join(tmpDir, 'ok.pdf');
    fs.writeFileSync(goodPdf, Buffer.from('%PDF-1.4\nhello'));
    expect(fileService.verifyFileSignature(goodPdf, '.pdf')).toBe(true);

    const fakePdf = path.join(tmpDir, 'fake.pdf');
    fs.writeFileSync(fakePdf, Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]));
    expect(fileService.verifyFileSignature(fakePdf, '.pdf')).toBe(false);

    const fakeTxt = path.join(tmpDir, 'fake.txt');
    fs.writeFileSync(fakeTxt, Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02]));
    expect(fileService.verifyFileSignature(fakeTxt, '.txt')).toBe(false);

    const goodTxt = path.join(tmpDir, 'ok.txt');
    fs.writeFileSync(goodTxt, 'Hostel wifi rules');
    expect(fileService.verifyFileSignature(goodTxt, '.txt')).toBe(true);
  });

  test('safeResolve blocks path traversal attempts', () => {
    expect(() => fileService.safeResolve(tmpDir, '../../etc/passwd')).toThrow();
    expect(() => fileService.safeResolve(tmpDir, '..\\..\\Windows\\win.ini')).toThrow();
    expect(fileService.safeResolve(tmpDir, 'images/abc.png')).toContain(path.join('images', 'abc.png'));
  });

  test('presenceService tracks multiple sockets per user', async () => {
    presenceService.clearAll();
    expect(presenceService.addConnection(1, 's1')).toBe(true);
    expect(presenceService.addConnection(1, 's2')).toBe(false);
    expect(presenceService.isOnline(1)).toBe(true);
    expect(presenceService.getOnlineCount()).toBe(1);

    const r1 = await presenceService.removeConnection(1, 's1');
    expect(r1.wentOffline).toBe(false);
    expect(presenceService.isOnline(1)).toBe(true);

    const r2 = await presenceService.removeConnection(1, 's2');
    expect(r2.wentOffline).toBe(true);
    expect(presenceService.isOnline(1)).toBe(false);
  });
});
