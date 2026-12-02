import API, { backendStartupTimeout } from './api';

const signInOptions = { skipAuth: true, timeout: backendStartupTimeout };

export const authService = {
  register: async (details) => (await API.post('/auth/register', details, signInOptions)).data,
  login: async (credentials) => (await API.post('/auth/login', credentials, signInOptions)).data,
  logout: async (token) => API.post('/auth/logout', null, {
    skipAuth: true, timeout: 8_000, headers: { Authorization: 'Bearer ' + token },
  }),
  requestPasswordReset: async (email) => API.post('/auth/password-reset', { email }, { skipAuth: true }),
  resetPassword: async (token, password) => API.post('/auth/password-reset/confirm', { token, password }, { skipAuth: true }),
  getProfile: async (signal) => (await API.get('/auth/profile', { signal, timeout: backendStartupTimeout })).data,
  updateProfile: async (details) => (await API.put('/auth/profile', details)).data,
  updateStats: async (stats) => (await API.put('/auth/stats', stats)).data,
};
