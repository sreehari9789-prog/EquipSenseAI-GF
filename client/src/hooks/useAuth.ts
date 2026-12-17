import { useAppStore } from '../lib/store.js';
import { api } from '../lib/api.js';

export function useAuth() {
  const { token, user, setAuth, logout } = useAppStore();

  const loginDemo = async (demoRole: 'technician' | 'supervisor' | 'admin') => {
    const res = await api.login({ demoRole });
    setAuth(res.token, res.user);
    return res.user;
  };

  const loginCredentials = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setAuth(res.token, res.user);
    return res.user;
  };

  return {
    token,
    user,
    isAuthenticated: Boolean(token && user),
    loginDemo,
    loginCredentials,
    logout,
  };
}
