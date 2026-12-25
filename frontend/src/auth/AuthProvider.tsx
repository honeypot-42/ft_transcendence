import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { AuthContext, type User } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<User>('/users/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    setUser(await api<User>('/users/me'));
  };

  const createAccount = async (username: string, email: string, password: string) => {
    await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
    await login(email, password);
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, createAccount, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
