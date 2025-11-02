import React, { createContext, useState, useContext, ReactNode, useEffect, useCallback } from 'react';
import type { LocalUser } from '../types';
import { usersService, type RemoteUser } from '../services/usersService';

const SESSION_STORAGE_KEY = 'ea_studio_session';

interface AuthContextType {
  user: LocalUser | null;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Local helpers removed; user data managed via usersService (remote or local fallback)

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<LocalUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize: Ensure Super Admin exists (remote or local fallback) and restore session
  useEffect(() => {
    (async () => {
      try {
        // Ensure superadmin exists in the selected storage (GAS or local)
        await usersService.ensureSuperadmin('earengga', '262626');
      } catch {}

      // Check for a logged-in session
      const sessionUserJson = localStorage.getItem(SESSION_STORAGE_KEY);
      if (sessionUserJson) {
        const sessionUser: LocalUser = JSON.parse(sessionUserJson);
        try {
          const all = await usersService.listUsers();
          const current = all.find(u => u.id === sessionUser.id && u.status === 'active');
          if (current) {
            setUser(current as any);
          } else {
            localStorage.removeItem(SESSION_STORAGE_KEY);
          }
        } finally {
          setLoading(false);
        }
        return;
      }
      setLoading(false);
    })();
  }, []);

  const login = async (email: string, pass: string) => {
    let foundUser = await usersService.findUser(email);
    // If superadmin not found yet, try to seed and re-fetch once
    const input = email.trim().toLowerCase();
    if (!foundUser && (input === 'earengga')) {
      try { await usersService.ensureSuperadmin('earengga', '262626'); } catch {}
      foundUser = await usersService.findUser(email);
    }
    if (!foundUser || foundUser.password !== pass) {
      throw new Error("Email atau password salah.");
    }
    if (foundUser.status === 'pending') {
      throw new Error("Akun Anda sedang menunggu persetujuan Admin.");
    }
    if (foundUser.status !== 'active') {
      throw new Error("Akun Anda tidak aktif atau diblokir.");
    }
    setUser(foundUser as any);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(foundUser));
  };

  const register = async (email: string, pass: string) => {
    const existing = await usersService.findUser(email);
    if (existing) {
      throw new Error("Email ini sudah terdaftar.");
    }
    await usersService.createUser(email, pass, 'user', 'pending');
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  };

  const value = {
    user,
    login,
    register,
    logout,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
