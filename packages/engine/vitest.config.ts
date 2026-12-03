import { defineConfig } from "vitest/config";

// Motor testleri binlerce maç simüle eder; tüm paketler aynı anda test edilirken
// varsayılan 5 sn sınırı aşılabiliyor. Oyunda performans sorunu değil (sunucu 2 günde bir 24 maç oynatır).
export default defineConfig({
  test: {
    testTimeout: 120_000,
  },
});
