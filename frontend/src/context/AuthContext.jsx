import { createContext, useContext, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const login = async (email, password, tenantId = 'cleanpro') => {
    // Login se pehle tenant_id set karein taaki axios interceptor bhej sake
    localStorage.setItem('tenant_id', tenantId);

    const response = await api.post('auth/login/', { email, password });
    const { access, refresh } = response.data;

    // Backend se aane wala role extract karein (fallback: CUSTOMER)
    const role = response.data.role || response.data.user?.role || 'CUSTOMER';
    const userData = {
      email,
      role: role.toUpperCase(),
      tenantId,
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
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);