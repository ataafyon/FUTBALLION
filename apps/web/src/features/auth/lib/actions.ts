"use server";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { recordFairplaySession } from "./fairplay-session";
import { authErrorMessage } from "./errors";
import { validateSignIn, validateSignUp } from "./validation";

export interface AuthResult {
  error?: string;
  message?: string;
}

const unavailable = "Sunucu bağlantısı henüz hazır değil. Yakında!";

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: unavailable };

  const { email: emailError, password: passwordError } = validateSignIn({ email, password });
  if (emailError || passwordError) return { error: emailError ?? passwordError };

  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { error: authErrorMessage(error.code) };
  await recordFairplaySession(data.user.id).catch(() => null);
  return {};
}

export async function signUp(email: string, password: string, displayName: string): Promise<AuthResult> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: unavailable };

  const errors = validateSignUp({ email, password, displayName, confirmPassword: password });
  const validationError = errors.displayName ?? errors.email ?? errors.password;
  if (validationError) return { error: validationError };

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: displayName.trim() } },
  });
  if (error) return { error: authErrorMessage(error.code) };
  if (data.user && data.session) await recordFairplaySession(data.user.id).catch(() => null);
  if (!data.session) {
    return { message: "Giriş yapmak için e-posta adresini gelen kutundaki bağlantıdan doğrula." };
  }
  return {};
}

export async function signOut(): Promise<AuthResult> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: unavailable };

  const { error } = await supabase.auth.signOut({ scope: "local" });
  return error ? { error: authErrorMessage(error.code) } : {};
}
