"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ensureFairplayDevice } from "../lib/fairplay-device";
import { signIn, signUp } from "../lib/actions";
import { validateSignIn, validateSignUp, type FieldErrors } from "../lib/validation";

const fields = {
  displayName: { label: "Menajer adı", type: "text", autoComplete: "nickname" },
  email: { label: "E-posta", type: "email", autoComplete: "email" },
  password: { label: "Şifre", type: "password", autoComplete: "current-password" },
  confirmPassword: { label: "Şifre tekrar", type: "password", autoComplete: "new-password" },
} as const;

const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime";

export function AuthForm({ mode }: { mode: "signIn" | "signUp" }) {
  const router = useRouter();
  const isSignUp = mode === "signUp";
  const title = isSignUp ? "Kayıt ol" : "Giriş yap";
  const fieldNames: (keyof typeof fields)[] = isSignUp
    ? ["displayName", "email", "password", "confirmPassword"]
    : ["email", "password"];
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string>();
  const [submitMessage, setSubmitMessage] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    // Şifreler kırpılmaz: kullanıcı ne yazdıysa şifresi odur.
    const password = String(data.get("password") ?? "");
    const displayName = String(data.get("displayName") ?? "").trim();
    const confirmPassword = String(data.get("confirmPassword") ?? "");
    const fieldErrors = isSignUp
      ? validateSignUp({ email, password, displayName, confirmPassword })
      : validateSignIn({ email, password });

    setSubmitError(undefined);
    setSubmitMessage(undefined);
    setErrors(fieldErrors);
    const firstInvalidField = fieldNames.find((name) => fieldErrors[name]);
    if (firstInvalidField) {
      form.querySelector<HTMLInputElement>(`input[name="${firstInvalidField}"]`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      ensureFairplayDevice();
      const result = isSignUp ? await signUp(email, password, displayName) : await signIn(email, password);
      if (result.error) {
        setSubmitError(result.error);
      } else if (result.message) {
        setSubmitMessage(result.message);
      } else {
        router.push(isSignUp ? "/kulup-kur" : "/kulup");
      }
    } catch {
      setSubmitError("İşlem tamamlanamadı. Lütfen tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border bg-brand-deep p-4 sm:p-6">
      <h1 className="mb-4 text-center font-display text-3xl font-extrabold italic sm:text-4xl">{title}</h1>
      <form method="post" noValidate onSubmit={handleSubmit} className="grid gap-3">
        {fieldNames.map((name) => {
          const { label, type, autoComplete } = fields[name];
          const error = errors[name];
          return (
            <div key={name}>
              <label htmlFor={name} className="mb-1.5 block text-sm font-semibold">{label}</label>
              <input
                id={name}
                name={name}
                type={type}
                autoComplete={isSignUp && name === "password" ? "new-password" : autoComplete}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${name}-error` : undefined}
                className={`w-full rounded-lg border border-brand-lime bg-brand-charcoal px-3 py-2.5 text-base ${focusClass}`}
              />
              {error && <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm text-brand-silver">{error}</p>}
            </div>
          );
        })}
        {submitError && (
          <p role="alert" className="rounded-lg border border-brand-green bg-brand-deep/40 px-3 py-2.5 text-sm">
            {submitError}
          </p>
        )}
        {submitMessage && (
          <p role="status" className="rounded-lg bg-brand-deep/40 px-3 py-2.5 text-sm text-brand-silver">
            {submitMessage}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className={`min-h-12 rounded-lg bg-brand-lime px-4 font-display text-lg font-extrabold text-brand-charcoal italic hover:bg-brand-lime/85 disabled:opacity-60 ${focusClass}`}
        >
          {submitting ? "Gönderiliyor…" : title}
        </button>
      </form>
      <details className="mt-4 text-sm text-brand-silver">
        <summary className="cursor-pointer text-brand-lime">Adil oyun ve gizlilik</summary>
        <p className="mt-2">
          Girişte ve kulüp kurarken, tarayıcının bir yıl sakladığı rastgele cihaz kimliğinin ve ağ önekinin anahtarlı özetini alırız.
          Ham IP adresi ve cihaz kimliği adil oyun tablosuna yazılmaz. Özetleri son kayıttan 90 gün sonra sileriz.
          Yetkili yöneticiler şüpheli kulüp eşleşmelerini ve teklifleri inceleyebilir.
        </p>
      </details>
      <p className="mt-4 text-center text-sm">
        {isSignUp ? "Zaten hesabın var mı?" : "Hesabın yok mu?"}{" "}
        <Link href={isSignUp ? "/giris" : "/kayit"} className={`rounded font-semibold text-brand-lime underline underline-offset-4 ${focusClass}`}>
          {isSignUp ? "Giriş yap" : "Kayıt ol"}
        </Link>
      </p>
    </section>
  );
}
