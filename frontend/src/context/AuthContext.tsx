import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEMO_USER_STORAGE_KEY, TOKEN_STORAGE_KEY } from '../api/axiosClient';
import { walletApi } from '../api/walletApi';
import type { UserProfile } from '../types/models';
import { useToast } from './ToastContext';

interface LoginOutcome {
  user?: UserProfile;
  totpRequired: boolean;
}

interface AuthContextValue {
  user: UserProfile | null;
  login: (username: string, password: string, totpCode?: string) => Promise<LoginOutcome>;
  logout: () => void;
  setSessionUser: (user: UserProfile, token?: string) => void;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): UserProfile | null {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const raw = localStorage.getItem(DEMO_USER_STORAGE_KEY);
    if (!token || !raw) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(DEMO_USER_STORAGE_KEY);
      return null;
    }
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => readStoredUser());
  const { showToast } = useToast();

  const persistUser = useCallback((nextUser: UserProfile | null) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(DEMO_USER_STORAGE_KEY);
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) return null;
    try {
      const profile = await walletApi.getMyProfile();
      persistUser(profile);
      return profile;
    } catch {
      return null;
    }
  }, [persistUser]);

  useEffect(() => {
    if (user) {
      void refreshProfile();
    }
  }, [refreshProfile]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(
    async (username: string, password: string, totpCode?: string): Promise<LoginOutcome> => {
      const auth = await walletApi.login(username, password, totpCode);
      if (auth.totpRequired || !auth.token || !auth.user) {
        return { totpRequired: true };
      }
      localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
      persistUser(auth.user);
      return { user: auth.user, totpRequired: false };
    },
    [persistUser]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    persistUser(null);
    showToast('Signed out', 'info');
  }, [persistUser, showToast]);

  const setSessionUser = useCallback(
    (profile: UserProfile, token?: string) => {
      if (token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
      persistUser(profile);
    },
    [persistUser]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        setSessionUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
