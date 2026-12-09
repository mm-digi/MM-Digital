import type { TaskItem } from "@/pixel/types";

// Two more Notion databases under MM DIGITAL HQ: the Monthly Blog Tracker
// (blogs go out on the 2nd of every month) and Client Meeting Notes.

const BLOG_TRACKER = process.env.NOTION_BLOG_TRACKER_ID?.trim() || "3f825a60-b082-809b-a0de-d19b43a19e71";
const MEETING_NOTES = process.env.NOTION_MEETING_NOTES_ID?.trim() || "edd8e272-be05-4d0b-af22-73ffc0b7f188";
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
export function blogsForMonth(rows: BlogRow[], blogDate: string) {
  const month = blogDate.slice(0, 7);
  const clients = [...new Set(rows.map((r) => r.client).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en-GB"));
  return clients.map((client) => {
    const mine = rows.filter((r) => r.client === client);
    const row =
      mine.find((r) => (r.scheduled ?? "").startsWith(month) || (r.published ?? "").startsWith(month)) ??
      mine.find((r) => !r.scheduled && !r.published && r.status !== "Published");
    return row ?? ({ id: "", client, title: "", status: "Not started", about: "", scheduled: null, published: null, url: null, notionUrl: "" } satisfies BlogRow);
  });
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
    "Scheduled date": date(blogDate),
    "Published date": date(status === "Published" ? today : null),
  };
  if (id) return (await notionWrite(`/pages/${id}`, "PATCH", { properties })).id;
  const created = await notionWrite("/pages", "POST", {
    parent: { database_id: BLOG_TRACKER },
    properties: { ...properties, "Blog title": { title: [{ text: { content: `${client} -` } }] }, Client: { select: { name: client } } },
  });
  return created.id;
}

/** The next blog day (the 2nd), counting today if it is the 2nd. */
export function nextBlogDay(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const date = d <= BLOG_DAY ? new Date(Date.UTC(y, m - 1, BLOG_DAY)) : new Date(Date.UTC(y, m, BLOG_DAY));
  const key = date.toISOString().slice(0, 10);
  const days = Math.round((date.getTime() - Date.parse(`${today}T00:00:00Z`)) / 86400_000);
  const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(date);
  return { date: key, days, month };
}

const STAFF_BY_NAME: Record<string, TaskItem["assignee"]> = { max: "max", tash: "tash", mariette: "mariette", natasha: "natasha" };

/** Meetings from Client Meeting Notes, as meeting cards (last 90 days and everything ahead). */
export async function loadMeetingNotes(today: string): Promise<TaskItem[]> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - 90 * 86400_000).toISOString().slice(0, 10);
  const pages = await query(MEETING_NOTES, { filter: { property: "Date", date: { on_or_after: since } } });
  return pages.flatMap((page) => {
    const p = page.properties;
    const start = text(p["Date"]);
    if (!start) return [];
    const date = start.slice(0, 10);
    const time = start.length > 10 ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(new Date(start)) : null;
    const attendees = text(p["Attendees"]);
    const first = attendees.split(",")[0]?.trim().toLowerCase() ?? "";
    const type = text(p["Type"]);
    const title = text(p["Meeting"]) || [text(p["Client"]), type].filter(Boolean).join(" ") || "Client meeting";
    const done = date < today;
    return [
      {
        id: `meeting:${page.id}`,
        title,
        detail: type,
        project: text(p["Client"]) || "General",
        assignee: STAFF_BY_NAME[first] ?? null,
        assigneeName: attendees || "Unassigned",
        priority: "normal",
        status: done ? "done" : "todo",
        kind: "meeting",
        xp: 0,
        source: "notion",
        date,
        time,
        dueLabel: "",
        notionUrl: page.url,
        localPreview: false,
        overdue: false,
        today: date === today,
      } satisfies TaskItem,
    ];
  });
}
