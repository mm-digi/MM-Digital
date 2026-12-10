import { redirect } from "next/navigation";
import { getSession, type Session } from "@/lib/auth";

export type StaffSlug = "max" | "tash" | "mariette" | "natasha";

export const STAFF: { slug: StaffSlug; name: string; email: string }[] = [
  { slug: "max", name: "Max", email: "maximilian@mm-digi.co.uk" },
  { slug: "tash", name: "Tash", email: "tash@mm-digi.co.uk" },
  { slug: "mariette", name: "Mariette", email: "mariette@mm-digi.co.uk" },
  { slug: "natasha", name: "Natasha", email: "natasha@mm-digi.co.uk" },
];

export const STAFF_NAME: Record<string, string> = Object.fromEntries(STAFF.map((s) => [s.slug, s.name]));

export function isStaffSlug(value: unknown): value is StaffSlug {
  return typeof value === "string" && STAFF.some((s) => s.slug === value);
}

export function staffSlugForEmail(email: string): StaffSlug | null {
  return STAFF.find((s) => s.email === email.trim().toLowerCase())?.slug ?? null;
}

/**
 * The signed-in staff member, or a redirect to the login page. Every Team HQ
 * action goes through this, so the App Store reviewer's login (which isn't
 * staff) can never change anything: it's sent back to /team-access/ instead.
 */
export async function requireStaff(back = "/team-access/"): Promise<Session & { staff: StaffSlug | null }> {
  const session = await getSession();
  if (!session) redirect(`/login/?redirect=${encodeURIComponent(back)}`);
  if (session.role !== "staff") redirect(`/${session.slug}/`);
  return { ...session, staff: staffSlugForEmail(session.username) };
}

/**
 * For the Team HQ pages only (never the actions): staff, or the App Store
 * reviewer's login, which is shown made-up demo data instead of the real thing.
 */
export async function requireTeamView(back = "/team-access/"): Promise<Session & { staff: StaffSlug | null; demo: boolean }> {
  const session = await getSession();
  if (session?.role === "reviewer") return { ...session, staff: null, demo: true };
  return { ...(await requireStaff(back)), demo: false };
}
