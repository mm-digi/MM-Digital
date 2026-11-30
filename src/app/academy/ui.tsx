import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { buyBundle, signOut, startMembership } from "./actions";
import { Avatar, avatarUrl, studentName } from "./avatar";
import { bundleFullPrice, bundlePriceFor, formatPrice, membershipPricePence, type Bundle, type Course } from "@/lib/academy/courses";

export function AcademyBar({ student }: { student: User | null }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 pt-8 text-sm">
      <Link href="/academy/" className="eyebrow no-underline">MM Academy</Link>
      <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link className="text-white no-underline hover:text-[#ff808b]" href="/academy/">All courses</Link>
        {student ? (
          <>
            <Link className="text-white no-underline hover:text-[#ff808b]" href="/academy/account/">My courses</Link>
            <Link
              className="flex items-center gap-2 text-white no-underline hover:text-[#ff808b]"
              href="/academy/profile/"
              title="My profile"
            >
              <Avatar name={studentName(student)} url={avatarUrl(student)} size={30} />
              <span className="max-w-[10rem] truncate">{studentName(student).split(" ")[0]}</span>
            </Link>
            <form action={signOut}>
              <button className="cursor-pointer border-0 bg-transparent p-0 text-sm text-[#cfcfcf] hover:text-[#ff808b]">
                Sign out
              </button>
            </form>
          </>
        ) : (
          <Link className="text-white no-underline hover:text-[#ff808b]" href="/academy/login/">Sign in</Link>
        )}
      </nav>
    </div>
  );
}

export function CheckoutUnavailable() {
  return (
    <p className="mx-auto mt-6 max-w-6xl px-5 text-red-400">
      Payments aren&rsquo;t switched on yet. Please check back soon.
    </p>
  );
}

/** "Best value" card for a course bundle, priced for this student. */
export function BundleCard({
  bundle,
  owned,
  next,
  consentMissing,
  signedIn,
}: {
  bundle: Bundle;
  owned: Set<string>;
  next: string;
  consentMissing?: boolean;
  signedIn: boolean;
}) {
  const { price, credit, remaining, offer } = bundlePriceFor(bundle, owned);
  if (!offer) return null;
  const full = bundleFullPrice(bundle);
  const fresh = credit === 0;
  return (
    <div id="bundle" className="box-border scroll-mt-32 rounded-[28px] border border-[#ff808b] p-8 sm:p-10" style={{ background: "linear-gradient(135deg, rgba(255,128,139,0.16), rgba(255,255,255,0.02))" }}>
      <div className="grid items-center gap-8 md:grid-cols-[1fr_300px]">
        <div>
          <span className="eyebrow">Best value</span>
          <h2 className="mt-2 font-serif text-3xl sm:text-4xl">{bundle.title}</h2>
          {bundle.headline && <p className="mt-3 text-lg text-[#e6e6e6]">{bundle.headline}</p>}
          <ul className="mt-6 grid list-none gap-3 p-0 sm:grid-cols-2">
            {bundle.courses.map((c) => (
              <li key={c.slug} className="flex items-center gap-3">
                {c.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local course artwork
                  <img src={c.cover} alt="" style={{ width: 44, height: 44 }} className="shrink-0 object-contain" />
                ) : null}
                <span className={owned.has(c.slug) ? "text-[#cfcfcf] line-through" : "text-white"}>{c.title}</span>
                {owned.has(c.slug) && <span className="text-xs text-[#cfcfcf]">(yours already)</span>}
              </li>
            ))}
          </ul>
        </div>
        <div className="mm-card box-border p-6 text-center">
          {fresh ? (
            <>
              <p className="text-sm text-[#cfcfcf] line-through">{formatPrice(full)} separately</p>
              <p className="font-serif text-5xl">{formatPrice(price)}</p>
              <p className="mt-1 font-bold text-[#ff808b]">Save {formatPrice(full - price)}</p>
            </>
          ) : (
            <>
              <p className="font-serif text-5xl">{formatPrice(price)}</p>
              <p className="mt-2 text-sm text-[#cfcfcf]">
                for your other {remaining.length} courses. We&rsquo;ve taken off the {formatPrice(credit)} you&rsquo;ve already paid.
              </p>
            </>
          )}
          <form action={buyBundle} className="mt-5">
            <input type="hidden" name="bundle" value={bundle.slug} />
            <input type="hidden" name="next" value={next} />
            <button className="btn-pink w-full">
              {fresh ? `Get all ${bundle.courses.length} courses` : `Get the other ${remaining.length}`}
            </button>
            <WaiverCheckbox missing={consentMissing} />
          </form>
          {!signedIn && <p className="mt-3 text-xs text-[#cfcfcf]">You&rsquo;ll create a free account first.</p>}
        </div>
      </div>
    </div>
  );
}

