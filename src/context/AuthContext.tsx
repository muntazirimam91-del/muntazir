import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { AppUser, ParentItem, StudentItem, TeacherItem, UserRole } from '../types';

interface AuthMeResponse {
  user: AppUser;
  linkedTeacher: TeacherItem | null;
  linkedParent: ParentItem | null;
  linkedStudent: StudentItem | null;
  adminLists?: {
    teachers: TeacherItem[];
    parents: ParentItem[];
    students: StudentItem[];
  };
}

interface AuthContextValue {
  appUser: AppUser | null;
  profile: AuthMeResponse | null;
  loading: boolean;
  adminSetupRequired: boolean;
  authError: string | null;
  loginWithCredentials: (role: UserRole, identifier: string, password: string) => Promise<boolean>;
  setupFirstAdmin: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ adminSetupRequired: boolean }>('/api/auth/status')
      .then((res) => setAdminSetupRequired(Boolean(res.adminSetupRequired)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const fetchBackendProfile = useCallback(async () => {
    try {
      const data = await apiFetch<AuthMeResponse>('/api/auth/me', { requireAuth: true });
      setProfile(data);
      setAuthError(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load account profile');
      setProfile(null);
      setAuthToken(null);
    }
  }, []);

  const loginWithCredentials = useCallback(
    async (role: UserRole, identifier: string, password: string) => {
      setAuthError(null);
      try {
        const res = await apiFetch<{ token: string; user: AppUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ role, identifier: identifier.trim(), password }),
        });
        setAuthToken(res.token);
        await fetchBackendProfile();
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Invalid login credentials');
        return false;
      }
    },
    [fetchBackendProfile]
  );

  const setupFirstAdmin = useCallback(
    async (username: string, password: string) => {
      setAuthError(null);
      try {
        const res = await apiFetch<{ token: string; user: AppUser }>('/api/auth/setup-admin', {
          method: 'POST',
          body: JSON.stringify({ username: username.trim(), password }),
        });
        setAuthToken(res.token);
        setAdminSetupRequired(false);
        await fetchBackendProfile();
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to complete admin setup');
        return false;
      }
    },
    [fetchBackendProfile]
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        appUser: profile?.user ?? null,
        profile,
        loading,
        adminSetupRequired,
        authError,
        loginWithCredentials,
        setupFirstAdmin,
        logout,
        refreshProfile: fetchBackendProfile,
        clearAuthError,
      }}
    >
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
