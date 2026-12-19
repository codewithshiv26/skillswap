const { Server } = require('socket.io');
const { parse: parseCookie } = require('cookie');
const env = require('../config/env');
const { ACCESS_COOKIE } = require('../utils/cookies');
const { resolveUserFromAccessToken } = require('../utils/authToken');
const { registerChatHandlers } = require('./chat.handler');
const { addPresence, removePresence } = require('./presence');

function initSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrls,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie || '');
      const user = await resolveUserFromAccessToken(cookies[ACCESS_COOKIE]);
      socket.user = user;
      next();
    } catch (error) {
      next(new Error(error?.code === 'ACCOUNT_DISABLED' ? 'ACCOUNT_DISABLED' : 'UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);
    addPresence(userId, socket.id);
    registerChatHandlers(io, socket);

    let joinedRooms = new Set();
    socket.on('disconnecting', () => {
      joinedRooms = new Set(socket.rooms);
    });
    socket.on('disconnect', () => {
      const remaining = removePresence(userId, socket.id);
      if (remaining === 0) {
        for (const room of joinedRooms) {
          if (room.startsWith('swap:')) {
            io.to(room).emit('presence:update', { userId, online: false });
          }
        }
      }
    });
  });

  return io;
}

module.exports = { initSockets };
