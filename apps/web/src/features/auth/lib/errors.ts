export function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "E-posta adresi veya şifre yanlış.";
    case "email_not_confirmed":
      return "Giriş yapmadan önce e-posta adresini doğrula.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Çok fazla deneme yaptın. Biraz bekleyip tekrar dene.";
    case "weak_password":
      return "Daha güçlü bir şifre seç.";
    case "email_address_invalid":
      return "Geçerli bir e-posta adresi gir.";
    default:
      return "İşlem tamamlanamadı. Lütfen tekrar dene.";
  }
}

/**
 * Giriş hatası: yalnızca gerçekten reddedilen ad/şifrede "hatalı" denir.
 * Deneme sınırı ve bağlantı/sunucu hatası şifre yanlış sanılmasın.
 */
export function signInErrorMessage(error: { code?: string; status?: number }): string {
  if (error.code === "over_request_rate_limit" || error.status === 429) return authErrorMessage("over_request_rate_limit");
  if (!error.status || error.status >= 500) return authErrorMessage(undefined);
  return "Kullanıcı adı veya şifre hatalı.";
}
