import type { AuthError } from '@supabase/supabase-js';
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { readSavedUser, supabase } from '@/lib/supabase';

import { messageFor } from './messages';

export type Account = { id: string; email: string };
export type Result = { ok: true } | { ok: false; code?: string; message: string };

type Auth = {
  loading: boolean;
  account: Account | null;
  signIn: (email: string, password: string) => Promise<Result>;
  signOut: () => Promise<void>;
  signUp: (email: string, password: string) => Promise<Result>;
  confirmSignUp: (email: string, code: string) => Promise<Result>;
  resendSignUpCode: (email: string) => Promise<Result>;
  requestPasswordReset: (email: string) => Promise<Result>;
  /** Signs in only after the new password is saved. Safe to call again if the password is refused. */
  resetPassword: (email: string, code: string, password: string) => Promise<Result>;
  cancelPasswordReset: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

const toResult = (error: AuthError | null): Result =>
  error ? { ok: false, code: error.code, message: messageFor(error) } : { ok: true };

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const [resetting, setResetting] = useState(false);
  const changed = useRef(false);
  const resetVerifiedFor = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // INITIAL_SESSION is null when the token expired and there is no network.
      if (event === 'INITIAL_SESSION') return;
      changed.current = true;
      setAccount(session ? { id: session.user.id, email: session.user.email ?? '' } : null);
    });

    readSavedUser()
      .catch(() => null)
      .then((saved) => {
        if (!active) return;
        if (!changed.current) setAccount(saved);
        setLoading(false);
      });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const follow = (state: string | null | undefined) =>
      state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh();
    follow(AppState.currentState);
    const subscription = AppState.addEventListener('change', follow);
    return () => {
      subscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  const value = useMemo<Auth>(
    () => ({
      loading,
      account: resetting ? null : account,
      signIn: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
        return toResult(error);
      },
      signOut: async () => {
        await supabase.auth.signOut({ scope: 'local' });
      },
      signUp: async (email, password) => {
        const { error } = await supabase.auth.signUp({ email: normalizeEmail(email), password });
        return toResult(error);
      },
      confirmSignUp: async (email, code) => {
        const { error } = await supabase.auth.verifyOtp({ email: normalizeEmail(email), token: code, type: 'email' });
        return toResult(error);
      },
      resendSignUpCode: async (email) => {
        const { error } = await supabase.auth.resend({ email: normalizeEmail(email), type: 'signup' });
        return toResult(error);
      },
      requestPasswordReset: async (email) => {
        const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email));
        return toResult(error);
      },
      resetPassword: async (email, code, password) => {
        const target = normalizeEmail(email);
        setResetting(true);
        if (resetVerifiedFor.current !== target) {
          const { error } = await supabase.auth.verifyOtp({ email: target, token: code, type: 'recovery' });
          if (error) {
            setResetting(false);
            return toResult(error);
          }
          resetVerifiedFor.current = target;
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) return toResult(error);
        resetVerifiedFor.current = null;
        setResetting(false);
        return { ok: true };
      },
      cancelPasswordReset: async () => {
        if (!resetVerifiedFor.current) return;
        resetVerifiedFor.current = null;
        await supabase.auth.signOut({ scope: 'local' });
        setResetting(false);
      },
    }),
    [loading, account, resetting],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
