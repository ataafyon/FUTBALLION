"use client";

// GEL-13 (#316): oyun sayfalarında yakalanmayan hataları anonim olarak raporlar. Ekranda bir şey göstermez.
import { useEffect } from "react";
import { reportClientError } from "./error-report";

export function ClientErrorListener() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => reportClientError("error", event.error ?? event.message);
    const onRejection = (event: PromiseRejectionEvent) => reportClientError("unhandledrejection", event.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
