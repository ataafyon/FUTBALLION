"use server";

import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { authErrorMessage, signInErrorMessage } from "./errors";
import { getMembership } from "./membership";
import {
  loginEmail, normalizeUsername, usernameToEmail, validateSignIn, validateSignUp,
  type FieldErrors, type SignUpValues,
} from "./validation";

export interface AuthResult {
  error?: string;
  fields?: FieldErrors;
  destination?: "/kulup" | "/kulup-kur" | "/onay-bekleniyor" | "/yonetim/uyeler";
}

const unavailable = "Sunucu bağlantısı henüz hazır değil.";

export async function signIn(username: string, password: string): Promise<AuthResult> {
  const fields = validateSignIn({ username, password });
  if (Object.keys(fields).length) return { fields };
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: unavailable };

  const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail(username), password });
  if (error) return { error: signInErrorMessage(error) };
  if (!data.user) return { error: "Kullanıcı adı veya şifre hatalı." };
  const membership = await getMembership(supabase, data.user.id);
  if (membership?.approval_status !== "approved") {
    await supabase.auth.signOut({ scope: "local" });
    if (!membership) return { error: "Üyelik durumu kontrol edilemedi. Lütfen tekrar dene." };
    return { error: membership.approval_status === "rejected"
      ? "Üyelik başvurun onaylanmadı."
      : "Üyeliğin henüz onaylanmadı." };
  }

  // Yönetici hesabı oyun oynamaz (kulübü yoktur); doğrudan üyelik başvurularına gider.
  if (membership.is_admin) return { destination: "/yonetim/uyeler" };

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id").eq("manager_id", data.user.id).limit(1).maybeSingle();
  return { destination: club || clubError ? "/kulup" : "/kulup-kur" };
}

export async function signUp(values: SignUpValues): Promise<AuthResult> {
  const fields = validateSignUp(values);
  if (Object.keys(fields).length) return { fields };
  if (!supabaseEnv) return { error: unavailable };

  // Kayıt sırasında verilen oturum tarayıcıya yazılmaz.
  const supabase = createClient(supabaseEnv.url, supabaseEnv.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const username = normalizeUsername(values.username);
  // Eski üyelere verilen kullanıcı adları e-postayla eşleşmez; GoTrue bunu genel hata olarak döndürür.
  const { data: available } = await supabase.rpc("username_available", { p_username: username });
  if (available === false) return { fields: { username: "Bu kullanıcı adı kullanılıyor." } };
  const { data, error } = await supabase.auth.signUp({
    email: usernameToEmail(username),
    password: values.password,
    options: { data: { username } },
  });
  if (error?.code === "user_already_exists" || error?.code === "email_exists" || data.user?.identities?.length === 0) {
    return { fields: { username: "Bu kullanıcı adı kullanılıyor." } };
  }
  if (error?.code === "email_address_invalid") return { fields: { username: "Bu kullanıcı adı kullanılamaz." } };
  if (error) return { error: authErrorMessage(error.code) };
  if (data.session) await supabase.auth.signOut({ scope: "local" });
  return { destination: "/onay-bekleniyor" };
}

export async function signOut(): Promise<AuthResult> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: unavailable };

  const { error } = await supabase.auth.signOut({ scope: "local" });
  return error ? { error: authErrorMessage(error.code) } : {};
}
