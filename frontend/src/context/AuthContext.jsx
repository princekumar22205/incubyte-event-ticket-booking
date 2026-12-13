import { useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient';
import { AuthContext } from './authContextInstance';

const parseJwtPayload = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(window.atob(base64));
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch {
        localStorage.removeItem('user');
      }
    }
    const savedToken = localStorage.getItem('token');
    return savedToken ? parseJwtPayload(savedToken) : null;
  });

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email, password) => {
    const { data } = await axiosClient.post('/auth/login', { email, password });
    const decoded = parseJwtPayload(data.token);
    const resolvedUser = data.user || {
      id: decoded?.id,
      role: decoded?.role || 'user',
      email,
    };

    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(resolvedUser));
    setToken(data.token);
    setUser(resolvedUser);
    return resolvedUser;
  };

  const register = async (payload) => {
    const { data } = await axiosClient.post('/auth/register', payload);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
