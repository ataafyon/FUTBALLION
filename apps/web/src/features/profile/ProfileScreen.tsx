"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { signOut } from "@/features/auth/lib/actions";
import { updateDisplayName } from "./lib/actions";
import { accountLogin, type ProfileAccount } from "./lib/remote-profile";
import {
  browserStorage,
  clearDemoData,
  loadManagerName,
  saveManagerName,
  validateManagerName,
} from "./lib/profile";

const card = "rounded-2xl border border-brand-green/50 bg-brand-deep p-5";
const heading = "font-display text-lg font-bold italic text-brand-silver";
const secondaryButton = "inline-flex min-h-11 items-center rounded-lg border border-brand-green px-5 font-display font-bold text-brand-silver hover:bg-brand-green/40 disabled:opacity-50";

function NameForm({ initialName, label, primary }: { initialName?: string; label: string; primary: boolean }) {
  const id = useId();
  const remote = initialName !== undefined;
  const [name, setName] = useState(initialName ?? "");
  const [nameMessage, setNameMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const storage = remote ? null : browserStorage();
    if (storage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- demo adı tarayıcı deposundan yüklenir
      setName(loadManagerName(storage));
    }
  }, [remote]);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateManagerName(name);
    if (!check.ok) {
      setNameMessage({ ok: false, text: check.error });
      return;
    }
    setSaving(true);
    setNameMessage(null);
    try {
      if (remote) {
        const result = await updateDisplayName(check.name);
        if (!result.ok) {
          setNameMessage({ ok: false, text: result.error });
          return;
        }
        setName(result.name);
      } else {
        saveManagerName(window.localStorage, check.name);
        setName(check.name);
      }
      setNameMessage({ ok: true, text: "Kaydedildi." });
    } catch {
      setNameMessage({ ok: false, text: remote
        ? "Ad kaydedilemedi. Tekrar dene."
        : "Tarayıcı depolaması kapalı, ad kaydedilemedi." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={card} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={heading}>{label}</h2>
      <form onSubmit={saveName} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={id}>{label}</label>
        <input
          id={id}
          value={name}
          disabled={saving}
          onChange={(e) => {
            setName(e.target.value);
            setNameMessage(null);
          }}
          placeholder="ör. Işık Yılmaz"
          aria-describedby={`${id}-help`}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-brand-green/60 bg-brand-charcoal px-3 text-brand-silver outline-none focus:border-brand-lime"
        />
        <button
          type="submit"
          disabled={saving}
          className={primary
            ? "min-h-11 rounded-lg bg-brand-lime px-5 font-display font-bold text-brand-charcoal hover:brightness-110 disabled:opacity-50"
            : secondaryButton}
        >
          {saving ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </form>
      <p id={`${id}-help`} className="mt-2 text-xs text-brand-silver/80">
        {remote ? "3–20 karakter." : "3–20 karakter. Bu tarayıcıda saklanır."}
      </p>
      {nameMessage && (
        <p role="status" className={`mt-2 text-sm ${nameMessage.ok ? "text-brand-lime" : "text-brand-silver"}`}>
          {nameMessage.text}
        </p>
      )}
    </section>
  );
}

export function ProfileScreen({ account }: { account: ProfileAccount | null }) {
  const router = useRouter();
  const [signOutMessage, setSignOutMessage] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const showDemo = !account?.hasClub;

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutMessage(null);
    try {
      const result = await signOut();
      if (result.error) {
        setSignOutMessage(result.error);
      } else {
        router.refresh();
      }
    } catch {
      setSignOutMessage("Çıkış yapılamadı. Tekrar dene.");
    } finally {
      setSigningOut(false);
    }
  };

  const resetDemo = () => {
    const sure = window.confirm(
      "Tarayıcıdaki tüm FUTBALLION demo verileri (kulübün, kadron, sezon ve ayarlar) silinecek. Bu geri alınamaz. Devam edilsin mi?",
    );
    if (!sure) return;
    const storage = browserStorage();
    try {
      if (!storage) throw new Error("depo yok");
      clearDemoData(storage);
    } catch {
      setResetMessage("Tarayıcı depolaması kapalı, demo verileri silinemedi.");
      return;
    }
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">Profil</h1>

      {account?.profile && <NameForm initialName={account.profile.displayName} label="Menajer adı" primary />}
      {account && !account.profile && (
        <p role="status" className={`${card} text-brand-silver`}>Hesap adı yüklenemedi. Sayfayı yenileyip tekrar dene.</p>
      )}
      {showDemo && (
        <NameForm label={account?.profile ? "Demo menajer adı" : "Menajer adı"} primary={!account?.profile} />
      )}

      <section className={card} aria-labelledby="profil-hesap">
        <h2 id="profil-hesap" className={heading}>Hesap</h2>
        {account ? <>
            <dl className="mt-3 text-sm">
              <dt className="text-brand-silver/70">{accountLogin(account.email).label}</dt>
              <dd className="mt-0.5 break-all text-brand-silver">{accountLogin(account.email).value}</dd>
            </dl>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className={`mt-4 ${secondaryButton}`}
            >
              {signingOut ? "Çıkış yapılıyor…" : "Çıkış yap"}
            </button>
            {signOutMessage && (
              <p role="status" className="mt-2 text-sm text-brand-silver">
                {signOutMessage}
              </p>
            )}
        </> : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/giris" className={secondaryButton}>Giriş yap</Link>
            <Link href="/kayit" className={secondaryButton}>Üye ol</Link>
          </div>
        )}
      </section>

      {showDemo && <section className={`${card} border-brand-silver/40`} aria-labelledby="profil-demo">
        <h2 id="profil-demo" className={heading}>Demo verileri</h2>
        <p className="mt-2 text-sm text-brand-silver">
          Kulübün, kadron ve demo sezonun bu tarayıcıda saklanıyor. Sıfırlarsan her şeye baştan başlarsın.
        </p>
        <button
          type="button"
          onClick={resetDemo}
          className="mt-4 min-h-11 rounded-lg border border-brand-silver/60 px-5 font-display font-bold uppercase tracking-wide text-brand-silver hover:bg-brand-silver/10"
        >
          Demo verilerini sıfırla
        </button>
        {resetMessage && <p role="status" className="mt-2 text-sm text-brand-silver">{resetMessage}</p>}
      </section>}
    </div>
  );
}
