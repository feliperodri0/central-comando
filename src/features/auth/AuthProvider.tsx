import { isAuthRetryableFetchError, type AuthError, type SupabaseClient } from '@supabase/supabase-js';
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { createCodeClient, forgetSession, readSavedUser, supabase } from '@/lib/supabase';

import { messageFor } from './messages';

export type Account = { id: string; email: string };
export type Result = { ok: true } | { ok: false; code?: string; message: string };
type CodeType = 'email' | 'recovery';
type Verified = {
  email: string;
  type: CodeType;
  client: SupabaseClient;
  savedPassword?: string;
  /** Sent without a reply, so the server may or may not have saved it. */
  unansweredPassword?: string;
};
type SignUp = { email: string; password: string; notice?: string };

type Auth = {
  loading: boolean;
  account: Account | null;
  /** The sign-up waiting for its e-mailed code. Kept only in memory. */
  pendingSignUp: SignUp | null;
  signIn: (email: string, password: string) => Promise<Result>;
  signOut: () => Promise<void>;
  signUp: (email: string, password: string) => Promise<Result>;
  confirmSignUp: (code: string) => Promise<Result>;
  resendSignUpCode: () => Promise<Result>;
  requestPasswordReset: (email: string) => Promise<Result>;
  /** Signs in only after the new password is saved. Safe to call again if the password is refused. */
  resetPassword: (email: string, code: string, password: string) => Promise<Result>;
  /** Abandons a code check, even one still running. */
  cancelCode: () => void;
};

const AuthContext = createContext<Auth | null>(null);

const CANCELLED: Result = { ok: false, code: 'cancelled', message: '' };

const toResult = (error: AuthError | null): Result =>
  error ? { ok: false, code: error.code, message: messageFor(error) } : { ok: true };

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const [pendingSignUp, setPendingSignUp] = useState<SignUp | null>(null);
  const changed = useRef(false);
  const attempt = useRef(0);
  const verified = useRef<Verified | null>(null);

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

  const value = useMemo<Auth>(() => {
    const cancelCode = () => {
      attempt.current += 1;
      verified.current = null;
    };

    const enter = async (email: string, password: string) =>
      toResult((await supabase.auth.signInWithPassword({ email, password })).error);

    /** Checks the code away from the saved session, saves the password and only then signs in. */
    const enterWithCode = async (type: CodeType, email: string, code: string, password: string): Promise<Result> => {
      const current = ++attempt.current;
      const cancelled = () => attempt.current !== current;

      let step = verified.current;
      if (step?.email !== email || step.type !== type) {
        const client = createCodeClient();
        const { error } = await client.auth.verifyOtp({ email, token: code, type });
        // A confirmed sign-up must never keep a password someone else chose, even if the person leaves now.
        if (cancelled() && !error && type === 'email') await client.auth.updateUser({ password });
        if (cancelled()) return CANCELLED;
        if (error) return toResult(error);
        step = { email, type, client };
        verified.current = step;
      }

      if (step.savedPassword !== password) {
        const { error } = await step.client.auth.updateUser({ password });
        if (cancelled()) return CANCELLED;
        // The server checks strength before sameness. Sign-up blocks weak passwords, so one here is from an older account.
        const alreadySaved =
          (error?.code === 'same_password' && (type === 'email' || step.unansweredPassword === password)) ||
          (error?.code === 'weak_password' && type === 'email');
        if (error && !alreadySaved) {
          step.unansweredPassword = isAuthRetryableFetchError(error) ? password : undefined;
          return toResult(error);
        }
        step.savedPassword = password;
      }

      const result = await enter(email, password);
      if (result.ok) {
        verified.current = null;
        setPendingSignUp(null);
      }
      return result;
    };

    return {
      loading,
      account,
      pendingSignUp,
      cancelCode,
      signIn: async (email, password) => {
        const target = normalizeEmail(email);
        const result = await enter(target, password);
        if (!result.ok && result.code === 'email_not_confirmed') {
          const resent = toResult((await supabase.auth.resend({ email: target, type: 'signup' })).error);
          setPendingSignUp({ email: target, password, notice: resent.ok ? undefined : resent.message });
        }
        return result;
      },
      signOut: async () => {
        await forgetSession();
        changed.current = true;
        setAccount(null);
      },
      signUp: async (email, password) => {
        const target = normalizeEmail(email);
        cancelCode();
        const { error } = await supabase.auth.signUp({ email: target, password });
        if (!error) setPendingSignUp({ email: target, password });
        return toResult(error);
      },
      confirmSignUp: async (code) =>
        pendingSignUp ? enterWithCode('email', pendingSignUp.email, code, pendingSignUp.password) : CANCELLED,
      resendSignUpCode: async () => {
        if (!pendingSignUp) return CANCELLED;
        const { email, password } = pendingSignUp;
        // The server sends no code to a confirmed account. All that is left is to finish signing in.
        if (verified.current?.type === 'email' && verified.current.email === email) {
          return enterWithCode('email', email, '', password);
        }
        cancelCode();
        return toResult((await supabase.auth.resend({ email, type: 'signup' })).error);
      },
      requestPasswordReset: async (email) => {
        cancelCode();
        return toResult((await supabase.auth.resetPasswordForEmail(normalizeEmail(email))).error);
      },
      resetPassword: (email, code, password) => enterWithCode('recovery', normalizeEmail(email), code, password),
    };
  }, [loading, account, pendingSignUp]);

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
