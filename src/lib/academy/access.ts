import { createAdminClient } from "@/lib/supabase/admin";
import { findUser } from "@/lib/users";

function isTeamEmail(email: string | undefined) {
  return !!email && findUser(email)?.role === "staff";
}

// Statuses that keep a membership's courses unlocked. past_due gives a short
// grace period while Stripe retries a failed card payment.
const ACTIVE = new Set(["active", "trialing", "past_due"]);

export type Membership = {
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

export type StudentAccess = {
  owned: Set<string>;
  membership: Membership | null;
  member: boolean;
  /** Free access to every course from MM Digital (e.g. the Supercharged package). */
  supercharged: boolean;
  signedIn: boolean;
  completed: Map<string, Set<string>>;
};

export const NO_ACCESS: StudentAccess = {
  owned: new Set(),
  membership: null,
  member: false,
  supercharged: false,
  signedIn: false,
  completed: new Map(),
};

type StudentRef = { id: string; email?: string | null } | null | undefined;

export async function getStudentAccess(student: StudentRef): Promise<StudentAccess> {
  if (!student?.id) return NO_ACCESS;
  const userId = student.id;
  const email = student.email?.trim().toLowerCase();
  try {
    const db = createAdminClient();
    const [purchases, subscriptions, progress, grant] = await Promise.all([
      db.from("academy_purchases").select("course_slug").eq("user_id", userId),
      db
        .from("academy_subscriptions")
        .select("status, current_period_end, cancel_at_period_end")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false }),
      db.from("academy_progress").select("course_slug, lesson_slug").eq("user_id", userId),
      email
        ? db.from("academy_grants").select("id").eq("email", email).is("revoked_at", null).limit(1)
        : Promise.resolve({ data: [] as { id: string }[] }),
    ]);

    const owned = new Set((purchases.data || []).map((row) => row.course_slug as string));
    const rows = subscriptions.data || [];
    const current = rows.find((row) => ACTIVE.has(row.status)) || rows[0];
    const membership: Membership | null = current
      ? {
          status: current.status,
          currentPeriodEnd: current.current_period_end,
          cancelAtPeriodEnd: current.cancel_at_period_end,
        }
      : null;

    const completed = new Map<string, Set<string>>();
    for (const row of progress.data || []) {
      const set = completed.get(row.course_slug) || new Set<string>();
      set.add(row.lesson_slug);
      completed.set(row.course_slug, set);
    }

    return {
      owned,
      membership,
      member: !!membership && ACTIVE.has(membership.status),
      // Clients with a grant, and the MM Digital team, get every course.
      supercharged: (grant.data || []).length > 0 || isTeamEmail(email),
      signedIn: true,
      completed,
    };
  } catch {
    return { ...NO_ACCESS, signedIn: true };
  }
}

/** Free courses need a (free) account; paid ones need buying or a membership. */
export function canOpenCourse(access: StudentAccess, course: { slug: string; pricePence: number }) {
  if (course.pricePence === 0) return access.signedIn;
  return access.member || access.supercharged || access.owned.has(course.slug);
}
