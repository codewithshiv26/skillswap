import api from './axios';

export async function createSwap(payload) {
  const { data } = await api.post('/swaps', payload);
  return data.data.swap;
}

export async function listSwaps(params = {}) {
  const { data } = await api.get('/swaps', { params });
  return {
    items: data.data.items,
    pagination: data.meta.pagination,
  };
}

export async function getSwap(swapId) {
  const { data } = await api.get(`/swaps/${swapId}`);
  return {
    swap: data.data.swap,
    reviews: data.data.reviews || [],
  };
}

export async function acceptSwap(swapId) {
  const { data } = await api.patch(`/swaps/${swapId}/accept`);
  return data.data.swap;
}

export async function rejectSwap(swapId) {
  const { data } = await api.patch(`/swaps/${swapId}/reject`);
  return data.data.swap;
}

export async function cancelSwap(swapId) {
  const { data } = await api.patch(`/swaps/${swapId}/cancel`);
  return data.data.swap;
}

export async function scheduleSwap(swapId, scheduledAt) {
  const { data } = await api.patch(`/swaps/${swapId}/schedule`, { scheduledAt });
  return data.data.swap;
}

export async function confirmCompletion(swapId) {
  const { data } = await api.patch(`/swaps/${swapId}/confirm-completion`);
  return data.data.swap;
}

export async function reportNoShow(swapId, reason = '') {
  const { data } = await api.patch(`/swaps/${swapId}/report-no-show`, { reason });
  return data.data.swap;
}
