import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { ResetForm } from "../forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  // The reset email signs the student in before sending them here.
  if (!(await getStudent())) redirect("/academy/forgot-password/");
  return (
    <div className="px-5 py-10 sm:py-24">
      <div className="mx-auto max-w-md mm-card p-8">
        <span className="eyebrow">MM Academy</span>
        <h1 className="mt-3 font-serif text-4xl">Choose a new password</h1>
        <ResetForm />
      </div>
    </div>
  );
}
