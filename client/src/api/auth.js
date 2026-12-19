import api from './axios';

export async function register(payload) {
  const { data } = await api.post('/auth/register', payload);
  return data.data;
}

export async function verifyOtp(payload) {
  const { data } = await api.post('/auth/verify-otp', payload);
  return data.data;
}

export async function resendOtp(email) {
  const { data } = await api.post('/auth/resend-otp', { email });
  return data.data;
}

export async function login(credentials) {
  const { data } = await api.post('/auth/login', credentials);
  return data.data;
}

export async function logout() {
  const { data } = await api.post('/auth/logout');
  return data.data;
}

export async function forgotPassword(email) {
  const { data } = await api.post('/auth/forgot-password', { email });
  return data.data;
}

export async function resetPassword(payload) {
  const { data } = await api.post('/auth/reset-password', payload);
  return data.data;
}
