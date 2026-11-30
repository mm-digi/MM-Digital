import Link from "next/link";
import type { Metadata } from "next";
import { getStudent } from "@/lib/academy/supabase";
import { getStudentAccess } from "@/lib/academy/access";
import { formatPrice, listBundles, listCourses, membershipEnabled, totalMinutes, type Course } from "@/lib/academy/courses";
import { GOOGLE_RATING } from "@/lib/academy/proof";
import { pageMetadata } from "@/lib/seo";
import { AcademyBar, BundleCard, CheckoutUnavailable, CourseCover, DoneForYou, MembershipCard } from "./ui";
import { AgencyProof, Faq } from "./sections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata(
  "Online Marketing Courses",
  "MM Academy: practical do-it-yourself marketing courses from a working agency. Start free, then buy the courses you need and keep them for good.",
  "/academy/",
);

const STEPS = [
  { title: "Start free", text: "Take Marketing Foundations and finish with a one-page plan for your business." },
  { title: "Pick what you need", text: "Choose the courses for the channels in your plan. No subscription, no bundles you don't want." },
  { title: "Keep them for good", text: "Every course you buy is yours, with updates included. Come back whenever you need a refresher." },
];

const WHY = [
  { title: "Real agency methods", text: "The same approach we use for paying clients, not theory from a textbook." },
  { title: "Practical tasks", text: "Every lesson ends with a task, so you build your marketing as you learn." },
  { title: "Bite-sized", text: "Short lessons you can fit into a lunch break, on any device." },
  { title: "Plain English", text: "No jargon. Written for business owners, not marketers." },
];

const FAQ = [
  { q: "Do I need any marketing experience?", a: "No. Every course is written for business owners starting out. Begin with the free Marketing Foundations course and take it from there." },
  { q: "Is it a subscription?", a: "No. You pay once for each course you want, and it's yours to keep, including future updates." },
  { q: "How long do the courses take?", a: "Most take around an hour of reading, plus time for the practical tasks. Work through them at whatever pace suits you." },
  { q: "Can I get a refund?", a: "Because you get access straight away, the 14-day cancellation right doesn't apply once you start. If a course is faulty or not as described, we'll fix it or refund you. See our terms for details." },
  { q: "Can you just do it for me?", a: "Yes. That's what MM Digital does every day. Book a free call and we'll talk about what you need." },
];

function priceLabel(course: Course, owned: boolean, member: boolean, supercharged = false) {
  if (course.pricePence === 0) return "Free";
  if (owned) return "Yours to keep";
  if (supercharged) return "Included with your package";
  if (member) return "Included in your membership";
  return formatPrice(course.pricePence);
}

