import React from "react";
import { isDemoTestMode } from "../../../features/auth/lib/demo-test-mode";
import { FacilitiesScreen } from "../../../features/facilities/FacilitiesScreen";
import { FacilitiesTestFixture } from "../../../features/facilities/FacilitiesTestFixture";
import { loadRemoteFacilities } from "../../../features/facilities/lib/load-remote";
import { supabaseEnv } from "../../../lib/supabase/env";

export const metadata = { title: "Tesisler" };

export default async function FacilitiesPage({ searchParams }: PageProps<"/tesisler">) {
  if (isDemoTestMode(Boolean(supabaseEnv), process.env.FUTBALLION_E2E_DEMO)
    && (await searchParams).fixture === "campus") {
    return <FacilitiesTestFixture />;
  }
  return <FacilitiesScreen remote={await loadRemoteFacilities()} />;
}
