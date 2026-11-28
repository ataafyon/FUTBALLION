import type { ReactNode } from "react";
import styles from "./stadium.module.css";

export function StadiumScreen({ children }: { children: ReactNode }) {
  return (
    <main className={`${styles.stadium} relative grid min-h-dvh flex-1 place-items-center bg-brand-charcoal px-5 py-10 text-brand-silver`}>
      {children}
    </main>
  );
}

export function Wordmark() {
  return <>FUTB<span className="text-brand-lime">A</span>LLION</>;
}
