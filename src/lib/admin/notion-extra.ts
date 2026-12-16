// Two more Notion databases under MM DIGITAL HQ: the Monthly Blog Tracker
// (blogs go out on the 2nd of every month) and Client Meeting Notes.

const BLOG_TRACKER = process.env.NOTION_BLOG_TRACKER_ID?.trim() || "3f825a60-b082-809b-a0de-d19b43a19e71";
export const BLOG_DAY = 2;

export type BlogStatus = "Not started" | "Drafting" | "Ready to publish" | "Published";
export type BlogRow = {
  id: string;
  client: string;
  title: string;
  status: BlogStatus;
  about: string;
  scheduled: string | null;
  published: string | null;
  url: string | null;
  notionUrl: string;
};

type Page = { id: string; url: string; archived?: boolean; properties: Record<string, Prop> };
type Prop = {
  type: string;
  title?: { plain_text: string }[];
  rich_text?: { plain_text: string }[];
  select?: { name: string } | null;
  status?: { name: string } | null;
  multi_select?: { name: string }[];
  date?: { start: string } | null;
  url?: string | null;
};

function text(prop?: Prop) {
  if (!prop) return "";
  if (prop.type === "title") return (prop.title ?? []).map((t) => t.plain_text).join("").trim();
  if (prop.type === "rich_text") return (prop.rich_text ?? []).map((t) => t.plain_text).join("").trim();
  if (prop.type === "select") return prop.select?.name ?? "";
  if (prop.type === "status") return prop.status?.name ?? "";
  if (prop.type === "multi_select") return (prop.multi_select ?? []).map((m) => m.name).join(", ");
  if (prop.type === "date") return prop.date?.start ?? "";
  if (prop.type === "url") return prop.url ?? "";
  return "";
}

async function query(database: string, body: object) {
  const token = process.env.NOTION_TOKEN?.trim();
  if (!token) return [];
  const pages: Page[] = [];
  let cursor = "";
  for (let i = 0; i < 5; i++) {
    const response = await fetch(`https://api.notion.com/v1/databases/${database}/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": process.env.NOTION_VERSION?.trim() || "2022-06-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...body, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Notion returned ${response.status} for a tracker.`);
    const data = (await response.json()) as { results: Page[]; has_more: boolean; next_cursor: string | null };
    pages.push(...data.results.filter((p) => !p.archived));
    if (!data.has_more || !data.next_cursor) break;
    cursor = data.next_cursor;
  }
  return pages;
}

export const BLOG_STATUSES: BlogStatus[] = ["Not started", "Drafting", "Ready to publish", "Published"];
/** What the team calls each Notion status. */
export const BLOG_LABEL: Record<BlogStatus, string> = {
  "Not started": "Not done",
  Drafting: "Not done",
  "Ready to publish": "Queued",
  Published: "Live",
};

function toBlog(page: Page): BlogRow {
  const p = page.properties;
  const status = text(p["Status"]) as BlogStatus;
  return {
    id: page.id,
    client: text(p["Client"]) || text(p["Blog title"]).replace(/\s*-\s*$/, ""),
    // The tracker keeps "Client -" until a title is written.
    title: text(p["Blog title"]).replace(/^[^-]*-\s*/, "").trim(),
    status: BLOG_STATUSES.includes(status) ? status : "Not started",
    about: text(p["About"]),
    scheduled: text(p["Scheduled date"]) || null,
    published: text(p["Published date"]) || null,
    url: text(p["Blog URL"]) || null,
    notionUrl: page.url,
  };
}

export async function loadBlogs(): Promise<BlogRow[]> {
  const pages = await query(BLOG_TRACKER, {});
  return pages.map(toBlog).sort((a, b) => a.client.localeCompare(b.client, "en-GB"));
}

/**
 * One blog per client for the coming blog day. A client's row counts if it is
 * scheduled or published that month; otherwise an undated, unpublished row is
 * theirs to fill in. Clients with neither get an empty slot to start.
 */
