import React, { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export type UserRole = 'customer' | 'barista' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  username: string | null;
  role: UserRole;
  phone: string | null;
  isVip: boolean;
  birthMonth: number | null;
  birthDay: number | null;
}


interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, pass: string) => Promise<{ error: Error | null }>;
  signUp: (
    email: string,
    pass: string,
    fullName: string,
    username: string,
  ) => Promise<{ error: Error | null; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  sendResetCode: (email: string) => Promise<{ error: Error | null }>;
  resetPassword: (
    email: string,
    code: string,
    newPassword: string,
  ) => Promise<{ error: Error | null }>;
  updateProfile: (input: {
    fullName: string;
    username: string;
    phone: string;
    birthMonth?: number | null;
    birthDay?: number | null;
  }) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

// Role comes from the database only. If the row is missing, fall back to the least-privileged role.
async function fetchProfile(user: User): Promise<UserProfile> {
  const email = user.email ?? '';
  const { data, error } = await supabase
    .schema('sweetbrew')
    .from('profiles')
    .select('id, email, full_name, username, role, phone, is_vip, birth_month, birth_day')
    .eq('id', user.id)
    .maybeSingle();

  if (error) console.warn('fetchProfile failed:', error.message);

  return {
    id: user.id,
    email: data?.email ?? email,
    fullName: data?.full_name || email.split('@')[0],
    username: data?.username ?? null,
    role: (data?.role as UserRole) ?? 'customer',
    phone: data?.phone ?? null,
    isVip: data?.is_vip ?? false,
    birthMonth: data?.birth_month ?? null,
    birthDay: data?.birth_day ?? null,
  };
}

// Turns raw Postgres errors into something a customer can act on.
function friendlyProfileError(message: string): string {
  if (message.includes('check_no_profanity')) {
    return "That username isn't allowed. Try a different one.";
  }
  if (message.includes('profiles_birthday_valid')) {
    return 'Enter a real birthday, like month 3 and day 14.';
  }
  if (message.includes('profiles_phone_format')) {
    return 'Enter a valid PH mobile number, like 09171234567.';
  }
  return "Couldn't save your changes. Check your connection and try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session: initial } }) => {
      setSession(initial);
      setUser(initial?.user ?? null);
      if (initial?.user) setProfile(await fetchProfile(initial.user));
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setUser(next?.user ?? null);
      if (!next?.user) {
        setProfile(null);
        return;
      }
      // Don't await Supabase calls inside this callback (it can deadlock); defer instead.
      setTimeout(async () => setProfile(await fetchProfile(next.user)), 0);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ?? null };
  };

  // The profile row is created by the database trigger. Role is never sent from the client.
  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    username: string,
  ) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, username } },
    });
    if (error) return { error };
    return { error: null, needsConfirmation: !data.session };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  const sendResetCode = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    return { error: error ?? null };
  };

  const resetPassword = async (email: string, code: string, newPassword: string) => {
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: 'recovery',
    });
    if (verifyError) return { error: verifyError };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error ?? null };
  };

  const updateProfile = async (input: {
    fullName: string;
    username: string;
    phone: string;
    birthMonth?: number | null;
    birthDay?: number | null;
  }) => {
    if (!user) return { error: 'You are signed out.' };
    const { error } = await supabase.schema('sweetbrew').rpc('update_my_profile', {
      p_full_name: input.fullName,
      p_username: input.username,
      p_phone: input.phone,
      p_birth_month: input.birthMonth ?? null,
      p_birth_day: input.birthDay ?? null,
    });
    if (error) return { error: friendlyProfileError(error.message) };
    setProfile(await fetchProfile(user)); // header and profile screen update together
    return { error: null };
  };

  return (
    <AuthContext.Provider
value={{ session, user, profile, loading, signIn, signUp, signOut, sendResetCode, resetPassword, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}