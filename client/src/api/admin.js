import api from './axios';

export async function getReports(params = {}) {
  const { data } = await api.get('/admin/reports', { params });
  return { items: data.data.items, pagination: data.meta.pagination };
}

export async function updateReport(reportId, payload) {
  const { data } = await api.patch(`/admin/reports/${reportId}`, payload);
  return data.data.report;
}

export async function getPendingSkills(params = {}) {
  const { data } = await api.get('/admin/skills/pending', { params });
  return { items: data.data.items, pagination: data.meta.pagination };
}

export async function approveSkill(skillId) {
  const { data } = await api.patch(`/admin/skills/${skillId}/approve`);
  return data.data.skill;
}

export async function rejectSkill(skillId) {
  const { data } = await api.patch(`/admin/skills/${skillId}/reject`);
  return data.data;
}

export async function getUsers(params = {}) {
  const { data } = await api.get('/admin/users', { params });
  return { items: data.data.items, pagination: data.meta.pagination };
}

export async function disableUser(userId, reason) {
  const { data } = await api.patch(`/admin/users/${userId}/disable`, { reason });
  return data.data.user;
}

export async function enableUser(userId) {
  const { data } = await api.patch(`/admin/users/${userId}/enable`);
  return data.data.user;
}
