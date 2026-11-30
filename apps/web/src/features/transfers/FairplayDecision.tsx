"use client";

import { useActionState } from "react";
import { reviewFairplayFlag } from "./lib/fairplay-review";

export function FairplayDecision({ id }: { id: string }) {
  const [message, action, pending] = useActionState(reviewFairplayFlag, "");
  return (
    <form action={action} className="flex flex-wrap gap-2">
      <input type="hidden" name="id" value={id} />
      <button name="decision" value="approve" disabled={pending} className="rounded bg-brand-lime px-3 py-1 text-brand-charcoal">
        Onayla
      </button>
      <button name="decision" value="reject" disabled={pending} className="rounded bg-brand-green px-3 py-1 text-brand-silver">
        Geri al
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
