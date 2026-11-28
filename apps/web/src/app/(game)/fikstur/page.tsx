import { FixturesScreen } from "@/features/fixtures/FixturesScreen";
import { loadRemoteFixtures } from "@/features/fixtures/lib/load-remote-fixtures";

export default async function FixturesPage() {
  return <FixturesScreen remoteSchedule={await loadRemoteFixtures()} />;
}
