import api from './axios';

export async function getMarketplace(params = {}) {
  const { data } = await api.get('/marketplace', { params });
  return {
    items: data.data.items,
    pagination: data.meta.pagination,
  };
}

export async function getMatches(limit = 12) {
  const { data } = await api.get('/marketplace/matches', { params: { limit } });
  return {
    items: data.data.items,
    total: data.meta.total,
  };
}

export async function getInsights() {
  const { data } = await api.get('/marketplace/insights');
  return data.data;
}
