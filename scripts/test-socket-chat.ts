import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Server as SocketIOServer } from 'socket.io';
import { io as socketClient, Socket } from 'socket.io-client';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-socket-test-'));
process.env.CAMPUS_CONNECT_DATABASE = path.join(tempDir, 'socket-test.sqlite');
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'socket_test_access_secret_key_at_least_32_chars';
process.env.JWT_REFRESH_SECRET = 'socket_test_refresh_secret_key_at_least_32_chars';

function waitConnect(sock: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    sock.once('connect', () => resolve());
    sock.once('connect_error', reject);
  });
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const { db } = await import('../server/src/db/store');
  const { closeDatabase } = await import('../server/src/db/sqlite');
  const { generateTokens } = await import('../server/src/utils/auth');
  const { setupSockets } = await import('../server/src/sockets/socketHandler');

  const users = db.getUsers().filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE');
  assert.ok(users.length >= 3, 'Need at least 3 active students for socket regression tests');
  const sender = users[0];
  const recipient = users[1];
  const outsider = users[2];

  const convId = 'conv_socket_dedup';
  const now = new Date().toISOString();
  db.createConversation({
    id: convId,
    participants: [sender.id, recipient.id],
    createdAt: now,
    updatedAt: now,
    unreadCount: {},
  } as any);

  const server = http.createServer();
  const io = new SocketIOServer(server, { cors: { origin: true, credentials: true } });
  setupSockets(io);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const senderTabJoined = socketClient(baseUrl, { auth: { token: generateTokens(sender.id).accessToken }, transports: ['websocket'] });
  const senderTabUnjoined = socketClient(baseUrl, { auth: { token: generateTokens(sender.id).accessToken }, transports: ['websocket'] });
  const recipientTabJoined = socketClient(baseUrl, { auth: { token: generateTokens(recipient.id).accessToken }, transports: ['websocket'] });
  const recipientTabUnjoined = socketClient(baseUrl, { auth: { token: generateTokens(recipient.id).accessToken }, transports: ['websocket'] });
  const outsiderSock = socketClient(baseUrl, { auth: { token: generateTokens(outsider.id).accessToken }, transports: ['websocket'] });

  const allSockets = [senderTabJoined, senderTabUnjoined, recipientTabJoined, recipientTabUnjoined, outsiderSock];

  try {
    await Promise.all(allSockets.map(waitConnect));

    const received = new Map<string, string[]>();
    const notifs = new Map<string, number>();
    const typingEvents = new Map<string, any[]>();
    const readEvents = new Map<string, any[]>();
    const errors = new Map<string, any[]>();

    const track = (label: string, s: Socket) => {
      received.set(label, []);
      notifs.set(label, 0);
      typingEvents.set(label, []);
      readEvents.set(label, []);
      errors.set(label, []);
      s.on('message:new', (msg: any) => received.get(label)!.push(msg.id));
      s.on('notification:new', () => notifs.set(label, notifs.get(label)! + 1));
      s.on('typing:status', (evt: any) => typingEvents.get(label)!.push(evt));
      s.on('message:read_update', (evt: any) => readEvents.get(label)!.push(evt));
      s.on('error', (evt: any) => errors.get(label)!.push(evt));
    };

    track('senderJoined', senderTabJoined);
    track('senderUnjoined', senderTabUnjoined);
    track('recipientJoined', recipientTabJoined);
    track('recipientUnjoined', recipientTabUnjoined);
    track('outsider', outsiderSock);

    // Join rooms (outsider attempts to join unauthorized conversation)
    senderTabJoined.emit('conversation:join', convId);
    recipientTabJoined.emit('conversation:join', convId);
    outsiderSock.emit('conversation:join', convId);
    await delay(100);

    // 1. Typing indicator reaches joined recipient, never outsider
    senderTabJoined.emit('typing:start', { conversationId: convId });
    await delay(80);
    assert.equal(typingEvents.get('recipientJoined')!.length, 1);
    assert.equal(typingEvents.get('recipientJoined')![0].isTyping, true);
    assert.equal(typingEvents.get('recipientUnjoined')!.length, 0);
    assert.equal(typingEvents.get('outsider')!.length, 0);

    senderTabJoined.emit('typing:stop', { conversationId: convId });
    await delay(80);
    assert.equal(typingEvents.get('recipientJoined')!.length, 2);
    assert.equal(typingEvents.get('recipientJoined')![1].isTyping, false);

    // 2. Single message delivers EXACTLY ONCE to every participant tab (joined AND unjoined)
    senderTabJoined.emit('message:send', { conversationId: convId, content: 'dedup check 1' });
    await delay(200);

    assert.equal(received.get('senderJoined')!.length, 1, 'sender joined tab must receive exactly 1 message:new');
    assert.equal(received.get('senderUnjoined')!.length, 1, 'sender unjoined tab must receive exactly 1 message:new');
    assert.equal(received.get('recipientJoined')!.length, 1, 'recipient joined tab must receive exactly 1 message:new');
    assert.equal(received.get('recipientUnjoined')!.length, 1, 'recipient unjoined tab must receive exactly 1 message:new');
    assert.equal(received.get('outsider')!.length, 0, 'outsider must receive 0 message:new');

    // Notifications delivered to recipient's personal room tabs, never sender or outsider
    assert.equal(notifs.get('recipientJoined'), 1);
    assert.equal(notifs.get('recipientUnjoined'), 1);
    assert.equal(notifs.get('senderJoined'), 0);
    assert.equal(notifs.get('outsider'), 0);

    // 3. Read receipt propagates to joined tabs, not outsider
    recipientTabJoined.emit('message:read', { conversationId: convId });
    await delay(100);
    assert.equal(readEvents.get('senderJoined')!.length, 1);
    assert.equal(readEvents.get('recipientJoined')!.length, 1);
    assert.equal(readEvents.get('outsider')!.length, 0);

    // 4. Unauthorized outsider send is rejected and emits nothing to participants
    outsiderSock.emit('message:send', { conversationId: convId, content: 'spoofed attempt' });
    outsiderSock.emit('message:read', { conversationId: convId });
    await delay(120);
    assert.ok(errors.get('outsider')!.length >= 1, 'outsider send must emit error');
    assert.equal(received.get('recipientJoined')!.length, 1, 'outsider message must not be delivered');
    assert.equal(readEvents.get('senderJoined')!.length, 1, 'outsider read receipt must be ignored');

    console.log('Socket.IO dedup & boundary tests: 6/6 assertions groups passed.');
  } finally {
    allSockets.forEach((s) => s.close());
    io.close();
    server.close();
    closeDatabase();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Socket regression test failed:', err);
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  process.exit(1);
});
