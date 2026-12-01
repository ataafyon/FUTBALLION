import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { approvalStatuses, getAdminClient, type ApprovalStatus } from "@/features/auth/lib/membership";

export const metadata = { title: "Üyeler" };

const labels: Record<ApprovalStatus, string> = {
  pending: "Onay bekleyenler",
  approved: "Onaylananlar",
  rejected: "Reddedilenler",
};
const date = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul",
});

async function reviewMember(form: FormData) {
  "use server";
  const client = await getAdminClient();
  if (!client) notFound();

  const target = form.get("target");
  const decision = form.get("decision");
  if (typeof target !== "string" || (decision !== "approved" && decision !== "rejected")) return;
  const { error } = await client.rpc("review_member", { target, decision });
  if (error) throw new Error("Üyelik kararı kaydedilemedi.");
  revalidatePath("/yonetim/uyeler");
}

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const client = await getAdminClient();
  if (!client) notFound();

  const { durum } = await searchParams;
  const status = approvalStatuses.find((value) => value === durum) ?? "pending";
  const { data: profiles, error } = await client.from("profiles")
    .select("id, username, created_at").eq("approval_status", status)
    .order("created_at").order("id");

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-3xl font-extrabold">Üyelik başvuruları</h1>
        <Link href="/yonetim/hatalar" className="rounded-lg bg-brand-deep px-3 py-2 text-brand-lime">Cihaz hataları</Link>
      </div>
      <nav aria-label="Başvuru durumu" className="flex flex-wrap gap-2">
        {approvalStatuses.map((value) => (
          <Link key={value} href={`?durum=${value}`} aria-current={status === value ? "page" : undefined}
            className={`rounded-lg px-3 py-2 ${status === value ? "bg-brand-lime text-brand-charcoal" : "bg-brand-deep text-brand-silver"}`}>
            {labels[value]}
          </Link>
        ))}
      </nav>
      {error ? <p role="alert">Başvurular yüklenemedi.</p> : profiles.length === 0 ? <p>Bu durumda başvuru yok.</p> : (
        <ul className="space-y-2">
          {profiles.map((profile) => (
            <li key={profile.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-brand-deep p-3">
              <div>
                <p className="font-bold">{profile.username}</p>
                <time dateTime={profile.created_at} className="text-sm">{date.format(new Date(profile.created_at))}</time>
              </div>
              {status !== "approved" && (
                <form action={reviewMember} className="flex gap-2">
                  <input type="hidden" name="target" value={profile.id} />
                  <button name="decision" value="approved" className="rounded-lg bg-brand-lime px-3 py-2 font-bold text-brand-charcoal">Onayla</button>
                  {status === "pending" && <button name="decision" value="rejected" className="rounded-lg bg-brand-charcoal px-3 py-2 text-brand-silver">Reddet</button>}
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
