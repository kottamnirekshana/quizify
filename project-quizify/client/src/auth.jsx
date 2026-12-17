import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem('quizify_token'))
      .finally(() => setLoading(false));
  }, []);

  const finish = (data) => {
    localStorage.setItem('quizify_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const login = async (email, password) =>
    finish(await api('/auth/login', { method: 'POST', body: { email, password } }));

  const register = async (form) => finish(await api('/auth/register', { method: 'POST', body: form }));

  const logout = () => {
    localStorage.removeItem('quizify_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const homeFor = (role) =>
  role === 'admin' ? '/admin' : role === 'host' ? '/host' : '/library';
