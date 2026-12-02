const sessionKey = 'studybuddy.session';

export function readPreference(key, fallback = '') {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}

export function writePreference(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* Preferences are optional when storage is blocked. */ }
}

export function readSessionToken() {
  try { return sessionStorage.getItem(sessionKey) || ''; } catch { return ''; }
}

export function saveSessionToken(token) {
  try {
    if (token) sessionStorage.setItem(sessionKey, token);
    else sessionStorage.removeItem(sessionKey);
  } catch { /* The active session still works in memory. */ }
}
