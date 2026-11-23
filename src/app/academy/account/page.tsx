import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { canOpenCourse, getStudentAccess } from "@/lib/academy/access";
import { listCourses, membershipEnabled } from "@/lib/academy/courses";
import { openBillingPortal, signOut } from "../actions";
import { AcademyBar, MembershipCard } from "../ui";
import { Avatar, avatarUrl, studentName } from "../avatar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My courses",
  robots: { index: false, follow: false },
};

const STATUS: Record<string, string> = {
  active: "Active",
  trialing: "Trial",
  past_due: "Payment failed: please update your card",
  canceled: "Cancelled",
  unpaid: "Unpaid",
  incomplete: "Awaiting payment",
  incomplete_expired: "Expired",
  paused: "Paused",
};

export default async function AccountPage({ searchParams }: PageProps<"/academy/account">) {
  const params = await searchParams;
  const student = await getStudent();
  if (!student) redirect("/academy/login/?next=/academy/account/");
  const access = await getStudentAccess(student);
  const courses = listCourses().filter((course) => canOpenCourse(access, course));
  const name = studentName(student);
  const m = access.membership;
  const periodEnd = m?.currentPeriodEnd
    ? new Date(m.currentPeriodEnd).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <>
      <AcademyBar student={student} />
      <section className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={name} url={avatarUrl(student)} size={64} />
          <div>
            <h1 className="font-serif text-4xl sm:text-5xl">Hi {name}</h1>
            <Link className="mt-1 inline-block text-sm text-[#ff808b]" href="/academy/profile/">Edit profile</Link>
          </div>
        </div>

        <h2 className="mt-12 font-serif text-2xl">My courses</h2>
        {courses.length === 0 ? (
          <p className="mt-4 text-[#cfcfcf]">
            You haven&rsquo;t got any courses yet. <Link className="text-[#ff808b]" href="/academy/">Browse the academy</Link>.
          </p>
        ) : (
          <ul className="mt-6 grid list-none gap-4 p-0 md:grid-cols-2">
            {courses.map((course) => {
              const done = access.completed.get(course.slug)?.size || 0;
              const pct = course.lessons.length ? Math.round((done / course.lessons.length) * 100) : 0;
              return (
                <li key={course.slug}>
                  <Link href={`/academy/${course.slug}/`} className="mm-card block p-6 text-white no-underline hover:border-[#ff808b]">
                    <span className="eyebrow">
                      {course.pricePence === 0
                        ? "Free course"
                        : access.owned.has(course.slug)
                          ? "Yours to keep"
                          : access.supercharged
                            ? "MM Digital package"
                            : "Membership"}
                    </span>
                    <h3 className="mt-2 font-serif text-2xl">{course.title}</h3>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-[#ff808b]" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-2 text-sm text-[#cfcfcf]">
                      {done} of {course.lessons.length} lessons complete
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {(m || membershipEnabled()) && <h2 className="mt-14 font-serif text-2xl">Membership</h2>}
        {m ? (
          <div className="mm-card mt-6 p-6">
            <p>
              Status: <strong>{STATUS[m.status] || m.status}</strong>
            </p>
            {periodEnd && access.member && (
              <p className="mt-2 text-[#cfcfcf]">
                {m.cancelAtPeriodEnd ? `Ends on ${periodEnd}.` : `Renews on ${periodEnd}.`}
              </p>
            )}
            <form action={openBillingPortal} className="mt-4">
              <button className="btn-pink">Manage membership and billing</button>
            </form>
          </div>
        ) : null}
        {!access.member && membershipEnabled() && (
          <div className="mt-6">
            <MembershipCard member={false} next="/academy/account/" consentMissing={params.consent === "required"} />
          </div>
        )}

        <form action={signOut} className="mt-14">
          <button className="btn-outline">Sign out</button>
        </form>
      </section>
    </>
  );
}
