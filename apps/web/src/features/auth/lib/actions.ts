"use server";

export interface AuthResult {
  error?: string;
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  void email;
  void password;
  return { error: "Sunucu bağlantısı henüz hazır değil. Yakında!" };
}

export async function signUp(email: string, password: string, displayName: string): Promise<AuthResult> {
  void email;
  void password;
  void displayName;
  return { error: "Sunucu bağlantısı henüz hazır değil. Yakında!" };
}

export async function signOut(): Promise<AuthResult> {
  return { error: "Sunucu bağlantısı henüz hazır değil. Yakında!" };
}
