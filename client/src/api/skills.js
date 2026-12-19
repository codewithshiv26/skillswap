import api from './axios';

export async function listSkills({ q = '', limit = 20 } = {}) {
  const params = { limit };
  const query = q.trim();
  if (query) {
    params.q = query;
  }

  const { data } = await api.get('/skills', { params });
  return data.data.skills;
}
