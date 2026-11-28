"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { signOut } from "@/features/auth/lib/actions";
import {
  clearDemoData,
  loadManagerName,
  MANAGER_NAME_MAX,
  saveManagerName,
  validateManagerName,
} from "./lib/profile";

const card = "rounded-2xl border border-brand-green/50 bg-brand-deep/40 p-5";
const heading = "font-display text-lg font-bold italic text-white";

export function ProfileScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [nameMessage, setNameMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [signOutMessage, setSignOutMessage] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    setName(loadManagerName(window.localStorage));
    setLoaded(true);
  }, []);

  if (!loaded) return null;

  const saveName = (e: FormEvent) => {
    e.preventDefault();
    const check = validateManagerName(name);
    if (!check.ok) {
      setNameMessage({ ok: false, text: check.error });
      return;
    }
    try {
      saveManagerName(window.localStorage, check.name);
      setName(check.name);
      setNameMessage({ ok: true, text: "Kaydedildi." });
    } catch {
      setNameMessage({ ok: false, text: "Tarayıcı depolaması kapalı; ad kaydedilemedi." });
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);
    setSignOutMessage(result.error ?? "Çıkış yapıldı.");
  };

  const resetDemo = () => {
    const sure = window.confirm(
      "Tarayıcıdaki tüm FUTBALLION demo verileri (kulübün, kadron, sezon ve ayarlar) silinecek. Bu geri alınamaz. Devam edilsin mi?",
    );
    if (!sure) return;
    clearDemoData(window.localStorage);
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-display text-3xl font-extrabold italic text-white">Profil</h1>

      <section className={card} aria-labelledby="profil-ad">
        <h2 id="profil-ad" className={heading}>Menajer adı</h2>
        <form onSubmit={saveName} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="manager-name">Menajer adı</label>
          <input
            id="manager-name"
            value={name}
            maxLength={MANAGER_NAME_MAX + 10}
            onChange={(e) => {
              setName(e.target.value);
              setNameMessage(null);
            }}
            placeholder="ör. Ali Yıldız"
            aria-describedby="manager-name-help"
            className="min-h-11 flex-1 rounded-lg border border-brand-green/60 bg-brand-charcoal px-3 text-white outline-none focus:border-brand-lime"
          />
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-brand-lime px-5 font-display font-bold uppercase tracking-wide text-brand-charcoal hover:brightness-110"
          >
            Kaydet
          </button>
        </form>
        <p id="manager-name-help" className="mt-2 text-xs text-brand-silver/70">
          3–20 karakter. Şimdilik sadece bu tarayıcıda saklanır.
        </p>
        {nameMessage && (
          <p role="status" className={`mt-2 text-sm ${nameMessage.ok ? "text-brand-lime" : "text-brand-silver"}`}>
            {nameMessage.text}
          </p>
        )}
      </section>

      <section className={card} aria-labelledby="profil-hesap">
        <h2 id="profil-hesap" className={heading}>Hesap</h2>
        <dl className="mt-3 text-sm">
          <dt className="text-brand-silver/70">E-posta</dt>
          <dd className="mt-0.5 text-white">Henüz giriş yapılmadı</dd>
        </dl>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="mt-4 min-h-11 rounded-lg border border-brand-green px-5 font-display font-bold uppercase tracking-wide text-brand-silver hover:bg-brand-green/40 disabled:opacity-50"
        >
          {signingOut ? "Çıkış yapılıyor…" : "Çıkış yap"}
        </button>
        {signOutMessage && (
          <p role="status" className="mt-2 text-sm text-brand-silver">
            {signOutMessage}
          </p>
        )}
      </section>

      <section className={`${card} border-brand-silver/40`} aria-labelledby="profil-demo">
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
      </section>
    </div>
  );
}
