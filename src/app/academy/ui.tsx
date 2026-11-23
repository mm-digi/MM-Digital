import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { startMembership } from "./actions";
import { formatPrice, membershipPricePence } from "@/lib/academy/courses";

export function AcademyBar({ student }: { student: User | null }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 pt-8 text-sm">
      <Link href="/academy/" className="eyebrow no-underline">MM Academy</Link>
      <nav className="flex gap-5">
        <Link className="text-white no-underline hover:text-[#ff808b]" href="/academy/">All courses</Link>
        {student ? (
          <Link className="text-white no-underline hover:text-[#ff808b]" href="/academy/account/">My courses</Link>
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
