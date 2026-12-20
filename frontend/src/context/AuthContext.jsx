import { useEffect, useState } from 'react';
import api from '../api/axios';
import AuthContext from './contextValue';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved && localStorage.getItem('access_token') ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const clearExpiredUser = () => {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      setUser(null);
    };
    window.addEventListener('serveadda:auth-expired', clearExpiredUser);
    return () => window.removeEventListener('serveadda:auth-expired', clearExpiredUser);
  }, []);

  const login = async (email, password, tenantId = 'cleanpro') => {
    const cleanTenant = (tenantId || 'cleanpro').trim().toLowerCase();
    localStorage.setItem('tenant_id', cleanTenant);
    localStorage.setItem('tenant_slug', cleanTenant);

    const response = await api.post('auth/login/', { email, password });
    const { access, refresh } = response.data;

    const role = (response.data.role || response.data.user?.role || 'CUSTOMER').toUpperCase();
    const resolvedSlug = response.data.tenant_slug || cleanTenant;
    const fullName = response.data.full_name || email.split('@')[0];

    localStorage.setItem('tenant_id', resolvedSlug);
    localStorage.setItem('tenant_slug', resolvedSlug);

    const userData = {
      email: response.data.email || email,
      username: fullName,
      full_name: fullName,
      role,
      tenantId: resolvedSlug,
    };

    localStorage.setItem('access_token', access);
    if (refresh) localStorage.setItem('refresh_token', refresh);
    localStorage.setItem('user', JSON.stringify(userData));

    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    localStorage.removeItem('tenant_id');
    localStorage.removeItem('tenant_slug');
    localStorage.removeItem('tenant_id');
    localStorage.removeItem('tenant_slug');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

