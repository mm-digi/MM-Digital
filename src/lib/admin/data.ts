import { createAdminClient } from "@/lib/supabase/admin";
import { clientLight, type ClientLight } from "@/lib/client-health";
import { withPixel } from "@/pixel/lib/db";
import { loadNotion } from "@/pixel/lib/notion";
import { savedClientLights, savedLightNotes } from "@/pixel/lib/lights";
import { savedDisasters, savedMeetingChanges, savedNewsletters, savedSkips, savedSocialPosts, savedSpins, type DisasterLog, type MeetingSkip, type NewsletterLog, type SocialFeed, type Spin } from "@/pixel/lib/team-fun";
import type { TaskItem } from "@/pixel/types";
import type { MeetingChange } from "@/lib/admin/standing";
import { loadBlogs, type BlogRow } from "@/lib/admin/notion-extra";

export type ClientStatus = "active" | "paused" | "lead" | "former";

export type AdminClient = {
  id: string;
  name: string;
  dashboard_slug: string | null;
  status: ClientStatus;
  owner_slug: string | null;
  email_match: string[];
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website: string | null;
  notion_name: string | null;
  notes: string;
  followup_days: number;
  snoozed_until: string | null;
  checked_in_at: string | null;
  checked_in_by: string | null;
  /** Set by "Chase-up not needed". Missing until migration 007 runs. */
  chase_cleared_at?: string | null;
};

export type EmailRow = {
  id: string;
  client_id: string;
  staff_slug: string;
  thread_id: string;
  direction: "out" | "in";
  from_email: string;
  to_emails: string[];
  subject: string;
  snippet: string;
  sent_at: string;
};

export type UrgentRow = {
  id: string;
  client_id: string | null;
  title: string;
  detail: string;
  assignee_slug: string | null;
  due_date: string | null;
  created_by: string;
  created_at: string;
};

export type TeamMeeting = {
  id: string;
  title: string;
  client_id: string | null;
  meeting_date: string;
  start_time: string | null;
  location: string;
  attendees: string[];
  notes: string;
  created_by: string;
};
export type MailboxRow ={ staff_slug: string; email: string; last_synced_at: string | null; last_error: string | null };

export type FollowUp = {
  /** waiting: we emailed and they haven't replied; soon: same, due in a day or two; quiet: no emails either way. */
  kind: "waiting" | "soon" | "quiet";
  days: number;
  dueIn: number;
  lastOut: EmailRow | null;
  lastIn: EmailRow | null;
};

export type ClientSummary = AdminClient & {
  light: ClientLight | null;
  /** Why the light is that colour, if someone said. */
  lightNote: string;
  lastOut: EmailRow | null;
  lastIn: EmailRow | null;
  followUp: FollowUp | null;
  openTasks: TaskItem[];
  nextMeeting: TeamMeeting | null;
};

export type NotionFeed = { tasks: TaskItem[]; blogs: BlogRow[]; message: string | null; live: boolean };

export const QUIET_DAYS = 21;
const DAY = 86400_000;

export function londonToday(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function daysSince(iso: string, now = Date.now()) {
  return Math.floor((now - Date.parse(iso)) / DAY);
}

const squash = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]/g, "");

/** Does this Notion task's Client field point at this client? */
export function taskIsFor(task: TaskItem, client: Pick<AdminClient, "name" | "notion_name">) {
  const names = [client.name, client.notion_name ?? ""].map(squash).filter((n) => n.length >= 3);
  return task.project
    .split(/,\s*/)
    .map(squash)
    .some((project) => project.length >= 3 && names.some((name) => project === name || project.includes(name) || name.includes(project)));
}

type Feed = {
  feed: NotionFeed;
  lights: Record<string, ClientLight>;
  lightNotes: Record<string, string>;
  disasters: DisasterLog;
  spins: Spin[];
  skips: MeetingSkip[];
  meetingChanges: MeetingChange[];
  socials: SocialFeed;
  newsletters: NewsletterLog;
};

// Opening the Pixel office store takes a few seconds, so keep the answer briefly.
// Every click on the admin re-renders the page, and they shouldn't all wait for it.
const FEED_SECONDS = 90;
let feedCache: { at: number; value: Promise<Feed> } | null = null;

/** Drop the kept Notion answer, after Team HQ itself changes something in Notion. */
export function forgetNotionFeed() {
  feedCache = null;
}

/** Notion tasks for the dashboard, de-duplicated (one card per page, not per assignee). */
export function loadNotionFeed(): Promise<Feed> {
  if (feedCache && Date.now() - feedCache.at < FEED_SECONDS * 1000) return feedCache.value;
  const value = readNotionFeed();
  feedCache = { at: Date.now(), value };
  value.then((result) => {
    // Don't hold on to a failure.
    if (!result.feed.live && feedCache?.value === value) feedCache = null;
  });
  return value;
}

async function readNotionFeed(): Promise<Feed> {
  const today = londonToday();
  // Notion holds tasks and blogs. Meetings live in Team HQ.
  const [pixel, blogs] = await Promise.all([readTrackers(today), loadBlogs().catch(() => [] as BlogRow[])]);
  return { ...pixel, feed: { ...pixel.feed, tasks: pixel.feed.tasks.filter((t) => t.kind !== "meeting"), blogs } };
}

