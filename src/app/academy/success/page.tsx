import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { getCourse } from "@/lib/academy/courses";
import { fulfilCheckout, getStripe, stripeConfigured } from "@/lib/academy/stripe";
import { AcademyBar } from "../ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thank you",
  robots: { index: false, follow: false },
};

export default async function SuccessPage({ searchParams }: PageProps<"/academy/success">) {
  const { session_id } = await searchParams;
  const student = await getStudent();
  if (!student) redirect("/academy/login/?next=/academy/account/");
  if (typeof session_id !== "string" || !stripeConfigured()) redirect("/academy/account/");

  // Record the purchase straight away rather than waiting for the webhook,
  // so the course is unlocked the moment they land here.
  const session = await getStripe().checkout.sessions.retrieve(session_id).catch(() => null);
  if (!session || session.metadata?.academy_user_id !== student.id) redirect("/academy/account/");
  await fulfilCheckout(session);

  const course = session.metadata?.course_slug ? getCourse(session.metadata.course_slug) : null;
  const bundleCourses = (session.metadata?.bundle_courses || "")
    .split(",")
    .map((slug) => getCourse(slug))
    .filter((c) => !!c);
  const isBundle = bundleCourses.length > 0;

  const heading = course ? "The course is yours" : isBundle ? "Your courses are ready" : "Welcome to the membership";
  const message = course
    ? `${course.title} is now in your account, for good.`
    : isBundle
      ? `${bundleCourses.map((c) => c!.title).join(", ")} ${bundleCourses.length === 1 ? "is" : "are"} now in your account, for good.`
      : "Every course in the academy is now unlocked.";

  return (
    <>
      <AcademyBar student={student} />
      <section className="mx-auto max-w-2xl px-5 py-16 text-center sm:py-24">
        <span className="eyebrow">Payment received</span>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">{heading}</h1>
        <p className="mt-5 text-lg text-[#cfcfcf]">{message}</p>
        <Link className="btn-pink mt-8" href={course ? `/academy/${course.slug}/` : "/academy/account/"}>
          {course ? "Start the course" : "Go to my courses"}
        </Link>
      </section>
    </>
  );
}
