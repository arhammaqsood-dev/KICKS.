import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, setUnauthorizedHandler } from '../services/api.ts';
import type { User } from '../types/index.ts';

export interface ProfileUpdatePayload {
  name: string;
  avatarUrl: string;
  bio: string;
  phone: string;
  defaultAddress: string;
  city: string;
  postalCode: string;
  preferredSize: string;
}

export interface AuthenticatedResetResponse {
  ok: boolean;
  deliveryMode: 'smtp' | 'preview';
  email: string;
  memberId: number;
  previewToken?: string;
  message: string;
}

export interface AccountVerifyRequestResponse {
  ok: boolean;
  alreadyVerified?: boolean;
  deliveryMode: 'smtp' | 'preview';
  email: string;
  memberId: number;
  previewCode?: string;
  message: string;
}

export interface ForgotPasswordResponse {
  ok: boolean;
  smtpConfigured: boolean;
  message: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  tokenExpiresAt: number | null;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  isAuthenticated: boolean;
  isVerified: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, phone: string, city: string, password: string) => Promise<User>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<User>;
  requestAccountVerification: () => Promise<AccountVerifyRequestResponse>;
  confirmAccountVerification: (code: string) => Promise<User>;
  requestAuthenticatedPasswordReset: () => Promise<AuthenticatedResetResponse>;
  requestForgotPassword: (identifier: string) => Promise<ForgotPasswordResponse>;
  resetPasswordWithToken: (identifier: string, resetToken: string, newPassword: string) => Promise<User>;
  claimAdmin: (name: string, email: string, password: string) => Promise<User>;
  adminLogin: (email: string, password: string) => Promise<User>;
  loginWithAdminPasscode: (passcode: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function parseJwtExpiryMs(jwtToken: string | null): number | null {
  if (!jwtToken) return null;
  try {
    const parts = jwtToken.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof decoded.exp === 'number' ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // 1-hour JWT token is kept strictly in React memory for security
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const tokenExpiresAt = useMemo(() => parseJwtExpiryMs(token), [token]);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const expireSession = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionNotice('Your 1-hour session token has expired. Please sign in again.');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      expireSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [expireSession]);

  useEffect(() => {
    if (!token || !tokenExpiresAt) return;
    const msRemaining = tokenExpiresAt - Date.now();
    if (msRemaining <= 0) {
      expireSession();
      return;
    }
    const timer = window.setTimeout(() => {
      expireSession();
    }, msRemaining);
    return () => window.clearTimeout(timer);
  }, [token, tokenExpiresAt, expireSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setSessionNotice(null);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (name: string, email: string, phone: string, city: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, phone, city, password }),
    });
    setSessionNotice(null);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const updateProfile = useCallback(
    async (payload: ProfileUpdatePayload) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiRequest<{ token?: string; user: User }>(
        '/api/auth/profile',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        token,
      );
      if (res.token) {
        setToken(res.token);
      }
      setUser(res.user);
      return res.user;
    },
    [token],
  );

  const requestAccountVerification = useCallback(async () => {
    if (!token) throw new Error('Please sign in first.');
    return apiRequest<AccountVerifyRequestResponse>(
      '/api/auth/verify/request',
      {
        method: 'POST',
      },
      token,
    );
  }, [token]);

  const confirmAccountVerification = useCallback(
    async (code: string) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiRequest<{ ok: boolean; token: string; user: User; message: string }>(
        '/api/auth/verify/confirm',
        {
          method: 'POST',
          body: JSON.stringify({ code }),
        },
        token,
      );
      setToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [token],
  );

  const requestAuthenticatedPasswordReset = useCallback(async () => {
    if (!token) throw new Error('Please sign in first.');
    return apiRequest<AuthenticatedResetResponse>(
      '/api/auth/me/request-password-reset',
      {
        method: 'POST',
      },
      token,
    );
  }, [token]);

  const requestForgotPassword = useCallback(async (identifier: string) => {
    return apiRequest<ForgotPasswordResponse>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    });
  }, []);

  const resetPasswordWithToken = useCallback(
    async (identifier: string, resetToken: string, newPassword: string) => {
      const res = await apiRequest<{ ok: boolean; token: string; user: User; message: string }>(
        '/api/auth/reset-password',
        {
          method: 'POST',
          body: JSON.stringify({ identifier, token: resetToken, newPassword }),
        },
      );
      setSessionNotice(null);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const claimAdmin = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setSessionNotice(null);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const adminLogin = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setSessionNotice(null);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const loginWithAdminPasscode = useCallback(async (passcode: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/admin-passcode', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    setSessionNotice(null);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        tokenExpiresAt,
        sessionNotice,
        clearSessionNotice,
        isAuthenticated: Boolean(token && user),
        isVerified: Boolean(user?.isVerified || user?.role === 'admin'),
        isAdmin: user?.role === 'admin',
        login,
        register,
        updateProfile,
        requestAccountVerification,
        confirmAccountVerification,
        requestAuthenticatedPasswordReset,
        requestForgotPassword,
        resetPasswordWithToken,
        claimAdmin,
        adminLogin,
        loginWithAdminPasscode,
        logout,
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
