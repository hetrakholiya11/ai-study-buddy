import axios from 'axios';

export const backendStartupTimeout = 90_000;

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV
    ? 'http://localhost:5000/api'
    : 'https://ai-study-buddy-backend-gipu.onrender.com/api'),
  timeout: 45_000,
  allowAbsoluteUrls: false,
});

let sessionToken = '';
let warmupStarted = false;
export const authEvents = new EventTarget();

export async function wakeBackend() {
  if (warmupStarted) return;
  warmupStarted = true;

  try {
    const health = new URL(API.defaults.baseURL, window.location.origin);
    health.pathname = health.pathname.replace(/\/$/, '').replace(/\/api$/, '') + '/health';
    health.search = '';
    health.hash = '';
    await fetch(health, {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout?.(backendStartupTimeout),
    });
  } catch {
    // The page can render independently. Interactive requests report their own errors.
  }
}

export function setApiToken(token) {
  sessionToken = token;
}

export function getApiToken() {
  return sessionToken;
}

API.interceptors.request.use((config) => {
  if (sessionToken && !config.skipAuth) config.headers.Authorization = 'Bearer ' + sessionToken;
  return config;
});

API.interceptors.response.use(undefined, (error) => {
  if (sessionToken && error.response?.status === 401 &&
      error.config?.headers?.Authorization === 'Bearer ' + sessionToken) {
    authEvents.dispatchEvent(new Event('expired'));
  }
  return Promise.reject(error);
});

export function requestError(error, fallback) {
  const status = error.response?.status;
  if (status === 401) return 'Please check your sign-in details or sign in again.';
  if (status === 413) return 'The request is too large. Try a smaller file or shorter text.';
  if (status === 429) {
    const seconds = Number(error.response.headers?.['retry-after']);
    if (Number.isFinite(seconds) && seconds > 0) {
      const wait = seconds >= 60 ? Math.ceil(seconds / 60) + ' min' : Math.ceil(seconds) + ' sec';
      return 'Too many requests. Try again in ' + wait + '.';
    }
    return 'Too many requests. Wait a moment and try again.';
  }
  if (status === 503) return 'This service is temporarily unavailable. Try again later.';
  if ([400, 403, 404, 409, 422].includes(status) && typeof error.response.data?.error === 'string') {
    return error.response.data.error;
  }
  if (error.code === 'ECONNABORTED') return 'The request took too long. Please try again.';
  if (!error.response && error.isAxiosError) return 'Could not reach Study Buddy. Check your connection and try again.';
  return fallback;
}

export default API;
