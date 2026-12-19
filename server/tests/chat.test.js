const http = require('node:http');
const { io: ioClient } = require('socket.io-client');
const app = require('../src/app');
const Block = require('../src/models/Block');
const Message = require('../src/models/Message');
const Report = require('../src/models/Report');
const { initSockets } = require('../src/sockets');
const { maskProfanity } = require('../src/utils/profanity');
const { ajax, cookieHeader } = require('./helpers/auth');
const { createVerifiedUser } = require('./helpers/users');

let httpServer;
let io;
let baseUrl;

beforeAll(async () => {
  httpServer = http.createServer(app);
  io = initSockets(httpServer);
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
});

afterAll(async () => {
  io.close();
  await new Promise((resolve) => {
    httpServer.close(resolve);
  });
});

async function makePair() {
  const requester = await createVerifiedUser(app, {
    offered: [{ name: 'React', level: 'Advanced' }],
    needed: [{ name: 'Python' }],
  });
  const recipient = await createVerifiedUser(app, {
    offered: [{ name: 'Python', level: 'Advanced' }],
    needed: [{ name: 'React' }],
  });
  return { requester, recipient };
}

async function createSwap(requester, recipient) {
  const response = await ajax(requester.agent.post('/api/v1/swaps')).send({
    recipientId: recipient.user.id,
    requestedSkill: 'python',
    offeredSkill: 'react',
    message: 'I would like to swap React lessons for Python help.',
    expectedSessions: 3,
    sessionDurationMinutes: 60,
  });
  if (response.status !== 201) {
    throw new Error(`Swap creation failed: ${JSON.stringify(response.body)}`);
  }
  return response.body.data.swap.id;
}

async function createAcceptedSwap(requester, recipient) {
  const id = await createSwap(requester, recipient);
  const accepted = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/accept`));
  if (accepted.status !== 200) {
    throw new Error(`Swap accept failed: ${JSON.stringify(accepted.body)}`);
  }
  return id;
}

function connectSocket(cookie) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      extraHeaders: cookie ? { Cookie: cookie } : {},
      forceNew: true,
      reconnection: false,
      timeout: 5000,
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error('Socket connection timed out'));
    }, 5000);

    socket.on('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on('connect_error', (error) => {
      clearTimeout(timer);
      socket.close();
      reject(error);
    });
  });
}

function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Ack timeout for ${event}`)), 5000);
    socket.emit(event, payload, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function waitForEvent(socket, event, predicate = () => true, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const handler = (payload) => {
      if (predicate(payload)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(payload);
      }
    };
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);
    socket.on(event, handler);
  });
}

describe('profanity filter', () => {
  it('masks matched words and leaves clean text alone', () => {
    expect(maskProfanity('This is shit')).toBe('This is s***');
    expect(maskProfanity('What the FUCK is this')).toBe('What the F*** is this');
    expect(maskProfanity('Clean React notes')).toBe('Clean React notes');
  });
});

describe('chat REST authorization and unread counts', () => {
  it('blocks history until a swap is accepted and restricts it to participants', async () => {
    const { requester, recipient } = await makePair();
    const outsider = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Intermediate' }],
      needed: [{ name: 'Canva' }],
    });
    const pendingId = await createSwap(requester, recipient);

    const pendingHistory = await requester.agent.get(`/api/v1/swaps/${pendingId}/messages`);
    expect(pendingHistory.status).toBe(403);
    expect(pendingHistory.body.error.code).toBe('CHAT_NOT_AVAILABLE');

    await ajax(recipient.agent.patch(`/api/v1/swaps/${pendingId}/accept`));
    const acceptedId = pendingId;
    const outsiderHistory = await outsider.agent.get(`/api/v1/swaps/${acceptedId}/messages`);
    expect(outsiderHistory.status).toBe(404);
    expect(outsiderHistory.body.error.code).toBe('SWAP_NOT_FOUND');
  });

  it('returns paginated history and tracks unread counts', async () => {
    const { requester, recipient } = await makePair();
    const swapId = await createAcceptedSwap(requester, recipient);

    const first = await Message.create({
      swap: swapId,
      sender: requester.user.id,
      body: 'First message from the requester.',
      readBy: [requester.user.id],
    });
    await Message.create({
      swap: swapId,
      sender: requester.user.id,
      body: 'Second message from the requester.',
      readBy: [requester.user.id],
    });
    await Message.create({
      swap: swapId,
      sender: recipient.user.id,
      body: 'Reply from the recipient.',
      readBy: [recipient.user.id],
    });

    const latestPage = await requester.agent.get(`/api/v1/swaps/${swapId}/messages?limit=2`);
    expect(latestPage.status).toBe(200);
    expect(latestPage.body.data.messages).toHaveLength(2);
    expect(latestPage.body.data.hasMore).toBe(true);
    expect(latestPage.body.data.nextCursor).toEqual(expect.any(String));
    expect(latestPage.body.data.safetyNotice).toMatch(/never share/i);
    expect(latestPage.body.data.messages[0].body).toBe('Second message from the requester.');
    expect(latestPage.body.data.messages[1].body).toBe('Reply from the recipient.');
    expect(latestPage.body.data.messages[0].sender).not.toHaveProperty('email');

    const olderPage = await requester.agent.get(
      `/api/v1/swaps/${swapId}/messages?limit=2&cursor=${latestPage.body.data.nextCursor}`,
    );
    expect(olderPage.body.data.messages).toHaveLength(1);
    expect(olderPage.body.data.messages[0].id).toBe(String(first._id));
    expect(olderPage.body.data.hasMore).toBe(false);
    expect(olderPage.body.data.nextCursor).toBeNull();

    const recipientUnread = await recipient.agent.get('/api/v1/chat/unread');
    expect(recipientUnread.status).toBe(200);
    expect(recipientUnread.body.data.total).toBe(2);
    expect(recipientUnread.body.data.bySwap).toEqual([{ swapId, unread: 2 }]);

    const requesterUnread = await requester.agent.get('/api/v1/chat/unread');
    expect(requesterUnread.body.data.total).toBe(1);

    const read = await ajax(recipient.agent.post(`/api/v1/swaps/${swapId}/messages/read`));
    expect(read.status).toBe(200);
    expect(read.body.data.modifiedCount).toBe(2);

    const afterRead = await recipient.agent.get('/api/v1/chat/unread');
    expect(afterRead.body.data.total).toBe(0);
  });
});

