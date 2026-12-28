import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../api/client.js';

// The one place that knows who is signed in. The role always comes from the
// user the API returned, never from the address or from a control on a screen.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'loading': a kept token is being turned back into a user; 'error': that failed
  // for a reason other than an unknown token; 'ready': we know who (or nobody) is signed in.
  const [status, setStatus] = useState(tokenStore.get() ? 'loading' : 'ready');
  const [attempt, setAttempt] = useState(0);
  const [expired, setExpired] = useState(false); // a 401 came while signed in: tell the sign-in page why

  useEffect(() => {
    if (!tokenStore.get()) {
      setStatus('ready');
      return undefined;
    }
    let live = true;
    setStatus('loading');
    api('/api/auth/me')
      .then((r) => {
        if (!live) return;
        setUser(r.user);
        setStatus('ready');
      })
      .catch((e) => {
        if (!live) return;
        if (e.status === 401) {
          tokenStore.clear();
          setUser(null);
          setStatus('ready');
        } else {
          setStatus('error');
        }
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const login = useCallback(async (email, password) => {
    const r = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    tokenStore.set(r.token);
    setExpired(false);
    setUser(r.user);
    setStatus('ready');
    return r.user;
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  // A 401 from any request means the token is no longer good: sign out.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      setExpired(true);
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo(
    () => ({ user, status, expired, login, logout, retry }),
    [user, status, expired, login, logout, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
