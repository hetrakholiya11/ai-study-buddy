import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authEvents, getApiToken, requestError, setApiToken } from '../services/api';
import { authService } from '../services/authService';
import { readSessionToken, saveSessionToken, writePreference } from '../services/session';

const AuthContext = createContext(null);

function requireUser(data) {
  if (!data?.success || typeof data.user?.id !== 'string' || typeof data.user?.name !== 'string') {
    throw new Error('Study Buddy returned an invalid profile.');
  }
  return data.user;
}

export function AuthProvider({ children }) {
  const [savedToken, setSavedToken] = useState(readSessionToken);
  const [loading, setLoading] = useState(Boolean(savedToken));
  const [restoreError, setRestoreError] = useState('');
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [user, setUser] = useState(null);
  const current = useRef(null);
  const generation = useRef(0);
  const queue = useRef(Promise.resolve());

  const discardSession = useCallback(() => {
    generation.current += 1;
    current.current = null;
    queue.current = Promise.resolve();
    setApiToken('');
    saveSessionToken('');
    setSavedToken('');
    setUser(null);
    setLoading(false);
    setRestoreError('');
  }, []);

  useEffect(() => {
    writePreference('token', null);
    writePreference('user', null);
    authEvents.addEventListener('expired', discardSession);
    return () => authEvents.removeEventListener('expired', discardSession);
  }, [discardSession]);

  const logout = useCallback(async () => {
    const token = getApiToken();
    const initialGeneration = generation.current;
    if (token) {
      try {
        await authService.logout(token);
      } catch (error) {
        if (error.response?.status !== 401) throw error;
      }
    }
    if (generation.current === initialGeneration) discardSession();
  }, [discardSession]);

  useEffect(() => {
    if (!savedToken) return undefined;
    const controller = new AbortController();
    const initialGeneration = generation.current;
    setApiToken(savedToken);
    authService.getProfile(controller.signal).then((data) => {
      if (controller.signal.aborted || generation.current !== initialGeneration) return;
      current.current = requireUser(data);
      setUser(current.current);
      setLoading(false);
    }).catch((error) => {
      if (controller.signal.aborted || generation.current !== initialGeneration) return;
      setApiToken('');
      setRestoreError(requestError(error, 'Could not restore your session.'));
      setLoading(false);
    });
    return () => controller.abort();
  }, [savedToken, restoreAttempt]);

  async function authenticate(method, details) {
    const initialGeneration = generation.current;
    const data = await authService[method](details);
    if (initialGeneration !== generation.current) return;
    const profile = requireUser(data);
    if (typeof data.token !== 'string' || !data.token) throw new Error('Missing session token.');
    generation.current += 1;
    setSavedToken('');
    queue.current = Promise.resolve();
    current.current = profile;
    setApiToken(data.token);
    saveSessionToken(data.token);
    setUser(profile);
    setLoading(false);
    setRestoreError('');
  }

  const runProfileRequest = useCallback((request) => {
    const sessionGeneration = generation.current;
    const pending = queue.current.then(async () => {
      if (!current.current || sessionGeneration !== generation.current) return false;
      const data = await request(current.current);
      if (sessionGeneration !== generation.current) return false;
      current.current = requireUser(data);
      setUser(current.current);
      return true;
    });
    queue.current = pending.catch(() => {});
    return pending;
  }, []);

  const updateProfile = useCallback((details) => runProfileRequest(
    () => authService.updateProfile(details),
  ), [runProfileRequest]);
  const updateStats = useCallback((update) => runProfileRequest(
    (profile) => authService.updateStats(update(profile)),
  ), [runProfileRequest]);
  const refreshProfile = useCallback(() => runProfileRequest(
    () => authService.getProfile(),
  ), [runProfileRequest]);

  return (
    <AuthContext.Provider value={{
      user, loading, logout, discardSession, updateProfile, updateStats, refreshProfile, restoreError,
      retryRestore: () => {
        setRestoreError('');
        setLoading(true);
        setRestoreAttempt((attempt) => attempt + 1);
      },
      login: (email, password) => authenticate('login', { email, password }),
      register: (name, email, password) => authenticate('register', { name, email, password }),
    }}>
      {children}
    </AuthContext.Provider>
  );
}

// The hook and its provider share a private context.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
