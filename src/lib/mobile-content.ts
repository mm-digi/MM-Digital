import { readWpPage } from "@/lib/wp";

// The "Explore MM Digital" side of the app, read from the same pages the
// website shows (content/pages/*.html), so the app keeps up when the site
// changes. Scheduled blog posts are already removed by readWpPage.

const SITE = "https://mm-digi.co.uk";

export type Service = { title: string; body: string; points: string[]; stat: string | null; icon: string | null; photo: string | null };
export type WorkItem = { title: string; photo: string | null; phone: string | null; website: string | null; caseStudy: string | null };
export type BlogPost = { title: string; excerpt: string; date: string | null; image: string | null; url: string };

function text(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&rsquo;|&#8217;/g, "’")
    .replace(/&lsquo;|&#8216;/g, "‘")
    .replace(/&ldquo;|&#8220;/g, "“")
    .replace(/&rdquo;|&#8221;/g, "”")
    .replace(/&hellip;/g, "…")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/\s+/g, " ")
    .trim();
}

function absolute(path: string | null | undefined) {
  if (!path) return null;
  return /^https?:/.test(path) ? path : `${SITE}${path.startsWith("/") ? "" : "/"}${path}`;
}

function blocks(html: string, open: RegExp, close: string) {
  const out: string[] = [];
  for (const match of html.matchAll(open)) {
    const start = match.index ?? 0;
    const end = html.indexOf(close, start);
    if (end > start) out.push(html.slice(start, end + close.length));
  }
  return out;
}

export function getServices(): Service[] {
  const html = readWpPage("digital-services");
  if (!html) return [];
  const icons = new Map<string, string>();
  for (const chip of html.matchAll(/<label class="mds-chip" for="mds-s-(\d+)"><img src="([^"]+)"/g)) icons.set(chip[1], chip[2]);
  return blocks(html, /<article class="mds-detail mds-detail-(\d+)"/g, "</article>").map((article) => {
    const index = article.match(/mds-detail-(\d+)/)?.[1] ?? "";
    return {
      title: text(article.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? ""),
      body: text(article.match(/<p class="mds-body">([\s\S]*?)<\/p>/)?.[1] ?? ""),
      points: [...(article.match(/<ul class="mds-points">([\s\S]*?)<\/ul>/)?.[1] ?? "").matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1])),
      stat: text(article.match(/<p class="mds-stat">([\s\S]*?)<\/p>/)?.[1] ?? "") || null,
      icon: absolute(icons.get(index)),
      photo: absolute(article.match(/mds-detail-photo">\s*<img src="([^"]+)"/)?.[1]),
    };
  }).filter((service) => service.title);
}

export function getWork(): WorkItem[] {
  const html = readWpPage("our-work");
  if (!html) return [];
  return blocks(html, /<article class="mmw-card">/g, "</article>").map((card) => ({
    title: text(card.match(/<h3>([\s\S]*?)<\/h3>/)?.[1] ?? ""),
    photo: absolute(card.match(/background-image:url\('([^']+)'\)/)?.[1]),
    phone: absolute(card.match(/<div class="mmw-phone">\s*<img src="([^"]+)"/)?.[1]),
    website: card.match(/class="mmw-visit" href="([^"]+)"/)?.[1] ?? null,
    caseStudy: absolute(card.match(/class="mmw-study" href="([^"]+)"/)?.[1]),
  })).filter((item) => item.title);
}

export function getBlogPosts(): BlogPost[] {
  const html = readWpPage("blogs");
  if (!html) return [];
  return blocks(html, /<a class="blog-card" href="/g, "</a>").map((card) => {
    const meta = card.match(/<div class="meta">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const spans = [...meta.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => text(m[1]));
    return {
      title: text(card.match(/<h2>([\s\S]*?)<\/h2>/)?.[1] ?? ""),
      excerpt: text(card.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? ""),
      date: spans[spans.length - 1] ?? null,
      image: absolute(card.match(/<img src="([^"]+)"/)?.[1]),
      url: absolute(card.match(/href="([^"]+)"/)?.[1]) ?? SITE,
    };
  }).filter((post) => post.title);
}

// "£3.3M+ revenue generated", "Trusted by 27+ brands"… from the homepage hero.
export function getProof(): string[] {
  const html = readWpPage("home");
  const proof = html?.match(/<div class="mm-hero-proof">([\s\S]*?)<\/div>/)?.[1] ?? "";
  return [...proof.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => text(m[1]));
}

export function getMobileContent() {
  return {
    tagline: "Your Digital Growth Partner",
    intro: "We help ambitious brands scale through strategy, design and performance marketing.",
    proof: getProof(),
    services: getServices(),
    work: getWork(),
    blogs: getBlogPosts(),
    contact: {
      email: "info@mm-digi.co.uk",
      phone: "07880601123",
      bookCall: `${SITE}/get-in-touch/#book-a-call`,
      website: SITE,
    },
    academy: { comingSoon: true, url: `${SITE}/academy/` },
  };
}