/** Course artwork on a soft pink glow. Falls back to the course initial. */
export function CourseCover({ course, className = "" }: { course: Course; className?: string }) {
  return (
    <div
      className={`box-border flex items-center justify-center overflow-hidden rounded-[28px] border border-white/10 p-8 ${className}`}
      style={{ background: "radial-gradient(circle at 50% 40%, rgba(255,128,139,0.35), rgba(255,128,139,0.06) 60%, rgba(255,255,255,0.02))" }}
    >
      {course.cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- local course artwork
        <img src={course.cover} alt="" className="max-h-full max-w-full object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,0.45)]" />
      ) : (
        <span className="font-serif text-7xl text-[#ff808b]">{course.title[0]}</span>
      )}
    </div>
  );
}

/** Required before checkout: asks for immediate access and waives the 14-day cancellation right. */
export function WaiverCheckbox({ missing }: { missing?: boolean }) {
  return (
    <label className={`mt-4 flex items-start gap-3 text-left text-xs leading-relaxed ${missing ? "text-red-300" : "text-[#cfcfcf]"}`}>
      <input type="checkbox" name="waiver" required className="mt-0.5 shrink-0" />
      <span>
        I agree to the{" "}
        <Link href="/academy/terms/" className="text-[#ff808b]" target="_blank">
          MM Academy terms
        </Link>{" "}
        and want access straight away. I understand I lose my 14-day right to cancel once access begins.
      </span>
    </label>
  );
}

/** Soft prompt for people who'd rather the agency did it for them. */
export function DoneForYou() {
  return (
    <div className="mt-12 rounded-3xl border border-white/15 p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
      <div>
        <p className="font-serif text-2xl">Want us to do this for you?</p>
        <p className="mt-1 text-[#cfcfcf]">The MM Digital team does this every day for businesses like yours.</p>
      </div>
      <Link className="btn-pink mt-4 shrink-0 sm:mt-0" href="/get-in-touch/">Book a free call</Link>
    </div>
  );
}

export function MembershipCard({ member, next, consentMissing }: { member: boolean; next: string; consentMissing?: boolean }) {
  return (
    <div id="membership" className="mm-card flex flex-col gap-4 p-8 md:flex-row md:items-center md:justify-between">
      <div>
        <span className="eyebrow">Membership</span>
        <h2 className="mt-2 font-serif text-3xl">Every course, one monthly price</h2>
        <p className="mt-2 max-w-xl text-[#cfcfcf]">
          Unlock the whole academy, including new courses as they&rsquo;re added, for{" "}
          {formatPrice(membershipPricePence())} a month. Cancel any time. Courses you&rsquo;ve bought outright stay yours.
        </p>
      </div>
      {member ? (
        <Link className="btn-pink shrink-0" href="/academy/account/">You&rsquo;re a member</Link>
      ) : (
        <form action={startMembership} className="shrink-0 md:max-w-xs">
          <input type="hidden" name="next" value={next} />
          <button className="btn-pink w-full">Join for {formatPrice(membershipPricePence())}/month</button>
          <WaiverCheckbox missing={consentMissing} />
        </form>
      )}
    </div>
  );
}