async function readTrackers(today: string): Promise<Feed> {
  try {
    return await withPixel(async () => {
      const notion = await loadNotion(today);
      const lights = savedClientLights();
      const lightNotes = savedLightNotes();
      const disasters = savedDisasters();
      const spins = savedSpins();
      const skips = savedSkips();
      const meetingChanges = savedMeetingChanges();
      const socials = savedSocialPosts();
      const newsletters = savedNewsletters();
      const byPage = new Map<string, TaskItem>();
      for (const task of notion.tasks ?? []) {
        const key = task.id.split(":").slice(0, 2).join(":");
        const seen = byPage.get(key);
        if (seen) {
          if (task.assigneeName && !seen.assigneeName.includes(task.assigneeName)) seen.assigneeName += `, ${task.assigneeName}`;
        } else byPage.set(key, { ...task });
      }
      return {
        feed: { tasks: notion.tasks ? [...byPage.values()] : [], blogs: [], message: notion.stateMessage, live: notion.mode !== "demo" },
        lights,
        lightNotes,
        disasters,
        spins,
        skips,
        meetingChanges,
        socials,
        newsletters,
      };
    });
  } catch (error) {
    return {
      feed: { tasks: [], blogs: [], message: error instanceof Error ? error.message : "Notion could not be loaded.", live: false },
      lights: {},
      lightNotes: {},
      disasters: { last: null, history: [], recordDays: 0 },
      spins: [],
      skips: [],
      meetingChanges: [],
      socials: { at: null, posts: [], unmatched: [], errors: [] },
      newsletters: { sends: [], waiting: [], setupDone: [] },
    };
  }
}

export function followUpFor(client: AdminClient, lastOut: EmailRow | null, lastIn: EmailRow | null, today: string, now = Date.now()): FollowUp | null {
  if (client.status !== "active" && client.status !== "lead") return null;
  if (client.snoozed_until && client.snoozed_until >= today) return null;
  if (client.checked_in_at && daysSince(client.checked_in_at, now) < client.followup_days) return null;
  if (!client.email_match.length) return null;
  const cleared = client.chase_cleared_at ?? null;
  if (lastOut && (!lastIn || lastIn.sent_at < lastOut.sent_at)) {
    if (cleared && Date.parse(lastOut.sent_at) <= Date.parse(cleared)) return null;
    const days = daysSince(lastOut.sent_at, now);
    const dueIn = client.followup_days - days;
    if (dueIn <= 0) return { kind: "waiting", days, dueIn: 0, lastOut, lastIn };
    if (dueIn <= 2) return { kind: "soon", days, dueIn, lastOut, lastIn };
    return null;
  }
  const latest = [lastOut, lastIn].filter(Boolean).sort((a, b) => b!.sent_at.localeCompare(a!.sent_at))[0];
  if (!latest) return null;
  const days = daysSince(cleared && cleared > latest.sent_at ? cleared : latest.sent_at, now);
  return days >= QUIET_DAYS ? { kind: "quiet", days, dueIn: 0, lastOut, lastIn } : null;
}

export function tableMissing(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function loadClients() {
  const db = createAdminClient();
  const { data, error } = await db.from("admin_clients").select("*").order("name");
  return { clients: (data ?? []) as AdminClient[], missing: tableMissing(error), error: error?.message ?? null };
}

/** Everything the dashboard shows, in one go. */
export async function loadDashboard() {
  const db = createAdminClient();
  const today = londonToday();
  const since = new Date(Date.now() - 180 * DAY).toISOString();
  const [clientsResult, emailsResult, urgentResult, mailboxResult, notion, teamMeetingsResult] = await Promise.all([
    loadClients(),
    db.from("admin_emails").select("*").gte("sent_at", since).order("sent_at", { ascending: false }).limit(5000),
    db.from("admin_urgent").select("*").is("resolved_at", null).order("created_at", { ascending: false }),
    db.from("admin_mailboxes").select("staff_slug, email, last_synced_at, last_error"),
    loadNotionFeed(),
    db
      .from("admin_meetings")
      .select("*")
      .gte("meeting_date", today)
      .order("meeting_date")
      .order("start_time", { nullsFirst: true })
      .limit(60),
  ]);

  const lastOut = new Map<string, EmailRow>();
  const lastIn = new Map<string, EmailRow>();
  for (const email of (emailsResult.data ?? []) as EmailRow[]) {
    const map = email.direction === "out" ? lastOut : lastIn;
    if (!map.has(email.client_id)) map.set(email.client_id, email);
  }

  // Notion only holds tasks; meetings are the ones booked in Team HQ.
  const openTasks = notion.feed.tasks.filter((t) => t.status !== "done");
  const teamMeetings = (teamMeetingsResult.data ?? []) as TeamMeeting[];

  const clients: ClientSummary[] = clientsResult.clients.map((client) => {
    const out = lastOut.get(client.id) ?? null;
    const inn = lastIn.get(client.id) ?? null;
    return {
      ...client,
      light: client.dashboard_slug ? clientLight(client.dashboard_slug, notion.lights) : null,
      lightNote: client.dashboard_slug ? notion.lightNotes[client.dashboard_slug] ?? "" : "",
      lastOut: out,
      lastIn: inn,
      followUp: followUpFor(client, out, inn, today),
      openTasks: openTasks.filter((t) => taskIsFor(t, client)),
      nextMeeting: teamMeetings.find((m) => m.client_id === client.id) ?? null,
    };
  });

  return {
    today,
    clients,
    missing: clientsResult.missing,
    urgent: (urgentResult.data ?? []) as UrgentRow[],
    mailboxes: (mailboxResult.data ?? []) as MailboxRow[],
    notion: notion.feed,
    blogs: notion.feed.blogs,
    disasters: notion.disasters,
    spins: notion.spins,
    meetingSkips: notion.skips,
    meetingChanges: notion.meetingChanges,
    socials: notion.socials,
    newsletters: notion.newsletters,
    teamMeetings,
    /** False until migration 006 has been run in Supabase. */
    teamMeetingsReady: !teamMeetingsResult.error,
    overdue: openTasks.filter((t) => t.overdue),
    urgentTasks: openTasks.filter((t) => t.priority === "urgent"),
  };
}