export default async function AcademyPage({ searchParams }: PageProps<"/academy">) {
  const params = await searchParams;
  const student = await getStudent();
  const access = await getStudentAccess(student);
  const courses = listCourses();
  const freeCourse = courses.find((c) => c.pricePence === 0);
  const paid = courses.filter((c) => c.pricePence > 0);
  const collage = paid.filter((c) => c.cover).slice(0, 3);
  const bundles = listBundles();
  const freeHref = freeCourse
    ? student
      ? `/academy/${freeCourse.slug}/`
      : `/academy/login/?mode=signup&next=${encodeURIComponent(`/academy/${freeCourse.slug}/`)}`
    : "#courses";

  return (
    <>
      <AcademyBar student={student} />
      {params.checkout === "unavailable" && <CheckoutUnavailable />}

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-8 pt-10 sm:pt-16 md:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="text-balance font-serif text-4xl sm:text-6xl">Learn to market your business yourself</h1>
          <p className="mt-5 max-w-xl text-balance text-lg text-[#e6e6e6] sm:text-xl">
            Practical courses from a working marketing agency. Short lessons, real tasks, and the same methods we use
            for our clients.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {freeCourse && (
              <Link className="btn-pink" href={freeHref}>Start the free course</Link>
            )}
            <a className="btn-outline" href="#courses">Browse courses</a>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-[#cfcfcf]">
            <span className="text-[#ffc94d]" aria-hidden="true">★★★★★</span>
            MM Digital is rated {GOOGLE_RATING.stars}.0 from {GOOGLE_RATING.count} Google reviews
          </p>
        </div>

        {collage.length > 0 && (
          <div className="relative mx-auto aspect-square w-full max-w-[460px]" aria-hidden="true">
            {collage.map((course, i) => {
              const spots = [
                "left-0 top-[8%] w-[56%] -rotate-6",
                "right-0 top-0 w-[50%] rotate-6",
                "left-[22%] bottom-0 w-[56%] rotate-2",
              ];
              return (
                <div key={course.slug} className={`absolute ${spots[i]} shadow-2xl`}>
                  <CourseCover course={course} className="aspect-square w-full bg-black p-6" />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-12">
        <ol className="grid list-none gap-4 p-0 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="mm-card box-border p-6">
              <span className="font-serif text-3xl text-[#ff808b]">{i + 1}</span>
              <p className="mt-2 text-lg font-bold text-white">{step.title}</p>
              <p className="mt-2 text-[#cfcfcf]">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Free course */}
      {freeCourse && (
        <section className="mx-auto max-w-6xl px-5 py-6">
          <div className="mm-card box-border grid items-center gap-8 overflow-hidden p-8 md:grid-cols-[260px_1fr] md:p-10">
            <CourseCover course={freeCourse} className="mx-auto aspect-square w-full max-w-[260px]" />
            <div>
              <span className="eyebrow">Free course · Start here</span>
              <h2 className="mt-2 font-serif text-3xl sm:text-4xl">{freeCourse.title}</h2>
              <p className="mt-3 text-balance text-lg text-[#e6e6e6]">{freeCourse.headline || freeCourse.summary}</p>
              <p className="mt-3 text-sm text-[#cfcfcf]">
                {freeCourse.lessons.length} lessons · About {totalMinutes(freeCourse)} minutes · Free with an account
              </p>
              <div className="mt-6 flex flex-wrap gap-4">
                <Link className="btn-pink" href={freeHref}>
                  {student ? "Go to the course" : "Start free"}
                </Link>
                <Link className="btn-outline" href={`/academy/${freeCourse.slug}/`}>What&rsquo;s inside</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {membershipEnabled() && (
        <section className="mx-auto max-w-6xl px-5 py-6">
          <MembershipCard member={access.member} next="/academy/" consentMissing={params.consent === "required"} />
        </section>
      )}

      {/* Courses */}
      <section id="courses" className="mx-auto max-w-6xl scroll-mt-32 px-5 py-12">
        <h2 className="font-serif text-3xl sm:text-4xl">The courses</h2>
        <p className="mt-3 max-w-2xl text-[#cfcfcf]">
          One-off payment for each course. Pick the ones that match your plan, and keep them for good.
        </p>
        {paid.length === 0 ? (
          <p className="mt-6 text-[#cfcfcf]">New courses are on their way.</p>
        ) : (
          <ul className="mt-8 grid list-none gap-6 p-0 md:grid-cols-2">
            {paid.map((course) => {
              const owned = access.owned.has(course.slug);
              const minutes = totalMinutes(course);
              return (
                <li key={course.slug}>
                  <Link
                    href={`/academy/${course.slug}/`}
                    className="mm-card box-border grid h-full gap-5 p-6 text-white no-underline hover:border-[#ff808b] sm:grid-cols-[150px_1fr]"
                  >
                    <CourseCover course={course} className="aspect-square w-full max-w-[150px] p-4" />
                    <div className="flex flex-col">
                      {course.category && <span className="eyebrow">{course.category}</span>}
                      <p className="mt-1 font-serif text-2xl text-white">{course.title}</p>
                      <p className="mt-2 flex-1 text-[#cfcfcf]">{course.headline || course.summary}</p>
                      <p className="mt-3 text-sm text-[#cfcfcf]">
                        {course.lessons.length} lessons{minutes ? ` · ${minutes} min` : ""}
                        {course.level ? ` · ${course.level}` : ""}
                      </p>
                      <p className="mt-3 flex items-center justify-between font-bold">
                        <span className="text-[#ff808b]">{priceLabel(course, owned, access.member, access.supercharged)}</span>
                        <span className="text-sm text-white">View course →</span>
                      </p>
                      {!course.published && <p className="mt-2 text-xs text-yellow-300">Draft: only visible locally</p>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {bundles.length > 0 && !access.supercharged && !access.member && (
        <section className="mx-auto max-w-6xl px-5 pb-12">
          {bundles.map((bundle) => (
            <BundleCard
              key={bundle.slug}
              bundle={bundle}
              owned={access.owned}
              next="/academy/"
              consentMissing={params.consent === "required"}
              signedIn={!!student}
            />
          ))}
        </section>
      )}

      {/* Why */}
      <section className="mx-auto max-w-6xl px-5 py-6">
        <h2 className="font-serif text-3xl sm:text-4xl">Why MM Academy</h2>
        <ul className="mt-8 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map((item) => (
            <li key={item.title} className="rounded-2xl border border-white/15 p-6">
              <p className="text-lg font-bold text-white">{item.title}</p>
              <p className="mt-2 text-[#cfcfcf]">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-5">
        <AgencyProof wide />
        <div className="max-w-3xl">
          <Faq items={FAQ} />
          <p className="mt-4 text-sm text-[#cfcfcf]">
            Read the full <Link className="text-[#ff808b]" href="/academy/terms/">MM Academy terms</Link>.
          </p>
        </div>
      </section>

      {/* Final call to action */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="mm-card box-border p-8 text-center sm:p-12">
          <h2 className="text-balance font-serif text-3xl sm:text-4xl">Start with the free course today</h2>
          <p className="mx-auto mt-3 max-w-xl text-[#cfcfcf]">
            An hour from now you could have a one-page marketing plan for your business.
          </p>
          {freeCourse && (
            <Link className="btn-pink mt-6" href={freeHref}>Start the free course</Link>
          )}
        </div>
        <DoneForYou />
      </section>
    </>
  );
}
