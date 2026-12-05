import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiFetch } from '../lib/api';
import type { AppUser, ParentItem, StudentItem, TeacherItem } from '../types';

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
  firebaseUser: User | null;
  appUser: AppUser | null;
  profile: AuthMeResponse | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const fetchBackendProfile = useCallback(async () => {
    try {
      const data = await apiFetch<AuthMeResponse>('/api/auth/me', { requireAuth: true });
      setProfile(data);
      setAuthError(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load account profile');
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await fetchBackendProfile();
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [fetchBackendProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      await fetchBackendProfile();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      setAuthError(message);
      return false;
    }
  }, [fetchBackendProfile]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser: profile?.user ?? null,
        profile,
        loading,
        authError,
        signInWithGoogle,
        logout,
        refreshProfile: fetchBackendProfile,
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
