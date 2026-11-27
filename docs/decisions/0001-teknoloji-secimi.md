# 0001 — Teknoloji seçimi

**Tarih:** 2026-11-27 · **Durum:** Kabul edildi

## Karar
- Web oyunu: Next.js + TypeScript + Tailwind (`apps/web`)
- Online altyapı: Supabase (Postgres veritabanı, giriş, gerçek zamanlı)
- Yayın: Vercel (her PR'a önizleme linki)
- Kod evi ve görev takibi: GitHub (Issues, Projects, Actions)
- pnpm monorepo; maç motoru ayrı paket (`packages/engine`)

## Neden
- AI araçları (Claude Code, Codex) bu teknolojilerde en iyi sonucu verir.
- Hepsinin ücretsiz başlangıç planı var.
- Supabase ile ayrı bir sunucu yazmadan online oyun yapılabilir.
- Klasörlere bölünmüş yapı, aynı anda çalışan kişilerin çakışmasını azaltır.
