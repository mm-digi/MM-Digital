import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStudent } from "@/lib/academy/supabase";
import { AuthForm } from "../forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Academy sign in",
  robots: { index: false, follow: false },
};

export default async function AcademyLoginPage({ searchParams }: PageProps<"/academy/login">) {
  const params = await searchParams;
  const nextParam = typeof params.next === "string" ? params.next : "";
  const next = nextParam.startsWith("/academy/") ? nextParam : "/academy/account/";
  const signup = params.mode === "signup";
  const error = typeof params.error === "string" ? params.error : undefined;

  if (await getStudent()) redirect(next);

  const switchHref = `/academy/login/?${new URLSearchParams({ ...(signup ? {} : { mode: "signup" }), next })}`;

  return (
    <div className="px-5 py-10 sm:py-24">
      <div className="mx-auto max-w-md mm-card p-8">
        <span className="eyebrow">MM Academy</span>
        <h1 className="mt-3 font-serif text-4xl">{signup ? "Create your account" : "Sign in"}</h1>
        <p className="mt-3 text-[#cfcfcf]">
          {signup
            ? "One account for all your courses and progress."
            : "Pick up your courses where you left off."}
        </p>
        <p className="mt-3 text-sm text-[#cfcfcf]">
          Academy accounts are separate from the MM Digital client dashboard login.
        </p>
        <AuthForm key={signup ? "signup" : "login"} mode={signup ? "signup" : "login"} next={next} initialError={error} />
        <p className="mt-6 text-sm text-[#cfcfcf]">
          {signup ? "Already have an account? " : "New to the academy? "}
          <Link className="text-[#ff808b]" href={switchHref}>
            {signup ? "Sign in" : "Create an account"}
          </Link>
        </p>
        {!signup && (
          <p className="mt-2 text-sm">
            <Link className="text-[#cfcfcf] underline" href="/academy/forgot-password/">
              Forgotten your password?
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
