import { TransferScreen } from "@/features/transfers/TransferScreen";
import { loadRemoteMarket } from "@/features/transfers/lib/load-remote-market";

export default async function TransferPage() {
  return <TransferScreen market={await loadRemoteMarket()} />;
}
