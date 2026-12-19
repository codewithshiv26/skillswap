import api from './axios';

export async function getMe() {
  const { data } = await api.get('/users/me');
  return data.data.user;
}

export async function updateMe(payload) {
  const { data } = await api.patch('/users/me', payload);
  return data.data.user;
}

export async function replaceOfferedSkills(skills) {
  const { data } = await api.put('/users/me/skills/offered', { skills });
  return data.data.user;
}

export async function replaceNeededSkills(skills) {
  const { data } = await api.put('/users/me/skills/needed', { skills });
  return data.data.user;
}

export async function deleteMe(payload) {
  const { data } = await api.delete('/users/me', { data: payload });
  return data.data;
}

export async function getPublicUser(userId) {
  const { data } = await api.get(`/users/${userId}`);
  return data.data.user;
}
