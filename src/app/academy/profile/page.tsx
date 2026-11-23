import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { signOut } from "../actions";
import { AcademyBar } from "../ui";
import { avatarUrl, studentName } from "../avatar";
import { ProfileForm } from "./profile-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My profile",
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const student = await getStudent();
  if (!student) redirect("/academy/login/?next=/academy/profile/");
  const name = studentName(student);
  const savedName = (student.user_metadata?.full_name as string | undefined) || "";
  const initials =
    name
      .replace(/@.*/, "")
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";

  return (
    <>
      <AcademyBar student={student} />
      <section className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
        <div className="mm-card p-8">
          <span className="eyebrow">My profile</span>
          <h1 className="mt-3 font-serif text-4xl">{name}</h1>
          <ProfileForm name={savedName} avatar={avatarUrl(student)} initials={initials} />
        </div>

        <div className="mm-card mt-6 p-8">
          <h2 className="font-serif text-2xl">Sign-in details</h2>
          <p className="mt-4 text-sm text-[#cfcfcf]">Email</p>
          <p className="mt-1">{student.email}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="btn-outline" href="/academy/reset-password/">Change password</Link>
            <form action={signOut}>
              <button className="btn-outline">Sign out</button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
