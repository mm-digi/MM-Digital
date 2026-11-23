import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { canOpenCourse, getStudentAccess } from "@/lib/academy/access";
import { getCourse, getLesson, readLessonHtml } from "@/lib/academy/courses";
import { setLessonComplete } from "../../actions";
import { AcademyBar, DoneForYou } from "../../ui";
import { Templates } from "../../sections";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/academy/[course]/[lesson]">): Promise<Metadata> {
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const course = getCourse(courseSlug);
  const found = course && getLesson(course, lessonSlug);
  if (!course || !found) return {};
  return { title: `${found.lesson.title} · ${course.title}`, robots: { index: false, follow: false } };
}

export default async function LessonPage({ params }: PageProps<"/academy/[course]/[lesson]">) {
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const course = getCourse(courseSlug);
  const found = course && getLesson(course, lessonSlug);
  if (!course || !found) notFound();
  const { lesson, previous, next, number } = found;

  const student = await getStudent();
  const access = await getStudentAccess(student?.id);
  const unlocked = canOpenCourse(access, course);
  if (!unlocked && !lesson.preview) {
    redirect(student ? `/academy/${course.slug}/` : `/academy/login/?next=/academy/${course.slug}/${lesson.slug}/`);
  }

  const html = readLessonHtml(course.slug, lesson.slug);
  const complete = access.completed.get(course.slug)?.has(lesson.slug) || false;

  return (
    <>
      <AcademyBar student={student} />
      <article className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <Link href={`/academy/${course.slug}/`} className="text-sm text-[#cfcfcf] no-underline hover:text-[#ff808b]">
          ← {course.title}
        </Link>
        <p className="eyebrow mt-6">
          Lesson {number} of {course.lessons.length}
        </p>
        <h1 className="mt-2 text-balance font-serif text-3xl sm:text-5xl">{lesson.title}</h1>

        {lesson.video && (
          <div className="mt-8 aspect-video w-full overflow-hidden rounded-2xl bg-white/5">
            <iframe
              src={lesson.video}
              title={lesson.title}
              className="h-full w-full"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        {html ? (
          <div className="academy-lesson mt-8" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          !lesson.video && <p className="mt-8 text-[#cfcfcf]">This lesson is being finished and will appear here soon.</p>
        )}

        {unlocked && course.downloads?.some((d) => d.lesson === lesson.slug) && (
          <section className="mt-10">
            <p className="eyebrow">Template for this lesson</p>
            <Templates course={course} unlocked only={lesson.slug} />
          </section>
        )}

        {unlocked ? (
          <form action={setLessonComplete} className="mt-12">
            <input type="hidden" name="course" value={course.slug} />
            <input type="hidden" name="lesson" value={lesson.slug} />
            <input type="hidden" name="done" value={complete ? "0" : "1"} />
            <button className={complete ? "btn-outline" : "btn-pink"}>
              {complete ? "✓ Completed (undo)" : "Mark lesson complete"}
            </button>
          </form>
        ) : (
          <div className="mm-card mt-12 p-6">
            <p className="font-serif text-2xl">Enjoying this free lesson?</p>
            <Link className="btn-pink mt-4" href={`/academy/${course.slug}/`}>
              {course.pricePence === 0 ? "Create a free account to carry on" : "Get the full course"}
            </Link>
          </div>
        )}

        {!next && <DoneForYou />}

        <nav className="mt-10 flex justify-between gap-4 border-t border-white/10 pt-6 text-sm">
          {previous ? (
            <Link className="text-white no-underline hover:text-[#ff808b]" href={`/academy/${course.slug}/${previous.slug}/`}>
              ← {previous.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (unlocked || next.preview) ? (
            <Link className="text-right text-white no-underline hover:text-[#ff808b]" href={`/academy/${course.slug}/${next.slug}/`}>
              {next.title} →
            </Link>
          ) : (
            <Link className="text-white no-underline hover:text-[#ff808b]" href={`/academy/${course.slug}/`}>Back to course</Link>
          )}
        </nav>
      </article>
    </>
  );
}
