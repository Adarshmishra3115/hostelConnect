/**
 * Full MySQL + REST + Socket.IO integration tests.
 * Run with: RUN_DB_TESTS=true NODE_ENV=test npm test
 * Requires an existing migrated test database (DB_NAME_TEST).
 */
const http = require('http');
const request = require('supertest');
const bcrypt = require('bcrypt');
const { io: ioClient } = require('socket.io-client');
const { createApp } = require('../app');
const { initSocketServer } = require('../config/socket');
const { sequelize, User, Conversation, ConversationMember, Message } = require('../models');

const runDb = process.env.RUN_DB_TESTS === 'true';
const describeDb = runDb ? describe : describe.skip;

describeDb('HostelConnect Integration (MySQL + Socket.IO)', () => {
  let server;
  let io;
  let baseUrl;
  let adminAgent;
  let aliceAgent;
  let bobAgent;
  let malloryAgent;
  let adminUser;
  let alice;
  let bob;
  let mallory;
  let app;

  beforeAll(async () => {
    await sequelize.authenticate();
    app = createApp();
    server = http.createServer(app);
    io = initSocketServer(server);
    app.set('io', io);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    await Message.destroy({ where: {} });
    await ConversationMember.destroy({ where: {} });
    await Conversation.destroy({ where: {} });
    await User.destroy({ where: {} });

    const hash = await bcrypt.hash('TestPass123!', 4);
    adminUser = await User.create({
      full_name: 'Admin User',
      username: 'int_admin',
      password_hash: hash,
      hostel_block: 'Admin',
      room_number: '001',
      role: 'admin',
      account_status: 'active',
    });

    adminAgent = request.agent(server);
    aliceAgent = request.agent(server);
    bobAgent = request.agent(server);
    malloryAgent = request.agent(server);

    await adminAgent.post('/api/auth/login').send({ username: 'int_admin', password: 'TestPass123!' }).expect(200);

    const reg = async (username, fullName) =>
      request(server).post('/api/auth/register').send({
        full_name: fullName,
        username,
        password: 'Password123!',
        confirm_password: 'Password123!',
        hostel_block: 'A',
        room_number: '101',
      });

    alice = (await reg('int_alice', 'Alice Test')).body.user;
    bob = (await reg('int_bob', 'Bob Test')).body.user;
    mallory = (await reg('int_mallory', 'Mallory Test')).body.user;

    for (const u of [alice, bob, mallory]) {
      await adminAgent.patch(`/api/admin/users/${u.id}/status`).send({ account_status: 'active' }).expect(200);
    }

    await aliceAgent.post('/api/auth/login').send({ username: 'int_alice', password: 'Password123!' }).expect(200);
    await bobAgent.post('/api/auth/login').send({ username: 'int_bob', password: 'Password123!' }).expect(200);
    await malloryAgent.post('/api/auth/login').send({ username: 'int_mallory', password: 'Password123!' }).expect(200);
  });

  afterAll(async () => {
    if (io) await new Promise((r) => io.close(r));
    if (server) await new Promise((r) => server.close(r));
    await sequelize.close();
  });

  test('student cannot access admin endpoints', async () => {
    await aliceAgent.get('/api/admin/stats').expect(403);
    await adminAgent.get('/api/admin/stats').expect(200);
  });

  test('private chat persists messages and blocks non-member access', async () => {
    const convRes = await aliceAgent.post('/api/chats/private').send({ user_id: bob.id }).expect(200);
    const convId = convRes.body.conversation.id;

    const sent = await aliceAgent
      .post(`/api/chats/${convId}/messages`)
      .send({ message_content: 'Hey Bob, notes ready?' })
      .expect(201);
    expect(sent.body.message.message_content).toBe('Hey Bob, notes ready?');

    const history = await bobAgent.get(`/api/chats/${convId}/messages`).expect(200);
    expect(history.body.messages.length).toBeGreaterThan(0);

    await malloryAgent.get(`/api/chats/${convId}/messages`).expect(403);
  });

  test('group chat enforces membership and allows authorized messaging', async () => {
    const grp = await aliceAgent
      .post('/api/groups')
      .send({ name: 'Exam Prep', member_ids: [bob.id] })
      .expect(201);
    const gid = grp.body.group.id;

    await bobAgent.post(`/api/chats/${gid}/messages`).send({ message_content: 'Hello group!' }).expect(201);
    await malloryAgent.post(`/api/chats/${gid}/messages`).send({ message_content: 'Sneaking in' }).expect(403);
  });

  test('file upload rejects blocked extensions and allows authorized TXT upload/download', async () => {
    const convRes = await aliceAgent.post('/api/chats/private').send({ user_id: bob.id }).expect(200);
    const convId = convRes.body.conversation.id;

    await aliceAgent
      .post('/api/files/upload')
      .field('conversation_id', String(convId))
      .attach('file', Buffer.from('MZfake'), 'bad.exe')
      .expect(400);

    const ok = await aliceAgent
      .post('/api/files/upload')
      .field('conversation_id', String(convId))
      .attach('file', Buffer.from('Lecture notes line 1'), { filename: 'notes.txt', contentType: 'text/plain' })
      .expect(201);

    const attId = ok.body.attachment.id;
    await bobAgent.get(`/api/files/${attId}/download`).expect(200);
    await malloryAgent.get(`/api/files/${attId}/download`).expect(403);
  });

  test('Socket.IO rejects unauthenticated connections', async () => {
    const err = await new Promise((resolve) => {
      const sock = ioClient(baseUrl, { reconnection: false });
      sock.on('connect_error', (e) => {
        sock.close();
        resolve(e);
      });
    });
    expect(err.message).toMatch(/Unauthorized|Account/i);
  });
});
