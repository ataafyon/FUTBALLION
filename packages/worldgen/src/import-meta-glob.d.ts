// Vitest (Vite) `import.meta.glob` için en küçük tip tanımı.
// Testler migration SQL dosyalarını metin olarak okur; @types/node gerektirmez.
interface ImportMeta {
  glob(
    pattern: string,
    options: { query: "?raw"; import: "default"; eager: true },
  ): Record<string, string>;
}
