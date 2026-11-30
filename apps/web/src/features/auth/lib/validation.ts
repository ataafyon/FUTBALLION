export interface SignInValues {
  username: string;
  password: string;
}

export interface SignUpValues extends SignInValues {
  confirmPassword: string;
}

export type FieldErrors = Partial<Record<keyof SignUpValues, string>>;
const reservedNames = new Set(["admin", "administrator", "yonetici", "futballion", "destek", "support", "moderator", "mod"]);
const turkishLetters: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u" };

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function usernameError(value: string): string | undefined {
  const letter = value.trim().match(/[çğıİöşüÇĞÖŞÜ]/)?.[0];
  if (letter) return `Kullanıcı adında ${letter} yerine ${turkishLetters[letter === "İ" ? letter : letter.toLowerCase()]} kullan.`;
  const username = normalizeUsername(value);
  if (username.length < 3 || username.length > 20) return "Kullanıcı adı 3–20 karakter olmalı.";
  if (!/^[a-zA-Z0-9_.]+$/.test(value.trim())) return "Yalnızca a–z, 0–9, alt çizgi ve nokta kullan.";
  if (reservedNames.has(username)) return "Bu kullanıcı adı kullanılamaz.";
}

export function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@uye.futballion.invalid`;
}

export function loginEmail(value: string): string {
  return value.includes("@") ? value.trim() : usernameToEmail(value);
}

export function validateSignIn({ username, password }: SignInValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!username.trim()) errors.username = "Kullanıcı adını gir.";
  if (!password) errors.password = "Şifreni gir.";
  return errors;
}

export function validateSignUp({ username, password, confirmPassword }: SignUpValues): FieldErrors {
  const errors: FieldErrors = {};
  const nameError = usernameError(username);
  if (nameError) errors.username = nameError;
  if ([...password].length < 8 || !/\p{L}/u.test(password) || !/[0-9]/.test(password)) {
    errors.password = "Şifre en az 8 karakter, bir harf ve bir rakam içermeli.";
  }
  if (!confirmPassword) errors.confirmPassword = "Şifreni tekrar gir.";
  else if (password !== confirmPassword) errors.confirmPassword = "Şifreler eşleşmiyor.";
  return errors;
}
