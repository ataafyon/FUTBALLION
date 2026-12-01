import { ProfileScreen } from "@/features/profile/ProfileScreen";
import { loadRemoteProfile } from "@/features/profile/lib/load-remote-profile";
import { NotificationSettings } from "@/features/notifications/NotificationSettings";

export default async function ProfilePage() {
  const account = await loadRemoteProfile();

  return (
    <>
      <ProfileScreen key={account?.id ?? "demo"} account={account} />
      {account && <NotificationSettings />}
    </>
  );
}
