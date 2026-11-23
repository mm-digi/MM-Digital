import Link from "next/link";
import type { Metadata } from "next";
import { ForgotForm } from "../forms";

export const metadata: Metadata = {
  title: "Reset your academy password",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <div className="px-5 py-10 sm:py-24">
      <div className="mx-auto max-w-md mm-card p-8">
        <span className="eyebrow">MM Academy</span>
        <h1 className="mt-3 font-serif text-4xl">Forgotten password</h1>
        <p className="mt-3 text-[#cfcfcf]">Enter your email and we&rsquo;ll send you a link to set a new one.</p>
        <ForgotForm />
        <p className="mt-6 text-sm">
          <Link className="text-[#ff808b]" href="/academy/login/">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}
