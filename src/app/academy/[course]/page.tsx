import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { canOpenCourse, getStudentAccess } from "@/lib/academy/access";
import { formatPrice, getCourse, membershipEnabled, totalMinutes } from "@/lib/academy/courses";
import { pageMetadata } from "@/lib/seo";
import { buyCourse } from "../actions";
import { AcademyBar, CheckoutUnavailable, DoneForYou, MembershipCard, WaiverCheckbox } from "../ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/academy/[course]">): Promise<Metadata> {
  const course = getCourse((await params).course);
  if (!course) return {};
  return pageMetadata(course.title, course.summary, `/academy/${course.slug}/`);
}

export default async function CoursePage({ params, searchParams }: PageProps<"/academy/[course]">) {
  const course = getCourse((await params).course);
  if (!course) notFound();
  const query = await searchParams;
  const student = await getStudent();
  const access = await getStudentAccess(student?.id);
  const unlocked = canOpenCourse(access, course);
  const owned = access.owned.has(course.slug);
  const done = access.completed.get(course.slug) || new Set<string>();
  const firstUnfinished = course.lessons.find((l) => !done.has(l.slug)) || course.lessons[0];
  const minutes = totalMinutes(course);

  return (
    <>
      <AcademyBar student={student} />
      {query.checkout === "unavailable" && <CheckoutUnavailable />}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:py-16 lg:grid-cols-[1fr_360px]">
        <div>
          {course.category && <span className="eyebrow">{course.category}</span>}
          <h1 className="mt-3 text-balance font-serif text-4xl sm:text-5xl">{course.title}</h1>
          <p className="mt-5 text-lg text-[#cfcfcf]">{course.description}</p>

          <h2 className="mt-12 font-serif text-2xl">What&rsquo;s inside</h2>
          <ol className="mt-4 grid list-none gap-2 p-0">
            {course.lessons.map((lesson, i) => {
              const open = unlocked || lesson.preview;
              const body = (
                <>
                  <span className="w-8 shrink-0 text-[#ff808b]">{done.has(lesson.slug) ? "✓" : i + 1}</span>
                  <span className="flex-1">{lesson.title}</span>
                  {lesson.preview && !unlocked && <span className="text-xs uppercase text-[#ff808b]">Free preview</span>}
                  {lesson.minutes && <span className="text-sm text-[#cfcfcf]">{lesson.minutes} min</span>}
                  {!open && <span aria-label="Locked" className="text-[#cfcfcf]">🔒</span>}
                </>
              );
              return (
                <li key={lesson.slug}>
                  {open ? (
                    <Link
                      href={`/academy/${course.slug}/${lesson.slug}/`}
                      className="flex items-center gap-3 border border-white/15 px-4 py-3 text-white no-underline hover:border-[#ff808b]"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 border border-white/10 px-4 py-3 text-white/70">{body}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <aside className="mm-card h-fit p-8 lg:sticky lg:top-32">
          <p className="text-sm text-[#cfcfcf]">
            {course.lessons.length} lessons{minutes ? ` · ${minutes} min` : ""}
            {course.level ? ` · ${course.level}` : ""}
          </p>
          {unlocked ? (
            <>
              <p className="mt-4 font-serif text-2xl">
                {course.pricePence === 0
                  ? "You're enrolled"
                  : owned
                    ? "This course is yours to keep"
                    : "Included in your membership"}
              </p>
              <p className="mt-2 text-sm text-[#cfcfcf]">
                {done.size} of {course.lessons.length} lessons complete
              </p>
              {firstUnfinished && (
                <Link className="btn-pink mt-6 w-full" href={`/academy/${course.slug}/${firstUnfinished.slug}/`}>
                  {done.size ? "Continue course" : "Start course"}
                </Link>
              )}
            </>
          ) : course.pricePence === 0 ? (
            <>
              <p className="mt-4 font-serif text-4xl">Free</p>
              <p className="mt-2 text-sm text-[#cfcfcf]">Create a free account to start, and keep your progress.</p>
              <Link
                className="btn-pink mt-6 w-full"
                href={`/academy/login/?mode=signup&next=${encodeURIComponent(`/academy/${course.slug}/`)}`}
              >
                Start free course
              </Link>
            </>
          ) : (
            <>
              <p className="mt-4 font-serif text-4xl">{formatPrice(course.pricePence)}</p>
              <p className="mt-2 text-sm text-[#cfcfcf]">One-off payment. Lifetime access, yours to keep.</p>
              <form id="buy" action={buyCourse} className="mt-6">
                <input type="hidden" name="course" value={course.slug} />
                <button className="btn-pink w-full">Buy this course</button>
                <WaiverCheckbox missing={query.consent === "required"} />
              </form>
              {!student && (
                <p className="mt-3 text-center text-xs text-[#cfcfcf]">You&rsquo;ll create a free account first.</p>
              )}
            </>
          )}
        </aside>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        {!unlocked && course.pricePence > 0 && membershipEnabled() && (
          <MembershipCard
            member={access.member}
            next={`/academy/${course.slug}/`}
            consentMissing={query.consent === "required"}
          />
        )}
        <DoneForYou />
      </section>
    </>
  );
}
