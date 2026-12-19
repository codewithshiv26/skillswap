import api from './axios';

export async function getMessages(swapId, { cursor, limit = 30 } = {}) {
  const params = { limit };
  if (cursor) {
    params.cursor = cursor;
  }
  const { data } = await api.get(`/swaps/${swapId}/messages`, { params });
  return data.data;
}

export async function markMessagesRead(swapId) {
  const { data } = await api.post(`/swaps/${swapId}/messages/read`);
  return data.data;
}

export async function getUnreadCounts() {
  const { data } = await api.get('/chat/unread');
  return data.data;
}

export async function getBlocks() {
  const { data } = await api.get('/blocks');
  return data.data.items;
}

export async function blockUser(userId) {
  const { data } = await api.post('/blocks', { userId });
  return data.data.block;
}

export async function unblockUser(userId) {
  const { data } = await api.delete(`/blocks/${userId}`);
  return data.data;
}

export async function createReport(payload) {
  const { data } = await api.post('/reports', payload);
  return data.data.report;
}
