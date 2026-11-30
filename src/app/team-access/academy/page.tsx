import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { revokeAccess } from "./actions";
import { GrantForm } from "./grant-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Academy client access",
  robots: { index: false, follow: false },
};

type Grant = { id: string; email: string; note: string | null; granted_by: string; created_at: string };

export default async function AcademyAccessPage() {
  const session = await getSession();
  if (!session) redirect("/login/?redirect=/team-access/academy/");
  if (session.role !== "staff") redirect(`/${session.slug}/`);

  const db = createAdminClient();
  const { data, error } = await db
    .from("academy_grants")
    .select("id, email, note, granted_by, created_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  const grants = (data || []) as Grant[];
  const tableMissing = !!error;

  // Which granted emails already have an academy account.
  const signedUp = new Set<string>();
  if (grants.length) {
    const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
    for (const u of users?.users || []) if (u.email) signedUp.add(u.email.toLowerCase());
  }

  return (
    <div className="px-5 py-10 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <Link href="/team-access/" className="text-sm text-[#cfcfcf] no-underline hover:text-[#ff808b]">← Team</Link>
        <div className="mm-card mt-4 p-8">
          <span className="eyebrow">MM Academy</span>
          <h1 className="mt-3 font-serif text-4xl">Client access</h1>
          <p className="mt-3 text-[#cfcfcf]">
            Give a client every academy course for free, for example as part of the Supercharged package. Add the email
            they use (or will use) for their academy account. If they haven&rsquo;t signed up yet, access starts as
            soon as they do.
          </p>
          {tableMissing ? (
            <p className="mt-6 text-red-400">
              The access table isn&rsquo;t set up yet. Run <code>supabase/migrations/004_academy_grants.sql</code> in
              the Supabase SQL editor, then refresh this page.
            </p>
          ) : (
            <GrantForm />
          )}
        </div>

        {!tableMissing && (
          <div className="mm-card mt-6 p-8">
            <h2 className="font-serif text-2xl">Clients with access ({grants.length})</h2>
            {grants.length === 0 ? (
              <p className="mt-4 text-[#cfcfcf]">No one yet.</p>
            ) : (
              <ul className="mt-6 grid list-none gap-3 p-0">
                {grants.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-white/15 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block break-all font-bold text-white">{g.email}</span>
                      <span className="block text-sm text-[#cfcfcf]">
                        {g.note ? `${g.note} · ` : ""}
                        Added {new Date(g.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} by {g.granted_by}
                      </span>
                    </span>
                    <span className={`text-xs font-bold ${signedUp.has(g.email.toLowerCase()) ? "text-[#ff808b]" : "text-[#cfcfcf]"}`}>
                      {signedUp.has(g.email.toLowerCase()) ? "Signed up" : "Not signed up yet"}
                    </span>
                    <form action={revokeAccess}>
                      <input type="hidden" name="id" value={g.id} />
                      <button className="btn-outline">Remove</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-[#cfcfcf]">
              Removing access doesn&rsquo;t affect any courses the client bought themselves.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
