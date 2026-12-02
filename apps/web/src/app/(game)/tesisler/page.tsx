import React from "react";
import { FacilitiesScreen } from "../../../features/facilities/FacilitiesScreen";
import { loadRemoteFacilities } from "../../../features/facilities/lib/load-remote";

export default async function FacilitiesPage() {
  return <FacilitiesScreen remote={await loadRemoteFacilities()} />;
}
