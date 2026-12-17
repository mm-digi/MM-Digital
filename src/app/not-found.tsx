import type { Metadata } from "next";
import Link from "next/link";

// Replaces Next's default 404, which forces a white background behind the
// site's white header and text.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="px-5 py-16 sm:py-28">
      <div className="mx-auto max-w-xl mm-card p-8 text-center sm:p-12">
        <span className="eyebrow mm-eyebrow">404</span>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Page not found</h1>
        <p className="mt-4 text-[#cfcfcf]">
          The page you’re looking for has moved or no longer exists.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link className="btn-pink" href="/">
            Back to home
          </Link>
          <Link
            className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-white/25 px-[26px] font-bold text-white hover:border-[#ff808b]"
            href="/get-in-touch/"
            style={{ color: "#fff", textDecoration: "none" }}
          >
            Get in touch
          </Link>
        </div>
      </div>
    </div>
  );
}
