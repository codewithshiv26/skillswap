const { CHAT_ENABLED_STATUSES } = require('../config/constants');

function idString(value) {
  if (!value) {
    return null;
  }
  if (typeof value === 'string') {
    return value;
  }
  return String(value._id || value.id || value);
}

function isParticipant(swap, userId) {
  const id = idString(userId);
  return Boolean(id) && (idString(swap.requester) === id || idString(swap.recipient) === id);
}

function otherParticipantId(swap, userId) {
  const id = idString(userId);
  return idString(swap.requester) === id ? idString(swap.recipient) : idString(swap.requester);
}

function isChatEnabled(swap) {
  return CHAT_ENABLED_STATUSES.includes(swap.status);
}

module.exports = { idString, isParticipant, otherParticipantId, isChatEnabled };