describe('chat sockets, blocks, and reports', () => {
  it('rejects unauthenticated socket handshakes', async () => {
    await expect(connectSocket(null)).rejects.toThrow('UNAUTHORIZED');
    await expect(connectSocket('ss_access=not-a-jwt')).rejects.toThrow('UNAUTHORIZED');
  });

  it('authorizes rooms, persists before emit, and handles typing and read events', async () => {
    const { requester, recipient } = await makePair();
    const outsider = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Intermediate' }],
      needed: [{ name: 'Canva' }],
    });
    const pendingId = await createSwap(requester, recipient);

    const requesterSocket = await connectSocket(cookieHeader(requester.loginResponse, 'ss_access'));
    const recipientSocket = await connectSocket(cookieHeader(recipient.loginResponse, 'ss_access'));
    const outsiderSocket = await connectSocket(cookieHeader(outsider.loginResponse, 'ss_access'));

    try {
      const pendingJoin = await emitAck(requesterSocket, 'chat:join', { swapId: pendingId });
      expect(pendingJoin).toMatchObject({
        ok: false,
        error: { code: 'CHAT_NOT_AVAILABLE' },
      });

      await ajax(recipient.agent.patch(`/api/v1/swaps/${pendingId}/accept`));
      const acceptedId = pendingId;

      const outsiderJoin = await emitAck(outsiderSocket, 'chat:join', { swapId: acceptedId });
      expect(outsiderJoin).toMatchObject({
        ok: false,
        error: { code: 'SWAP_NOT_FOUND' },
      });

      const requesterJoin = await emitAck(requesterSocket, 'chat:join', { swapId: acceptedId });
      expect(requesterJoin.ok).toBe(true);
      expect(requesterJoin.online).toHaveProperty(requester.user.id);
      expect(requesterJoin.online).toHaveProperty(recipient.user.id);
      expect(requesterJoin.safetyNotice).toMatch(/never share/i);

      const recipientJoin = await emitAck(recipientSocket, 'chat:join', { swapId: acceptedId });
      expect(recipientJoin.ok).toBe(true);
      expect(recipientJoin.online[requester.user.id]).toBe(true);

      const messageEventPromise = waitForEvent(recipientSocket, 'chat:message', (payload) =>
        payload.message.body.startsWith('Hello'),
      );
      const sendAck = await emitAck(requesterSocket, 'chat:send', {
        swapId: acceptedId,
        body: 'Hello there, this is a persisted chat message.',
        clientTempId: 'temp-1',
      });
      expect(sendAck.ok).toBe(true);
      expect(sendAck.clientTempId).toBe('temp-1');
      const messageEvent = await messageEventPromise;
      expect(messageEvent.message.id).toBe(sendAck.message.id);

      const stored = await Message.findById(sendAck.message.id);
      expect(stored.body).toBe('Hello there, this is a persisted chat message.');
      expect(String(stored.sender)).toBe(requester.user.id);

      const maskedAck = await emitAck(requesterSocket, 'chat:send', {
        swapId: acceptedId,
        body: 'This is shit',
      });
      expect(maskedAck.ok).toBe(true);
      expect(maskedAck.message.body).toBe('This is s***');
      const maskedStored = await Message.findById(maskedAck.message.id);
      expect(maskedStored.body).toBe('This is s***');

      const typingPromise = waitForEvent(recipientSocket, 'chat:typing');
      requesterSocket.emit('chat:typing', { swapId: acceptedId, isTyping: true });
      const typingEvent = await typingPromise;
      expect(typingEvent).toEqual({
        swapId: acceptedId,
        userId: requester.user.id,
        isTyping: true,
      });

      const readEventPromise = waitForEvent(
        requesterSocket,
        'chat:read',
        (payload) => payload.userId === recipient.user.id,
      );
      const readAck = await emitAck(recipientSocket, 'chat:read', { swapId: acceptedId });
      expect(readAck.ok).toBe(true);
      expect(readAck.modifiedCount).toBeGreaterThanOrEqual(1);
      const readEvent = await readEventPromise;
      expect(readEvent.swapId).toBe(acceptedId);

      const delivered = await Message.findById(sendAck.message.id);
      expect(delivered.readBy.map(String)).toContain(recipient.user.id);
    } finally {
      requesterSocket.disconnect();
      recipientSocket.disconnect();
      outsiderSocket.disconnect();
    }
  });

  it('blocks users from chat and marketplace, and unblocking restores access', async () => {
    const { requester, recipient } = await makePair();
    const swapId = await createAcceptedSwap(requester, recipient);

    const beforeBlock = await requester.agent.get('/api/v1/marketplace');
    expect(beforeBlock.body.data.items.map((item) => item.id)).toContain(recipient.user.id);

    const blocked = await ajax(requester.agent.post('/api/v1/blocks')).send({
      userId: recipient.user.id,
    });
    expect(blocked.status).toBe(200);
    expect(blocked.body.data.block.user.id).toBe(recipient.user.id);

    const blockList = await requester.agent.get('/api/v1/blocks');
    expect(blockList.body.data.items.map((item) => item.user.id)).toEqual([recipient.user.id]);
    expect(await Block.countDocuments()).toBe(1);

    const afterBlock = await requester.agent.get('/api/v1/marketplace');
    expect(afterBlock.body.data.items.map((item) => item.id)).not.toContain(recipient.user.id);

    const matches = await requester.agent.get('/api/v1/marketplace/matches');
    expect(matches.body.data.items.map((item) => item.user.id)).not.toContain(recipient.user.id);

    const blockedSwap = await ajax(requester.agent.post('/api/v1/swaps')).send({
      recipientId: recipient.user.id,
      requestedSkill: 'python',
      offeredSkill: 'react',
      message: 'Trying to send another request while blocked should fail.',
      expectedSessions: 2,
      sessionDurationMinutes: 45,
    });
    expect(blockedSwap.status).toBe(403);
    expect(blockedSwap.body.error.code).toBe('USER_BLOCKED');

    const requesterSocket = await connectSocket(cookieHeader(requester.loginResponse, 'ss_access'));
    const recipientSocket = await connectSocket(cookieHeader(recipient.loginResponse, 'ss_access'));
    try {
      const joinWhileBlocked = await emitAck(recipientSocket, 'chat:join', { swapId });
      expect(joinWhileBlocked).toMatchObject({
        ok: false,
        error: { code: 'USER_BLOCKED' },
      });
    } finally {
      requesterSocket.disconnect();
      recipientSocket.disconnect();
    }

    const unblocked = await ajax(requester.agent.delete(`/api/v1/blocks/${recipient.user.id}`));
    expect(unblocked.status).toBe(200);
    expect(unblocked.body.data.removed).toBe(true);

    const afterUnblock = await connectSocket(cookieHeader(recipient.loginResponse, 'ss_access'));
    try {
      const joinAfterUnblock = await emitAck(afterUnblock, 'chat:join', { swapId });
      expect(joinAfterUnblock.ok).toBe(true);
    } finally {
      afterUnblock.disconnect();
    }
  });

  it('creates reports with swap/message context and rejects invalid reports', async () => {
    const { requester, recipient } = await makePair();
    const outsider = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Intermediate' }],
      needed: [{ name: 'Canva' }],
    });
    const swapId = await createAcceptedSwap(requester, recipient);
    const message = await Message.create({
      swap: swapId,
      sender: requester.user.id,
      body: 'Reported message content.',
      readBy: [requester.user.id],
    });

    const created = await ajax(recipient.agent.post('/api/v1/reports')).send({
      reportedUser: requester.user.id,
      swapId,
      messageId: String(message._id),
      category: 'harassment',
      description: 'They kept sending messages after I asked them to stop.',
    });
    expect(created.status).toBe(201);
    expect(created.body.data.report).toMatchObject({
      category: 'harassment',
      status: 'open',
      swapId,
      messageId: String(message._id),
    });

    const stored = await Report.findById(created.body.data.report.id);
    expect(String(stored.reporter)).toBe(recipient.user.id);
    expect(String(stored.reportedUser)).toBe(requester.user.id);

    const selfReport = await ajax(recipient.agent.post('/api/v1/reports')).send({
      reportedUser: recipient.user.id,
      category: 'spam',
      description: 'Trying to report myself should be rejected.',
    });
    expect(selfReport.status).toBe(400);
    expect(selfReport.body.error.code).toBe('SELF_REPORT_NOT_ALLOWED');

    const wrongPerson = await ajax(recipient.agent.post('/api/v1/reports')).send({
      reportedUser: outsider.user.id,
      swapId,
      category: 'spam',
      description: 'Reporting someone outside the swap should be rejected.',
    });
    expect(wrongPerson.status).toBe(400);
    expect(wrongPerson.body.error.code).toBe('INVALID_REPORT');
  });
});
