import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { authService } from '../services/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (userData: any) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProfile = async () => {
    try {
      const profile = await authService.getMe();
      setUser(profile);
    } catch (err) {
      localStorage.removeItem('assetflow_token');
      setUser(null);
    }
  };

  useEffect(() => {
    const initializeAuth = async () => {
      const token = localStorage.getItem('assetflow_token');
      if (token) {
        await fetchProfile();
      }
      setLoading(false);
    };
    initializeAuth();
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('username', email);
      formData.append('password', password);
      
      const data = await authService.login(formData);
      localStorage.setItem('assetflow_token', data.access_token);
      await fetchProfile();
    } catch (err) {
      setUser(null);
      localStorage.removeItem('assetflow_token');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signup = async (userData: any) => {
    await authService.signup(userData);
  };

  const logout = () => {
    localStorage.removeItem('assetflow_token');
    setUser(null);
  };

  const refreshUser = async () => {
    const token = localStorage.getItem('assetflow_token');
    if (token) {
      await fetchProfile();
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
