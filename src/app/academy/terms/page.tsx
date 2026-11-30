import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { AcademyBar } from "../ui";
import { getStudent } from "@/lib/academy/supabase";

export const metadata: Metadata = pageMetadata(
  "MM Academy Terms of Sale",
  "The terms for buying and using MM Academy courses and membership from MM Digital Marketing Limited.",
  "/academy/terms/",
);

// If these change meaningfully, update TERMS_VERSION in ../actions.ts too.
export default async function AcademyTermsPage() {
  const student = await getStudent();
  return (
    <>
      <AcademyBar student={student} />
      <article className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <span className="eyebrow">Legal</span>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">MM Academy terms of sale</h1>
        <p className="mt-3 text-sm text-[#cfcfcf]">Last updated 23rd November 2026</p>

        <div className="academy-lesson mt-8">
          <h2>1. Who we are</h2>
          <p>
            MM Academy is run by MM Digital Marketing Limited, a company registered in England and Wales (company
            number 16994209), registered office Admiral Way, Exeter, Devon, EX2 7GA, United Kingdom. You can contact us
            at <a href="mailto:info@mm-digi.co.uk">info@mm-digi.co.uk</a>.
          </p>
          <p>
            These terms apply when you create an MM Academy account, buy a course or take out a membership. They sit
            alongside our <Link href="/privacy-policy/">website terms and privacy policy</Link>. If anything here
            conflicts with those, these terms apply to the academy.
          </p>

          <h2>2. Your account</h2>
          <ul>
            <li>You need a free account to take any course. Please give accurate details and keep your password private.</li>
            <li>Your account and courses are for you personally. Please don&rsquo;t share your login or let others use your access.</li>
            <li>We may suspend an account that&rsquo;s being shared or misused, after telling you why where we can.</li>
          </ul>

          <h2>3. Buying a course</h2>
          <ul>
            <li>Prices are shown in pounds sterling and include any VAT that applies.</li>
            <li>Payments are taken securely by Stripe. We never see or store your full card details.</li>
            <li>
              When you buy a course it&rsquo;s yours to keep: you can come back to it whenever you like for as long as
              MM Academy runs. If we ever close the academy, we&rsquo;ll give you at least 90 days&rsquo; notice so you
              can finish your courses and save your notes.
            </li>
            <li>We may update and improve course content over time. Courses you&rsquo;ve bought include those updates.</li>
          </ul>

          <h2>4. Membership</h2>
          <ul>
            <li>A membership gives you access to every course in the academy for as long as it stays active.</li>
            <li>It renews automatically each month, and we take payment on the same date each month until you cancel.</li>
            <li>
              You can cancel at any time from your account. You keep access until the end of the month you&rsquo;ve paid
              for, and you won&rsquo;t be charged again.
            </li>
            <li>Courses you bought outright stay yours whether or not you&rsquo;re a member.</li>
            <li>We&rsquo;ll give you at least 30 days&rsquo; notice by email before any change to the membership price.</li>
          </ul>

          <h2>5. Your right to cancel</h2>
          <p>
            Under the Consumer Contracts Regulations 2013 you normally have 14 days to cancel an online purchase.
            Courses and memberships are digital content, so at checkout we ask you to confirm that you want access
            straight away and understand that <strong>your right to cancel ends once access begins</strong>. Access
            begins as soon as your payment goes through.
          </p>
          <p>
            This doesn&rsquo;t affect your other legal rights. If a course is faulty, doesn&rsquo;t work or isn&rsquo;t
            as described, tell us at <a href="mailto:info@mm-digi.co.uk">info@mm-digi.co.uk</a> and we&rsquo;ll fix
            it, or refund you if we can&rsquo;t.
          </p>

          <h2>6. Using the course material</h2>
          <ul>
            <li>
              You&rsquo;re welcome to use what you learn, and any templates or checklists we provide, in your own
              business.
            </li>
            <li>
              The courses, videos, text and downloads belong to MM Digital Marketing Limited. Please don&rsquo;t copy,
              resell, share or publish them, or use them to teach others commercially.
            </li>
          </ul>

          <h2>7. Our responsibility to you</h2>
          <p>
            Our courses share practical marketing advice from our experience as an agency. Results depend on many
            things we can&rsquo;t control, so we can&rsquo;t promise any particular outcome for your business. Nothing
            in these terms limits our liability where it would be unlawful to do so, including for death or personal
            injury caused by negligence, or for fraud. Otherwise, our total liability to you is limited to the amount
            you&rsquo;ve paid us for the course or membership concerned.
          </p>

          <h2>8. Changes to these terms</h2>
          <p>
            We may update these terms from time to time. The version that applies to a purchase is the one you agreed
            to at checkout. We&rsquo;ll email members about any change that affects their membership.
          </p>

          <h2>9. Law</h2>
          <p>
            These terms are governed by the law of England and Wales. If you live elsewhere in the UK, you can also
            bring proceedings in your local courts.
          </p>
        </div>
      </article>
    </>
  );
}
