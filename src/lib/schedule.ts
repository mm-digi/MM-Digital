// Blog posts that go live automatically at a set time. Until then the post
// itself returns a 404, its card is removed from every blog slider, and it's
// left out of the sitemap. Add a post here with its UK go-live time (BST is
// +01:00, GMT is +00:00); once the time has passed the entry can be deleted.
export const SCHEDULED_POSTS: Record<string, string> = {
  "local-seo-how-to-get-your-business-found-on-google": "2026-10-02T00:00:00+01:00",
  "christmas-marketing-plan-for-small-businesses": "2026-11-02T00:00:00+00:00",
  "january-marketing-for-small-businesses": "2027-01-02T00:00:00+00:00",
};

// Pages taken off the site for now: they 404 and stay out of the sitemap, but
// the files are kept in content/pages so they can be reworked. Remove a slug
// from here to bring its page back.
export const HIDDEN_PAGES = new Set<string>([
  // Old case studies, to be redone
  "ashmore-building-companys-case-study",
  "the-100-day-plan-companys-case-study",
]);

// Set PREVIEW_SCHEDULED_POSTS=1 in .env.local to see scheduled posts early when
// running the site locally. It is never set on Vercel.
const previewScheduled = process.env.PREVIEW_SCHEDULED_POSTS === "1" && process.env.NODE_ENV !== "production";

export function isUnpublished(slug: string, now = new Date()): boolean {
  if (HIDDEN_PAGES.has(slug)) return true;
  if (previewScheduled) return false;
  const goLive = SCHEDULED_POSTS[slug];
  return Boolean(goLive) && now < new Date(goLive);
}

// Strips the blog cards (`<a class="blog-card" href="/slug/">…</a>`) of any
// post that hasn't gone live yet. Cards never contain another link, so the
// first closing </a> ends the card.
export function hideUnpublishedCards(html: string, now = new Date()): string {
  for (const slug of Object.keys(SCHEDULED_POSTS)) {
    if (!isUnpublished(slug, now)) continue;
    const open = `<a class="blog-card" href="/${slug}/">`;
    let start = html.indexOf(open);
    while (start !== -1) {
      const end = html.indexOf("</a>", start) + "</a>".length;
      html = html.slice(0, start) + html.slice(end).replace(/^\s*\n/, "");
      start = html.indexOf(open);
    }
  }
  return html;
}
