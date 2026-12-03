import { getAdminClient } from "../auth/lib/membership";
import { FairplayReviews } from "../transfers/FairplayReviews";
import { WaitlistCard, WorldEntryForms } from "./WorldEntryForms";
import { loadWaitlist } from "./lib/actions";

export async function WorldForms() {
  const [{ entries, error }, admin] = await Promise.all([loadWaitlist(), getAdminClient()]);
  return (
    <div className="space-y-4">
      {error && <p role="alert">{error}</p>}
      {entries.map((entry) => (
        <WaitlistCard
          key={entry.world_id}
          worldId={entry.world_id}
          worldName={entry.world_name}
          seasonText={entry.seasonText}
        />
      ))}
      <WorldEntryForms canCreateWorld={Boolean(admin)} />
      <FairplayReviews />
    </div>
  );
}
