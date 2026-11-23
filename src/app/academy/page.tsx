import Link from "next/link";
import type { Metadata } from "next";
import { getStudent } from "@/lib/academy/supabase";
import { getStudentAccess } from "@/lib/academy/access";
import { formatPrice, listCourses, membershipEnabled, totalMinutes } from "@/lib/academy/courses";
import { pageMetadata } from "@/lib/seo";
import { AcademyBar, CheckoutUnavailable, CourseCover, DoneForYou, MembershipCard } from "./ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata(
  "Online Marketing Courses",
  "MM Academy: practical do-it-yourself marketing courses from a working agency. Start free, then buy the courses you need and keep them for good.",
  "/academy/",
);

export default async function AcademyPage({ searchParams }: PageProps<"/academy">) {
  const params = await searchParams;
  const student = await getStudent();
  const access = await getStudentAccess(student?.id);
  const courses = listCourses();

  return (
    <>
      <AcademyBar student={student} />
      {params.checkout === "unavailable" && <CheckoutUnavailable />}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
        <h1 className="text-balance font-serif text-4xl sm:text-6xl">Learn to market your business yourself</h1>
        <p className="mt-5 max-w-2xl text-lg text-[#cfcfcf]">
          Real strategies from a working agency, not theory. Practical, step-by-step courses from the MM Digital
          team that you work through at your own pace. Start with our free course, then buy the ones you need:
          they&rsquo;re yours to keep.
        </p>

        {membershipEnabled() && (
          <div className="mt-12">
            <MembershipCard member={access.member} next="/academy/" consentMissing={params.consent === "required"} />
          </div>
        )}

        <h2 className="mt-16 font-serif text-3xl">Courses</h2>
        {courses.length === 0 ? (
          <p className="mt-4 text-[#cfcfcf]">New courses are on their way.</p>
        ) : (
          <ul className="mt-6 grid list-none gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => {
              const owned = access.owned.has(course.slug);
              const minutes = totalMinutes(course);
              return (
                <li key={course.slug}>
                  <Link
                    href={`/academy/${course.slug}/`}
                    className="mm-card box-border flex h-full flex-col p-6 text-white no-underline hover:border-[#ff808b]"
                  >
                    <CourseCover course={course} className="mb-5 aspect-[4/3] w-full p-6" />
                    {course.category && <span className="eyebrow">{course.category}</span>}
                    <h3 className="mt-2 font-serif text-2xl">{course.title}</h3>
                    <p className="mt-3 flex-1 text-[#cfcfcf]">{course.summary}</p>
                    <p className="mt-4 text-sm text-[#cfcfcf]">
                      {course.lessons.length} lessons{minutes ? ` · ${minutes} min` : ""}
                      {course.level ? ` · ${course.level}` : ""}
                    </p>
                    <p className="mt-4 font-bold text-[#ff808b]">
                      {course.pricePence === 0
                        ? "Free"
                        : owned
                          ? "Yours to keep"
                          : access.member
                            ? "Included in your membership"
                            : formatPrice(course.pricePence)}
                    </p>
                    {!course.published && <p className="mt-2 text-xs text-yellow-300">Draft: only visible locally</p>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="mx-auto max-w-6xl px-5 pb-16">
        <DoneForYou />
      </section>
    </>
  );
}
