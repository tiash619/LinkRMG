import React, { createContext, useContext, useState, useEffect } from 'react';
import { AccountStatus, AuditLog, UserProfile, UserRole } from '../types';
import { StorageRepository } from '../lib/storage';
import { ApiClient } from '../lib/api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface AuthResult {
  ok: boolean;
  user?: UserProfile;
  error?: string;
}

const DESIGNATED_ADMIN_EMAILS = new Set(['rokyislam2001@gmail.com', 'mtiash6@gmail.com']);

export interface RegisterPayload extends Partial<UserProfile> {
  password?: string;
}

export interface UpdateProfileResult extends AuthResult {
  auditLog?: AuditLog | null;
}

interface AuthContextType {
  currentUser: UserProfile | null;
  profiles: UserProfile[];
  role: UserRole;
  isAuthenticated: boolean;
  login: (email: string, password?: string) => Promise<AuthResult>;
  register: (profileData: RegisterPayload) => Promise<AuthResult>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  updateUserProfile: (
    profileId: string,
    updates: { role?: UserRole; accountStatus?: AccountStatus }
  ) => Promise<UpdateProfileResult>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const CURRENT_USER_KEY = 'loomatrix_active_user_v1';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profiles, setProfiles] = useState<UserProfile[]>(() => StorageRepository.getProfiles());
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(CURRENT_USER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UserProfile;
        if (parsed?.id === 'user-admin-1' || parsed?.email?.toLowerCase() === 'admin@linkrmg.com') {
          localStorage.removeItem(CURRENT_USER_KEY);
        } else {
          return parsed;
        }
      }
      const cachedProfiles = StorageRepository.getProfiles();
      return (
        cachedProfiles.find((p) => p.role === 'buyer') ||
        cachedProfiles.find((p) => p.role !== 'admin') ||
        null
      );
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let active = true;
    ApiClient.getProfiles()
      .then((dbProfiles) => {
        if (!active || dbProfiles.length === 0) return;
        const cleaned = dbProfiles.filter(
          (p) => p.id !== 'user-admin-1' && p.email.toLowerCase() !== 'admin@linkrmg.com'
        );
        setProfiles(cleaned);
        StorageRepository.saveProfiles(cleaned);
        setCurrentUser((prev) => {
          if (!prev) return null;
          if (prev.id === 'user-admin-1' || prev.email.toLowerCase() === 'admin@linkrmg.com') {
            return null;
          }
          return cleaned.find((p) => p.id === prev.id || p.email === prev.email) || prev;
        });
      })
      .catch(() => {
        // Offline / Vite-only fallback uses localStorage cache
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(CURRENT_USER_KEY);
    }
  }, [currentUser]);

  const login = async (email: string, password?: string): Promise<AuthResult> => {
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const user = await ApiClient.login({ email: normalizedEmail, password });
      const updated = [...profiles.filter((p) => p.id !== user.id), user];
      setProfiles(updated);
      StorageRepository.saveProfiles(updated);
      setCurrentUser(user);
      return { ok: true, user };
    } catch (err: any) {
      if (typeof err?.status === 'number') {
        return { ok: false, error: err.message || 'Invalid email or password.' };
      }

      if (isSupabaseConfigured) {
        if (!password) {
          return { ok: false, error: 'Password is required to sign in.' };
        }
        const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (authErr || !authData.user) {
          return { ok: false, error: authErr?.message || 'Invalid email or password.' };
        }
        const { data: profRow } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authData.user.id)
          .maybeSingle();

        const isDesignatedAdmin = DESIGNATED_ADMIN_EMAILS.has(normalizedEmail);
        const sbUser: UserProfile = {
          id: authData.user.id,
          email: normalizedEmail,
          fullName:
            profRow?.full_name ||
            (authData.user.user_metadata?.full_name as string) ||
            normalizedEmail.split('@')[0],
          role: isDesignatedAdmin ? 'admin' : ((profRow?.role as UserRole) || 'buyer'),
          companyName: profRow?.company_name ?? undefined,
          phone: profRow?.phone ?? undefined,
          accountStatus: (profRow?.account_status as AccountStatus) || 'active',
          avatarUrl: profRow?.avatar_url ?? undefined,
          createdAt: profRow?.created_at || authData.user.created_at || new Date().toISOString(),
        };
        if (sbUser.accountStatus === 'suspended') {
          await supabase.auth.signOut().catch(() => {});
          return { ok: false, error: 'Your account has been suspended by an administrator.' };
        }
        const updated = [...profiles.filter((p) => p.id !== sbUser.id && p.email.toLowerCase() !== normalizedEmail), sbUser];
        setProfiles(updated);
        StorageRepository.saveProfiles(updated);
        setCurrentUser(sbUser);
        return { ok: true, user: sbUser };
      }

      // Network / offline fallback (never permits unauthenticated admin login)
      const cached = StorageRepository.getProfiles();
      const found = cached.find((p) => p.email.toLowerCase() === normalizedEmail);
      if (found) {
        if (found.role === 'admin' || DESIGNATED_ADMIN_EMAILS.has(normalizedEmail)) {
          return {
            ok: false,
            error:
              'Administrator sign-in requires the LinkRMG backend server (npm run dev / npm run server) or Supabase Auth to verify your password.',
          };
        }
        if (found.accountStatus === 'suspended') {
          return { ok: false, error: 'Your account has been suspended by an administrator.' };
        }
        setCurrentUser(found);
        return { ok: true, user: found };
      }
      return { ok: false, error: 'No account found for that email. Please sign up first.' };
    }
  };

  const register = async (profileData: RegisterPayload): Promise<AuthResult> => {
    const email = (profileData.email || '').trim().toLowerCase();
    const fullName = (profileData.fullName || '').trim();
    const password = profileData.password || '';
    const requestedRole = profileData.role || 'buyer';
    const role: UserRole = requestedRole === 'admin' ? 'buyer' : requestedRole;

    try {
      const saved = await ApiClient.signup({
        fullName,
        email,
        password,
        role,
        companyName: profileData.companyName,
        phone: profileData.phone,
      });
      const updated = [...profiles.filter((p) => p.id !== saved.id), saved];
      setProfiles(updated);
      StorageRepository.saveProfiles(updated);
      setCurrentUser(saved);
      return { ok: true, user: saved };
    } catch (err: any) {
      if (typeof err?.status === 'number') {
        return { ok: false, error: err.message || 'Unable to create account.' };
      }

      // Network / offline fallback
      const cached = StorageRepository.getProfiles();
      if (cached.some((p) => p.email.toLowerCase() === email)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      const newProfile: UserProfile = {
        id: `user-${Date.now()}`,
        email: email || 'user@example.com',
        fullName: fullName || 'Registered User',
        role,
        companyName: profileData.companyName || '',
        phone: profileData.phone || '',
        accountStatus: 'active',
        createdAt: new Date().toISOString(),
        avatarUrl: profileData.avatarUrl,
      };
      const updated = [...cached, newProfile];
      setProfiles(updated);
      StorageRepository.saveProfiles(updated);
      setCurrentUser(newProfile);
      return { ok: true, user: newProfile };
    }
  };

  const logout = () => {
    setCurrentUser(null);
    if (isSupabaseConfigured) {
      supabase.auth.signOut().catch(() => {});
    }
  };

  const switchRole = (newRole: UserRole) => {
    // Demo persona switching is strictly restricted to non-admin roles
    if (newRole === 'admin') {
      return;
    }

    const match = profiles.find((p) => p.role === newRole);
    if (match) {
      setCurrentUser(match);
      return;
    }

    const dummy: UserProfile = {
      id: `user-${newRole}-${Date.now()}`,
      email: `${newRole}@linkrmg.com`,
      fullName: `${newRole.toUpperCase()} Account`,
      role: newRole,
      accountStatus: 'active',
      createdAt: new Date().toISOString(),
    };

    const updated = [...profiles, dummy];
    setProfiles(updated);
    StorageRepository.saveProfiles(updated);
    setCurrentUser(dummy);

    ApiClient.upsertProfile(dummy).catch(() => {});
  };

  const updateUserProfile = async (
    profileId: string,
    updates: { role?: UserRole; accountStatus?: AccountStatus }
  ): Promise<UpdateProfileResult> => {
    const actor = { id: currentUser?.id || '', fullName: currentUser?.fullName || 'Administrator' };
    try {
      const { profile, auditLog } = await ApiClient.updateProfileAdmin(profileId, updates, actor);
      const updated = profiles.map((p) => (p.id === profileId ? profile : p));
      setProfiles(updated);
      StorageRepository.saveProfiles(updated);
      if (currentUser?.id === profileId) {
        setCurrentUser(profile);
      }
      return { ok: true, auditLog };
    } catch (err: any) {
      if (typeof err?.status === 'number') {
        return { ok: false, error: err.message || 'Unable to update user profile.' };
      }

      // Offline fallback
      const target = profiles.find((p) => p.id === profileId);
      if (!target) return { ok: false, error: 'User profile not found.' };
      const updatedProfile: UserProfile = {
        ...target,
        role: updates.role ?? target.role,
        accountStatus: updates.accountStatus ?? target.accountStatus,
      };
      const updated = profiles.map((p) => (p.id === profileId ? updatedProfile : p));
      setProfiles(updated);
      StorageRepository.saveProfiles(updated);
      if (currentUser?.id === profileId) {
        setCurrentUser(updatedProfile);
      }
      const fallbackLog = StorageRepository.addAuditLog({
        actorId: actor.id,
        actorName: actor.fullName,
        action: `User Account Updated (${target.fullName})`,
        entityType: 'user',
        entityId: profileId,
        details: `${target.email} updated.`,
      });
      return { ok: true, auditLog: fallbackLog };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        profiles,
        role: currentUser?.role || 'buyer',
        isAuthenticated: !!currentUser,
        login,
        register,
        logout,
        switchRole,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
