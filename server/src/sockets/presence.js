const socketsByUser = new Map();

function addPresence(userId, socketId) {
  const id = String(userId);
  let sockets = socketsByUser.get(id);
  if (!sockets) {
    sockets = new Set();
    socketsByUser.set(id, sockets);
  }
  sockets.add(socketId);
  return sockets.size;
}

function removePresence(userId, socketId) {
  const id = String(userId);
  const sockets = socketsByUser.get(id);
  if (!sockets) {
    return 0;
  }
  sockets.delete(socketId);
  if (sockets.size === 0) {
    socketsByUser.delete(id);
    return 0;
  }
  return sockets.size;
}

function isOnline(userId) {
  return socketsByUser.has(String(userId));
}

module.exports = { addPresence, removePresence, isOnline };
