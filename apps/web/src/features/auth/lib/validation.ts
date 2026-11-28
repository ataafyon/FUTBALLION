interface SignInValues {
  email: string;
  password: string;
}

interface SignUpValues extends SignInValues {
  displayName: string;
  confirmPassword: string;
}

export type FieldErrors = Partial<Record<keyof SignUpValues, string>>;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignIn({ email, password }: SignInValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!emailPattern.test(email.trim())) errors.email = "Geçerli bir e-posta adresi gir.";
  if (!password) errors.password = "Şifreni gir.";

  return errors;
}

export function validateSignUp(values: SignUpValues): FieldErrors {
  const errors = validateSignIn(values);
  const displayName = values.displayName.trim();
  // Şifreler kırpılmaz: baştaki/sondaki boşluk da şifrenin parçasıdır.
  const password = values.password;
  const confirmation = values.confirmPassword;

  if (displayName.length < 3 || displayName.length > 20) {
    errors.displayName = "Menajer adı 3–20 karakter olmalı.";
  }
  if (password.length < 8 || !/\p{L}/u.test(password) || !/[0-9]/.test(password)) {
    errors.password = "Şifre en az 8 karakter, bir harf ve bir rakam içermeli.";
  }
  if (!confirmation) {
    errors.confirmPassword = "Şifreni tekrar gir.";
  } else if (password !== confirmation) {
    errors.confirmPassword = "Şifreler eşleşmiyor.";
  }

  return errors;
}
