import { createClient } from "@supabase/supabase-js";
import type { Crest } from "@futballion/shared";
import { expectTypeOf, it } from "vitest";
import type { Database } from "./database.types";

it("geçerli sütunları ve ilişkileri tipler, hatalı sütunu sonuç tipinde yakalar", () => {
  const client = createClient<Database>("http://localhost:54321", "test-key");
  const valid = client.from("clubs").select("crest, leagues(name)");
  const invalid = client.from("clubs").select("short_nmae");
  const rpc = client.rpc("create_world", { p_name: "Deneme Dünyası" });

  expectTypeOf(valid).toMatchTypeOf<PromiseLike<{ data:
    { crest: Crest; leagues: { name: string } }[] | null
  }>>();
  expectTypeOf(invalid).toMatchTypeOf<PromiseLike<{ data: { error: true }[] | null }>>();
  expectTypeOf(rpc).toMatchTypeOf<PromiseLike<{ data: string | null }>>();
});
