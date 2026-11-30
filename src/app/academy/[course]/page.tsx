import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { canOpenCourse, getStudentAccess } from "@/lib/academy/access";
import { formatPrice, getCourse, listBundles, membershipEnabled, totalMinutes } from "@/lib/academy/courses";
import { GOOGLE_RATING } from "@/lib/academy/proof";
import { AgencyProof, Faq, Templates } from "../sections";
import { pageMetadata } from "@/lib/seo";
import { buyCourse } from "../actions";
import { AcademyBar, BundleCard, CheckoutUnavailable, CourseCover, DoneForYou, MembershipCard, WaiverCheckbox } from "../ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/academy/[course]">): Promise<Metadata> {
  const course = getCourse((await params).course);
  if (!course) return {};
  return pageMetadata(course.title, course.headline || course.summary, `/academy/${course.slug}/`);
}

function Tick() {
  return (
    <span aria-hidden="true" className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff808b] text-sm font-bold text-white">
      ✓
    </span>
  );
}

export default async function CoursePage({ params, searchParams }: PageProps<"/academy/[course]">) {
  const course = getCourse((await params).course);
  if (!course) notFound();
  const query = await searchParams;
  const student = await getStudent();
  const access = await getStudentAccess(student);
  const unlocked = canOpenCourse(access, course);
  const owned = access.owned.has(course.slug);
  const done = access.completed.get(course.slug) || new Set<string>();
  const firstUnfinished = course.lessons.find((l) => !done.has(l.slug)) || course.lessons[0];
  const preview = course.lessons.find((l) => l.preview);
  const minutes = totalMinutes(course);
  const free = course.pricePence === 0;
  const signupHref = `/academy/login/?mode=signup&next=${encodeURIComponent(`/academy/${course.slug}/`)}`;
  const facts = [
    `${course.lessons.length} lessons`,
    minutes ? `About ${minutes} minutes` : null,
    course.level,
    free ? "Free" : "Yours to keep",
  ].filter(Boolean) as string[];

  return (
    <>
      <AcademyBar student={student} />
      {query.checkout === "unavailable" && <CheckoutUnavailable />}

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-6 pt-10 sm:pt-14 md:grid-cols-[1fr_340px]">
        <div>
          {course.category && <span className="eyebrow">{course.category}</span>}
          <h1 className="mt-3 text-balance font-serif text-4xl sm:text-6xl">{course.title}</h1>
          <p className="mt-5 text-balance text-xl text-white sm:text-2xl">{course.headline || course.summary}</p>
          <ul className="mt-6 flex list-none flex-wrap gap-2 p-0">
            {facts.map((fact) => (
              <li key={fact} className="rounded-full border border-white/15 px-3 py-1 text-sm text-[#cfcfcf]">
                {fact}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {unlocked ? (
              firstUnfinished && (
                <Link className="btn-pink" href={`/academy/${course.slug}/${firstUnfinished.slug}/`}>
                  {done.size ? "Continue course" : "Start course"}
                </Link>
              )
            ) : free ? (
              <Link className="btn-pink" href={signupHref}>Start free course</Link>
            ) : (
              <a className="btn-pink" href="#buy">Get the course for {formatPrice(course.pricePence)}</a>
            )}
            {!unlocked && preview && (
              <Link className="btn-outline" href={`/academy/${course.slug}/${preview.slug}/`}>
                Read a free lesson
              </Link>
            )}
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-[#cfcfcf]">
            <span className="text-[#ffc94d]" aria-hidden="true">★★★★★</span>
            MM Digital is rated {GOOGLE_RATING.stars}.0 from {GOOGLE_RATING.count} Google reviews
          </p>
        </div>
        <CourseCover course={course} className="mx-auto aspect-square w-full max-w-[340px]" />
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-12 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <p className="text-lg leading-relaxed text-[#cfcfcf]">{course.description}</p>

          {course.forWho?.length ? (
            <>
              <h2 className="mt-14 font-serif text-3xl">This course is for you if&hellip;</h2>
              <ul className="mt-6 grid list-none gap-4 p-0">
                {course.forWho.map((item) => (
                  <li key={item} className="flex gap-3 text-[#e6e6e6]">
                    <Tick />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {course.outcomes?.length ? (
            <>
              <h2 className="mt-14 font-serif text-3xl">What you&rsquo;ll walk away with</h2>
              <ul className="mt-6 grid list-none gap-4 p-0 sm:grid-cols-2">
                {course.outcomes.map((outcome, i) => (
                  <li key={outcome.title} className="mm-card box-border p-6">
                    <span className="font-serif text-3xl text-[#ff808b]">{String(i + 1).padStart(2, "0")}</span>
                    <p className="mt-2 text-lg font-bold text-white">{outcome.title}</p>
                    <p className="mt-2 text-[#cfcfcf]">{outcome.text}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {course.downloads?.length ? (
            <>
              <h2 className="mt-14 font-serif text-3xl">{unlocked ? "Your templates" : "Templates included"}</h2>
              <p className="mt-3 text-[#cfcfcf]">
                Ready-to-use files that save you hours, yours to keep and reuse.
              </p>
              <Templates course={course} unlocked={unlocked} />
            </>
          ) : null}

          <h2 className="mt-14 font-serif text-3xl">What&rsquo;s inside</h2>
          <ol className="mt-6 grid list-none gap-2 p-0">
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
                      className="flex items-center gap-3 rounded-xl border border-white/15 px-4 py-3 text-white no-underline hover:border-[#ff808b]"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3 text-white/70">{body}</div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-sm text-[#cfcfcf]">Every lesson ends with a practical task, so you build as you learn.</p>

          <AgencyProof />
          <Faq items={course.faq} />
        </div>

        {/* Buy card */}
        <aside id="buy" className="mm-card box-border h-fit scroll-mt-32 p-8 lg:sticky lg:top-32">
          {unlocked ? (
            <>
              <p className="font-serif text-2xl">
                {free
                  ? "You're enrolled"
                  : owned
                    ? "This course is yours to keep"
                    : access.supercharged
                      ? "Included with your MM Digital package"
                      : "Included in your membership"}
              </p>
              <p className="mt-2 text-sm text-[#cfcfcf]">
                {done.size} of {course.lessons.length} lessons complete
              </p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#ff808b]"
                  style={{ width: `${course.lessons.length ? Math.round((done.size / course.lessons.length) * 100) : 0}%` }}
                />
              </div>
              {firstUnfinished && (
                <Link className="btn-pink mt-6 w-full" href={`/academy/${course.slug}/${firstUnfinished.slug}/`}>
                  {done.size ? "Continue course" : "Start course"}
                </Link>
              )}
            </>
          ) : (
            <>
              <p className="font-serif text-5xl">{formatPrice(course.pricePence)}</p>
              <p className="mt-2 text-sm text-[#cfcfcf]">
                {free ? "Create a free account to start." : "One-off payment. No subscription."}
              </p>
              <ul className="mt-6 grid list-none gap-3 p-0 text-sm text-[#e6e6e6]">
                <li className="flex gap-3"><Tick />{course.lessons.length} practical lessons</li>
                <li className="flex gap-3"><Tick />A task at the end of every lesson</li>
                {course.downloads?.length ? (
                  <li className="flex gap-3">
                    <Tick />
                    {course.downloads.length === 1 ? "A ready-to-use template" : `${course.downloads.length} ready-to-use templates`}
                  </li>
                ) : null}
                <li className="flex gap-3"><Tick />Yours to keep, with future updates</li>
                <li className="flex gap-3"><Tick />Work at your own pace, on any device</li>
              </ul>
              {free ? (
                <Link className="btn-pink mt-6 w-full" href={signupHref}>Start free course</Link>
              ) : (
                <form action={buyCourse} className="mt-6">
                  <input type="hidden" name="course" value={course.slug} />
                  <button className="btn-pink w-full">Buy this course</button>
                  <WaiverCheckbox missing={query.consent === "required"} />
                </form>
              )}
              {!student && !free && (
                <p className="mt-3 text-center text-xs text-[#cfcfcf]">You&rsquo;ll create a free account first.</p>
              )}
              <p className="mt-4 text-center text-xs text-[#cfcfcf]">Secure payment by Stripe</p>
            </>
          )}
        </aside>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        {!unlocked &&
          !free &&
          listBundles()
            .filter((b) => b.courses.some((c) => c.slug === course.slug))
            .map((bundle) => (
              <div key={bundle.slug} className="mb-6">
                <BundleCard
                  bundle={bundle}
                  owned={access.owned}
                  next={`/academy/${course.slug}/`}
                  consentMissing={query.consent === "required"}
                  signedIn={!!student}
                />
              </div>
            ))}
        {!unlocked && !free && membershipEnabled() && (
          <MembershipCard member={access.member} next={`/academy/${course.slug}/`} consentMissing={query.consent === "required"} />
        )}
        <DoneForYou />
      </section>
    </>
  );
}
