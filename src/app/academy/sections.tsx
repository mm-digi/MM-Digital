import { CLIENT_LOGOS, REVIEWS, TEAM } from "@/lib/academy/proof";
import { fileKind, type Course } from "@/lib/academy/courses";

// Blocks shared by the academy homepage and the course sales pages.

/** The MM Digital team, client logos and Google reviews. */
export function AgencyProof({ wide = false }: { wide?: boolean }) {
  return (
    <>
      <h2 className="mt-14 font-serif text-3xl">From a working agency, not a classroom</h2>
      <p className="mt-4 max-w-3xl text-[#cfcfcf]">
        MM Digital is an Exeter marketing agency. We run social media, ads, branding and email for businesses every
        day. These courses share the exact approach we use for clients, written so you can do it yourself.
      </p>
      <ul className={`mt-6 grid list-none gap-5 p-0 sm:grid-cols-2 ${wide ? "lg:grid-cols-4" : ""}`}>
        {TEAM.map((person) => (
          <li key={person.name} className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- local team photo */}
            <img src={person.photo} alt="" width={56} height={56} style={{ width: 56, height: 56 }} className="shrink-0 rounded-full object-cover" />
            <span>
              <span className="block font-bold text-white">{person.name}</span>
              <span className="block text-sm text-[#cfcfcf]">{person.role}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-xs uppercase tracking-[0.18em] text-[#cfcfcf]">Trusted by businesses including</p>
      <ul className={`mt-4 grid list-none grid-cols-2 items-center gap-x-8 gap-y-6 p-0 sm:grid-cols-3 ${wide ? "lg:grid-cols-6" : ""}`}>
        {CLIENT_LOGOS.map((logo) => (
          <li key={logo.name}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local client logo */}
            <img src={logo.src} alt={logo.name} className="mx-auto max-h-20 w-auto max-w-full opacity-90" />
          </li>
        ))}
      </ul>

      <h2 className="mt-14 font-serif text-3xl">What our clients say about MM Digital</h2>
      <ul className="mt-6 grid list-none gap-4 p-0 md:grid-cols-3">
        {REVIEWS.map((review) => (
          <li key={review.name} className="mm-card box-border flex flex-col p-6">
            <span className="text-[#ffc94d]" aria-label="5 out of 5 stars">★★★★★</span>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-[#e6e6e6]">&ldquo;{review.text}&rdquo;</p>
            <p className="mt-4 text-sm font-bold text-white">{review.name}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-[#cfcfcf]">Google reviews of our agency work.</p>
    </>
  );
}

/** Questions that open and close. */
export function Faq({ items, title = "Questions" }: { items?: { q: string; a: string }[]; title?: string }) {
  if (!items?.length) return null;
  return (
    <>
      <h2 className="mt-14 font-serif text-3xl">{title}</h2>
      <div className="mt-6 grid gap-2">
        {items.map((item) => (
          <details key={item.q} className="group rounded-xl border border-white/15 px-5 py-4 open:border-[#ff808b]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-white">
              {item.q}
              <span className="text-xl text-[#ff808b] transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-[#cfcfcf]">{item.a}</p>
          </details>
        ))}
      </div>
    </>
  );
}

/** The course's templates: download buttons for students, "included" for everyone else. */
export function Templates({ course, unlocked, only }: { course: Course; unlocked: boolean; only?: string }) {
  const items = (course.downloads || []).filter((d) => !only || d.lesson === only);
  if (!items.length) return null;
  return (
    <ul className="mt-6 grid list-none gap-3 p-0">
      {items.map((d) => {
        const kind = fileKind(d.file);
        return (
          <li key={d.file} className="mm-card box-border flex flex-wrap items-center gap-4 p-5">
            <span
              aria-hidden="true"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#ff808b]/15 text-xs font-bold text-[#ff808b]"
            >
              {kind === "Spreadsheet" ? "XLSX" : kind === "Word document" ? "DOCX" : "FILE"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-white">{d.title}</span>
              {d.description && <span className="mt-1 block text-sm text-[#cfcfcf]">{d.description}</span>}
              <span className="mt-1 block text-xs text-[#cfcfcf]">{kind}. Works in Excel, Word and Google Docs or Sheets.</span>
            </span>
            {unlocked ? (
              <a className="btn-outline shrink-0" href={`/academy/${course.slug}/download/${encodeURIComponent(d.file)}`} download>
                Download
              </a>
            ) : (
              <span className="shrink-0 text-sm font-bold text-[#ff808b]">Included</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
