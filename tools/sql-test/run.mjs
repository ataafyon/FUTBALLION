// Veritabanı testleri: tüm migration'ları bellekte çalışan bir Postgres'e (PGlite) sırayla uygular,
// sonra SQL regresyon dosyalarını çalıştırır. Canlı veritabanına dokunmaz; her test kendi içinde geri alınır.
// Kullanım: pnpm test:sql            (varsayılan regresyonlar)
//           pnpm test:sql dosya.sql  (yalnızca verilen dosyalar)
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const migrations = join(root, "supabase", "migrations");
const defaults = [
  "packages/fairplay/league-tiers-regression.sql",
  "packages/fairplay/cup-regression.sql",
  "packages/fairplay/rpc-regression.sql",
  "packages/fairplay/economy-rpc-regression.sql",
  "packages/fairplay/transfer-rpc-regression.sql",
];
const tests = (process.argv.length > 2 ? process.argv.slice(2) : defaults).map((file) => join(root, file));

// Supabase'in sağladığı şeylerin en küçük karşılıkları: roller, auth şeması, pg_cron ve varsayılan yetkiler.
const prelude = `
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}',
  raw_app_meta_data jsonb default '{}', created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create schema cron;
create function cron.schedule(text, text, text) returns bigint language sql as $$ select 1::bigint $$;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

const db = new PGlite();
await db.exec(prelude);
for (const file of readdirSync(migrations).filter((name) => name.endsWith(".sql")).sort()) {
  const sql = readFileSync(join(migrations, file), "utf8").replace(/create extension if not exists pg_cron;/g, "");
  try {
    await db.exec(sql);
  } catch (error) {
    console.error(`MIGRATION HATASI ${file}: ${error.message}`);
    process.exit(1);
  }
}
console.log("Migration'lar uygulandı.");

let failed = 0;
for (const test of tests) {
  try {
    await db.exec(readFileSync(test, "utf8"));
    console.log(`GEÇTİ  ${basename(test)}`);
  } catch (error) {
    failed++;
    console.log(`KALDI  ${basename(test)}: ${error.message}`);
    await db.exec("rollback").catch(() => {});
  }
}
process.exit(failed ? 1 : 0);
