import { createContext, useContext, useEffect, useState } from 'react';
import { authApi, clearStoredSession, getStoredToken, orgApi, setStoredSession } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('intellisupport_user');
    return raw ? JSON.parse(raw) : null;
  });
  const [organization, setOrganization] = useState(() => {
    const raw = localStorage.getItem('intellisupport_org');
    return raw ? JSON.parse(raw) : null;
  });
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    orgApi
      .getMe()
      .then((data) => {
        setOrganization(data.organization);
        setUser((prev) => ({
          ...(prev || {}),
          id: data.membership.user_id,
          email: data.membership.email,
          name: data.membership.name,
          role: data.membership.role,
        }));
      })
      .catch(() => {
        clearStoredSession();
        setUser(null);
        setOrganization(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(credentials) {
    const data = await authApi.login(credentials);
    setStoredSession(data);
    setUser(data.user);
    setOrganization(data.organization);
    return data;
  }

  async function register(payload) {
    const data = await authApi.register(payload);
    setStoredSession(data);
    setUser(data.user);
    setOrganization(data.organization);
    return data;
  }

  async function logout() {
    const refreshToken = localStorage.getItem('intellisupport_refresh_token');
    try {
      await authApi.logout(refreshToken);
    } catch {
      // Ignore logout errors if token already expired
    }
    clearStoredSession();
    setUser(null);
    setOrganization(null);
  }

  return (
    <AuthContext.Provider value={{ user, organization, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
