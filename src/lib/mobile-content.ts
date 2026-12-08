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

function first(html: string, pattern: RegExp) {
  return text(html.match(pattern)?.[1] ?? "");
}

function listItems(html: string) {
  return [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => text(m[1])).filter(Boolean);
}

export type TeamMember = { name: string; role: string; bio: string; photo: string | null };
export type About = {
  title: string;
  intro: string;
  story: string[];
  teamPhoto: string | null;
  team: TeamMember[];
  overview: string;
  mission: string;
  values: { title: string; text: string }[];
  process: { title: string; text: string }[];
};

// The order the team appears in the app. Anyone new goes on the end.
const TEAM_ORDER = ["Maximilian", "Tash", "Mariette", "Natasha"];

function teamRank(name: string) {
  const index = TEAM_ORDER.indexOf(name.split(" ")[0]);
  return index === -1 ? TEAM_ORDER.length : index;
}

export function getAbout(): About | null {
  const html = readWpPage("about-us");
  if (!html) return null;
  const hero = html.match(/<section class="mma-hero"[\s\S]*?<\/section>/)?.[0] ?? "";
  const heroCopy = hero.match(/<div class="mma-glass mma-copy">([\s\S]*?)<\/div>/)?.[1] ?? "";
  const team = html.match(/<section class="mma-section mma-team"[\s\S]*?<\/section>/)?.[0] ?? "";
  const overview = html.match(/<div class="mma-panel mma-overview">[\s\S]*?<\/blockquote>/)?.[0] ?? "";
  const values = html.match(/<section class="mma-section" aria-labelledby="mma-values-title">[\s\S]*?<\/section>/)?.[0] ?? "";
  // Keep the heading's two lines as the website sets them:
  // "We Create Massive" / "Digital Strategies".
  const h1 = hero.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "";
  const titleLines = [...h1.matchAll(/<span class="mm-line[^"]*">([\s\S]*?)<\/span>/g)].map((m) => text(m[1]));
  return {
    title: titleLines.length ? titleLines.join("\n") : text(h1),
    intro: first(hero, /<p class="mma-lead">([\s\S]*?)<\/p>/),
    story: [...heroCopy.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])),
    teamPhoto: absolute(team.match(/<figure class="mma-team-photo">\s*<img src="([^"]+)"/)?.[1]),
    team: blocks(team, /<li class="mma-person">/g, "</li>").map((person) => ({
      name: first(person, /<h3>([\s\S]*?)<\/h3>/),
      role: first(person, /<span class="mma-person-role">([\s\S]*?)<\/span>/),
      bio: first(person, /<p>([\s\S]*?)<\/p>/),
      photo: absolute(person.match(/<img class="mma-person-face" src="([^"]+)"/)?.[1]),
    })).filter((person) => person.name).sort((a, b) => teamRank(a.name) - teamRank(b.name)),
    overview: first(overview, /<p class="mma-body">([\s\S]*?)<\/p>/),
    mission: first(overview, /<blockquote class="mma-mission">[\s\S]*?<p>([\s\S]*?)<\/p>/),
    values: blocks(values, /<article class="mma-glass mma-value">/g, "</article>").map((card) => ({
      title: first(card, /<h3>([\s\S]*?)<\/h3>/),
      text: first(card, /<p>([\s\S]*?)<\/p>/),
    })).filter((value) => value.title),
    process: blocks(html, /<li class="mma-step">/g, "</li>").map((step) => ({
      title: first(step, /<h3>([\s\S]*?)<\/h3>/),
      text: first(step, /<p>([\s\S]*?)<\/p>/),
    })),
  };
}

export type Plan = {
  name: string;
  tagline: string;
  price: string;
  from: boolean;
  period: string;
  meta: string;
  badge: string | null;
  includedLabel: string;
  included: string[];
  notIncluded: string[];
  details: string;
};
export type Pricing = { title: string; intro: string; plans: Plan[]; faqs: { question: string; answer: string[] }[] };

export function getPricing(): Pricing | null {
  const html = readWpPage("pricing");
  if (!html) return null;
  const hero = html.match(/<section class="mmp-hero"[\s\S]*?<\/section>/)?.[0] ?? "";
  return {
    title: first(hero, /<h1[^>]*>([\s\S]*?)<\/h1>/),
    intro: first(hero, /<p class="mmp-lead">([\s\S]*?)<\/p>/),
    plans: blocks(html, /<article class="mmp-card[^"]*"/g, "</article>").map((card) => {
      const priceHtml = card.match(/<div class="mmp-price">([\s\S]*?)<\/div>/)?.[1] ?? "";
      const lists = [...card.matchAll(/<ul class="mmp-list">([\s\S]*?)<\/ul>/g)].map((m) => m[1]);
      return {
        name: first(card, /<h3>([\s\S]*?)<\/h3>/),
        tagline: first(card, /<p class="mmp-sub">([\s\S]*?)<\/p>/),
        price: text(priceHtml.replace(/<span class="mmp-from">[\s\S]*?<\/span>/, "").replace(/<span>[\s\S]*?<\/span>/, "")),
        from: priceHtml.includes("mmp-from"),
        period: first(priceHtml, /<span>([\s\S]*?)<\/span>/).replace(/^\/\s*/, ""),
        meta: first(card, /<div class="mmp-meta">([\s\S]*?)<\/div>/),
        badge: first(card, /<span class="mmp-badge">([\s\S]*?)<\/span>/) || null,
        includedLabel: first(card, /<div class="mmp-label">([\s\S]*?)<\/div>/) || "What’s included",
        included: listItems(lists[0] ?? ""),
        notIncluded: listItems(lists[1] ?? ""),
        details: first(card, /<p class="mmp-note">([\s\S]*?)<\/p>/),
      };
    }).filter((plan) => plan.name),
    faqs: blocks(html, /<details class="mmp-faq-item">/g, "</details>").map((item) => ({
      question: first(item, /<summary>([\s\S]*?)<\/summary>/),
      answer: [...item.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])),
    })),
  };
}

// Client reviews and the Google rating from the homepage testimonials.
export type Review = { quote: string; name: string; role: string | null };

export function getReviews(): { rating: string; reviews: Review[] } {
  const html = readWpPage("home");
  if (!html) return { rating: "", reviews: [] };
  return {
    rating: first(html, /<div class="mm-quotes-rating">[\s\S]*?<\/span>\s*<span>([\s\S]*?)<\/span>/),
    reviews: blocks(html, /<figure class="mm-quote[^"]*"/g, "</figure>").map((figure) => ({
      quote: text((figure.match(/<blockquote>([\s\S]*?)<\/blockquote>/)?.[1] ?? "").replace(/<button[\s\S]*?<\/button>/g, "")),
      name: first(figure, /<span class="mm-quote-who"><b>([\s\S]*?)<\/b>/),
      role: first(figure, /<small>([\s\S]*?)<\/small>/) || null,
    })).filter((review) => review.quote && review.name),
  };
}

export function getMobileContent() {
  return {
    tagline: "Your Digital Growth Partner",
    intro: "We help ambitious brands scale through strategy, design and performance marketing.",
    proof: getProof(),
    services: getServices(),
    work: getWork(),
    blogs: getBlogPosts(),
    reviews: getReviews(),
    about: getAbout(),
    pricing: getPricing(),
    contact: {
      email: "info@mm-digi.co.uk",
      phone: "07880601123",
      bookCall: `${SITE}/get-in-touch/#book-a-call`,
      website: SITE,
    },
    academy: { comingSoon: true, url: `${SITE}/academy/` },
  };
}
