"use client";

import React, { useState } from "react";
import { FacilitiesScreen } from "./FacilitiesScreen";
import { createDemo, startDemoUpgrade } from "./lib/demo";

const serverNowMs = Date.parse("2026-12-02T10:00:00Z");

export function FacilitiesTestFixture() {
  const [club, setClub] = useState(() => ({ facilities: createDemo().facilities, budget: 500_000 }));

  return (
    <FacilitiesScreen
      remote={{ ...club, blocked: 0, serverNowMs }}
      upgradeAction={async (type) => {
        setClub((current) => startDemoUpgrade(current, type, new Date(serverNowMs)));
        return { ok: true };
      }}
    />
  );
}