/**
 * Clients who don't have a blog every month: theirs go up whenever they send one
 * (Richard N Philip, from the user 2026-12-16). They never count towards the blog day.
 */
const AS_AND_WHEN = ["richardnphilip", "richardandphilip", "rnp"];
const squash = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
export const isAsAndWhen = (client: string) => AS_AND_WHEN.includes(squash(client));
/** How a blog client is shown in Team HQ ("RNP" in Notion is Richard N Philip). */
export const blogClientName = (client: string) => (squash(client) === "rnp" ? "Richard N Philip" : client);

/**
 * One row per client for this blog day. Monthly clients always get one (a blank
 * "not started" if Notion has none); as-and-when clients only when there's one
 * this month or one still waiting to go up.
 */
export function blogsForMonth(rows: BlogRow[], blogDate: string) {
  const month = blogDate.slice(0, 7);
  const clients = [...new Set(rows.map((r) => r.client).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en-GB"));
  const thisMonth = (r: BlogRow) => (r.scheduled ?? "").startsWith(month) || (r.published ?? "").startsWith(month);
  const monthly: BlogRow[] = [];
  const asAndWhen: BlogRow[] = [];
  for (const client of clients) {
    const mine = rows.filter((r) => r.client === client);
    if (isAsAndWhen(client)) {
      const row = mine.find((r) => r.status !== "Published") ?? mine.find(thisMonth);
      asAndWhen.push(row ?? { id: "", client, title: "", status: "Published", about: "", scheduled: null, published: null, url: null, notionUrl: "" });
      continue;
    }
    const row = mine.find(thisMonth) ?? mine.find((r) => !r.scheduled && !r.published && r.status !== "Published");
    monthly.push(row ?? { id: "", client, title: "", status: "Not started", about: "", scheduled: null, published: null, url: null, notionUrl: "" });
  }
  return { monthly, asAndWhen };
}

async function notionWrite(path: string, method: "GET" | "PATCH" | "POST", body?: object) {
  const token = process.env.NOTION_TOKEN?.trim();
  if (!token) throw new Error("Notion isn’t connected here.");
  const response = await fetch(`https://api.notion.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": process.env.NOTION_VERSION?.trim() || "2022-06-28",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const data = (await response.json().catch(() => ({}))) as Page & { message?: string };
  if (!response.ok) throw new Error(data.message || `Notion returned ${response.status}.`);
  return data;
}

/**
 * Mark a client's blog for this blog day as not done, queued or live in the
 * Notion tracker. Creates that month's row when there isn't one yet.
 */
export async function setBlogStatus(id: string | null, client: string, status: BlogStatus, blogDate: string, today: string) {
  const date = (value: string | null) => ({ date: value ? { start: value } : null });
  const properties = {
    Status: { status: { name: status } },
    // As-and-when blogs aren't tied to a blog day.
    "Scheduled date": date(isAsAndWhen(client) ? null : blogDate),
    "Published date": date(status === "Published" ? today : null),
  };
  if (id) return (await notionWrite(`/pages/${id}`, "PATCH", { properties })).id;
  const created = await notionWrite("/pages", "POST", {
    parent: { database_id: BLOG_TRACKER },
    properties: { ...properties, "Blog title": { title: [{ text: { content: `${client} -` } }] }, Client: { select: { name: client } } },
  });
  return created.id;
}

/** Team HQ keeps showing a month's blogs until this day, so the queued ones can be marked live. */
export const BLOG_SWITCH_DAY = 15;

/**
 * The blog day the dashboard is about: this month's 2nd until the 14th (it may
 * already have passed, then `past` is true and `days` is negative), and from the
 * 15th the next month's.
 */
export function nextBlogDay(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const date = d < BLOG_SWITCH_DAY ? new Date(Date.UTC(y, m - 1, BLOG_DAY)) : new Date(Date.UTC(y, m, BLOG_DAY));
  const key = date.toISOString().slice(0, 10);
  const days = Math.round((date.getTime() - Date.parse(`${today}T00:00:00Z`)) / 86400_000);
  const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(date);
  return { date: key, days, month, past: days < 0 };
}
