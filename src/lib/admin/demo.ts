import { followUpFor, londonToday, taskIsFor, type AdminClient, type ClientSummary, type EmailRow, type loadDashboard, type loadNotionFeed, type TeamMeeting, type UrgentRow } from "@/lib/admin/data";
import type { BlogRow } from "@/lib/admin/notion-extra";
import type { ClientLight } from "@/lib/client-health";
import type { SocialPost } from "@/pixel/lib/team-fun";
import type { StaffSlug, TaskItem } from "@/pixel/types";

// Team HQ as the App Store reviewer's staff login sees it: made-up clients,
// emails, tasks and meetings in the same shape as the real thing, so the
// page looks and works the same but no real client or team data is shown.
// Nothing here is saved anywhere; every Team HQ action refuses the reviewer.

const DAY_MS = 86_400_000;

const at = (daysAgo: number, hour = 10) => {
  const d = new Date(Date.now() - daysAgo * DAY_MS);
  d.setUTCHours(hour, 15, 0, 0);
  return d.toISOString();
};
const dayIso = (offset: number) => londonToday(new Date(Date.now() + offset * DAY_MS));

/** Demo client ids look like real ones (Team HQ links use UUIDs). */
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function client(n: number, fields: Partial<AdminClient> & Pick<AdminClient, "name">): AdminClient {
  return {
    id: id(n),
    dashboard_slug: null,
    status: "active",
    owner_slug: null,
    email_match: [],
    contact_name: null,
    contact_email: null,
    contact_phone: null,
    website: null,
    notion_name: null,
    notes: "",
    followup_days: 7,
    snoozed_until: null,
    checked_in_at: null,
    checked_in_by: null,
    chase_cleared_at: null,
    ...fields,
  };
}

const CLIENTS: AdminClient[] = [
  client(1, {
    name: "Harbour Lane Bakery",
    dashboard_slug: "demo-harbour-lane-bakery",
    owner_slug: "tash",
    email_match: ["harbourlanebakery.example"],
    contact_name: "Ellie Marsh",
    contact_email: "ellie@harbourlanebakery.example",
    contact_phone: "01234 567890",
    website: "harbourlanebakery.example",
    notes: "Monthly social retainer plus Facebook Ads. Christmas cake orders open in November.",
  }),
  client(2, {
    name: "Northfield Physio",
    dashboard_slug: "demo-northfield-physio",
    owner_slug: "max",
    email_match: ["northfieldphysio.example"],
    contact_name: "Sam Patel",
    contact_email: "sam@northfieldphysio.example",
    website: "northfieldphysio.example",
    notes: "Website and SEO. Wants more online bookings for sports massage.",
  }),
  client(3, {
    name: "Copperleaf Interiors",
    dashboard_slug: "demo-copperleaf-interiors",
    owner_slug: "mariette",
    email_match: ["copperleaf.example"],
    contact_name: "Jo Fenwick",
    contact_email: "jo@copperleaf.example",
    website: "copperleaf.example",
    notes: "Instagram and LinkedIn content. Prefers a call over email.",
  }),
  client(4, {
    name: "Tidewater Surf School",
    owner_slug: "natasha",
    email_match: ["tidewatersurf.example"],
    contact_name: "Kai Morgan",
    contact_email: "kai@tidewatersurf.example",
    website: "tidewatersurf.example",
    notes: "New website going live in the spring.",
  }),
  client(5, {
    name: "Bramble & Rye Café",
    status: "lead",
    owner_slug: "tash",
    email_match: ["brambleandrye.example"],
    contact_name: "Priya Shah",
    contact_email: "priya@brambleandrye.example",
    notes: "Sent a proposal for social media management.",
  }),
  client(6, {
    name: "Oakridge Dental",
    owner_slug: "max",
    email_match: ["oakridgedental.example"],
    contact_name: "Lewis Grant",
    contact_email: "lewis@oakridgedental.example",
    website: "oakridgedental.example",
  }),
];

const LIGHTS: Record<string, ClientLight> = { [id(1)]: "green", [id(2)]: "amber", [id(3)]: "green", [id(4)]: "green", [id(6)]: "red" };
const LIGHT_NOTES: Record<string, string> = {
  [id(2)]: "Asked about results twice this month. Book a review call.",
  [id(6)]: "Unhappy with how long the new booking page is taking.",
};

let emailCount = 0;
function email(clientN: number, staff: StaffSlug, direction: "out" | "in", daysAgo: number, subject: string, snippet: string): EmailRow {
  const c = CLIENTS[clientN - 1];
  const theirs = c.contact_email ?? "hello@example.com";
  const ours = `${staff}@mm-digi.co.uk`;
  emailCount += 1;
  return {
    id: `demo-email-${emailCount}`,
    client_id: c.id,
    staff_slug: staff,
    thread_id: `demo-thread-${clientN}`,
    direction,
    from_email: direction === "out" ? ours : theirs,
    to_emails: [direction === "out" ? theirs : ours],
    subject,
    snippet,
    sent_at: at(daysAgo, direction === "out" ? 9 : 14),
  };
}

// Newest first, like the real query.
function emails(): EmailRow[] {
  emailCount = 0;
  return [
    email(1, "tash", "in", 1, "Re: December content plan", "Love these, can we swap the Tuesday post for the mince pie video?"),
    email(1, "tash", "out", 2, "December content plan", "Hi Ellie, here's the plan for December. Let us know what you think."),
    email(2, "max", "out", 9, "Your November report", "Hi Sam, your November report is attached. Bookings are up 18%."),
    email(4, "natasha", "out", 6, "Homepage design, first look", "Hi Kai, here's the first look at the new homepage."),
    email(5, "tash", "out", 12, "Social media proposal", "Hi Priya, lovely to meet you. Here's the proposal we talked about."),
    email(3, "mariette", "in", 4, "Re: Photos for January", "Perfect, I'll send the new showroom photos over on Friday."),
    email(3, "mariette", "out", 5, "Photos for January", "Hi Jo, could you send any new project photos for January's posts?"),
    email(6, "max", "in", 26, "Re: Booking page", "Thanks Max, we'll wait to hear from you."),
    email(6, "max", "out", 27, "Booking page", "Hi Lewis, quick update on the new booking page."),
  ];
}

function task(n: number, fields: Partial<TaskItem> & Pick<TaskItem, "title" | "project" | "date">, today: string): TaskItem {
  const assignee = fields.assignee ?? null;
  const names: Record<string, string> = { max: "Max", tash: "Tash", mariette: "Mariette", natasha: "Natasha" };
  return {
    id: `demo-task-${n}`,
    detail: "",
    assignee,
    assigneeName: assignee ? names[assignee] : "Unassigned",
    priority: "normal",
    status: "todo",
    kind: "task",
    xp: 10,
    source: "demo",
    time: null,
    dueLabel: "",
    notionUrl: null,
    localPreview: false,
    completedAt: null,
    ...fields,
    overdue: fields.date < today,
    today: fields.date === today,
  };
}

function tasks(today: string): TaskItem[] {
  return [
    task(1, { title: "Schedule Christmas opening hours posts", project: "Harbour Lane Bakery", assignee: "tash", date: today }, today),
    task(2, { title: "Fix contact form email notifications", project: "Northfield Physio", assignee: "max", priority: "urgent", date: today }, today),
    task(3, { title: "Write January Instagram captions", project: "Copperleaf Interiors", assignee: "mariette", date: dayIso(3) }, today),
    task(4, { title: "Upload homepage images to staging", project: "Tidewater Surf School", assignee: "natasha", date: dayIso(-2) }, today),
    task(5, { title: "Send booking page timeline", project: "Oakridge Dental", assignee: "max", date: dayIso(-4) }, today),
    task(6, { title: "Update team photos on the website", project: "General", assignee: "natasha", date: dayIso(5) }, today),
  ];
}

function meetings(): TeamMeeting[] {
  return [
    { id: "demo-meeting-1", title: "Monthly results review", client_id: id(2), meeting_date: dayIso(1), start_time: "11:00", location: "Zoom", attendees: ["max", "tash"], notes: "Go through November's figures and the booking page.", created_by: "max" },
    { id: "demo-meeting-2", title: "Photoshoot planning", client_id: id(3), meeting_date: dayIso(3), start_time: "14:30", location: "Their showroom", attendees: ["mariette"], notes: "", created_by: "mariette" },
    { id: "demo-meeting-3", title: "Website kick-off", client_id: id(4), meeting_date: dayIso(6), start_time: "10:00", location: "Office", attendees: ["natasha", "max"], notes: "", created_by: "natasha" },
  ];
}

function blogs(today: string): BlogRow[] {
  const [y, m, d] = today.split("-").map(Number);
  // Next blog day's month (blogs go out mid-month).
  const month = new Date(Date.UTC(y, d <= 15 ? m - 1 : m, 15)).toISOString().slice(0, 10);
  const row = (n: number, clientName: string, status: BlogRow["status"]): BlogRow => ({
    id: `demo-blog-${n}`,
    client: clientName,
    title: `${clientName} monthly blog`,
    status,
    about: "",
    scheduled: month,
    published: status === "Published" ? month : null,
    url: null,
    notionUrl: "https://www.notion.so/",
  });
  return [row(1, "Harbour Lane Bakery", "Ready to publish"), row(2, "Northfield Physio", "Not started"), row(3, "Copperleaf Interiors", "Ready to publish")];
}

function socialPosts(): SocialPost[] {
  const post = (n: number, slug: string, platform: SocialPost["platform"], daysAgo: number, text: string): SocialPost => ({
    id: `demo-post-${n}`,
    slug,
    platform,
    at: at(daysAgo, 12),
    text,
    url: "",
    type: "post",
  } as SocialPost);
  return [
    post(1, "demo-harbour-lane-bakery", "instagram", 1, "Fresh out of the oven: cinnamon knots 🥐"),
    post(2, "demo-harbour-lane-bakery", "facebook", 2, "Christmas cake orders close on the 18th!"),
    post(3, "demo-harbour-lane-bakery", "instagram", 5, "Behind the scenes on a Saturday morning."),
    post(4, "demo-northfield-physio", "facebook", 16, "Five stretches for desk workers."),
    post(5, "demo-northfield-physio", "instagram", 17, "Meet our new sports massage therapist."),
    post(6, "demo-copperleaf-interiors", "instagram", 3, "Before and after: a Victorian living room."),
    post(7, "demo-copperleaf-interiors", "linkedin", 8, "We're hiring a junior designer."),
  ];
}

function summarise(c: AdminClient, all: EmailRow[], openTasks: TaskItem[], teamMeetings: TeamMeeting[], today: string): ClientSummary {
  const mine = all.filter((e) => e.client_id === c.id);
  const lastOut = mine.find((e) => e.direction === "out") ?? null;
  const lastIn = mine.find((e) => e.direction === "in") ?? null;
  return {
    ...c,
    light: LIGHTS[c.id] ?? null,
    lightNote: LIGHT_NOTES[c.id] ?? "",
    lastOut,
    lastIn,
    followUp: followUpFor(c, lastOut, lastIn, today),
    openTasks: openTasks.filter((t) => taskIsFor(t, c)),
    nextMeeting: teamMeetings.find((m) => m.client_id === c.id) ?? null,
  };
}

function notionFeed(today: string) {
  const posts = socialPosts();
  return {
    feed: { tasks: tasks(today), blogs: blogs(today), message: null, live: false },
    // Lights are keyed by dashboard slug in the real feed.
    lights: Object.fromEntries(CLIENTS.filter((c) => c.dashboard_slug && LIGHTS[c.id]).map((c) => [c.dashboard_slug!, LIGHTS[c.id]])),
    lightNotes: Object.fromEntries(CLIENTS.filter((c) => c.dashboard_slug && LIGHT_NOTES[c.id]).map((c) => [c.dashboard_slug!, LIGHT_NOTES[c.id]])),
    disasters: {
      last: { at: at(12, 15), what: "Posted the bakery's Christmas hours to the physio's page (deleted in 4 minutes)", by: "tash" },
      history: [],
      recordDays: 41,
    },
    spins: [{ id: "demo-spin-1", at: at(3, 16), task: "Tidy the shared Drive", by: "max", who: "natasha" }],
    skips: [],
    meetingChanges: [],
    socials: { at: at(0, 7), posts, unmatched: [], errors: [] },
    newsletters: { sends: [], waiting: [], setupDone: [] },
  } satisfies Awaited<ReturnType<typeof loadNotionFeed>>;
}

/** The whole Team HQ page, in demo form. Same shape as loadDashboard(). */
export function demoDashboard(): Awaited<ReturnType<typeof loadDashboard>> {
  const today = londonToday();
  const notion = notionFeed(today);
  const all = emails();
  const openTasks = notion.feed.tasks.filter((t) => t.status !== "done");
  const teamMeetings = meetings();
  const urgent: UrgentRow[] = [
    {
      id: "demo-urgent-1",
      client_id: id(6),
      title: "Oakridge's booking page shows the wrong opening hours",
      detail: "Saturday should say 9 to 1.",
      assignee_slug: "max",
      due_date: today,
      created_by: "natasha",
      created_at: at(0, 8),
    },
  ];
  return {
    today,
    clients: CLIENTS.map((c) => summarise(c, all, openTasks, teamMeetings, today)),
    missing: false,
    urgent,
    mailboxes: (["max", "tash", "mariette", "natasha"] as const).map((slug) => ({ staff_slug: slug, email: `${slug}@mm-digi.co.uk`, last_synced_at: at(0, new Date().getUTCHours()), last_error: null })),
    notion: notion.feed,
    blogs: notion.feed.blogs,
    disasters: notion.disasters,
    spins: notion.spins,
    meetingSkips: notion.skips,
    meetingChanges: notion.meetingChanges,
    socials: notion.socials,
    newsletters: notion.newsletters,
    teamMeetings,
    teamMeetingsReady: true,
    overdue: openTasks.filter((t) => t.overdue),
    urgentTasks: openTasks.filter((t) => t.priority === "urgent"),
  };
}

export type DemoBrandItem = {
  id: string;
  kind: "colour" | "font" | "link" | "file" | "note";
  label: string;
  value: string;
  file_path: string | null;
  file_type: string | null;
  file_size: number | null;
  created_by: string;
};

/** One demo client's page in Team HQ, or null if the id isn't a demo client. */
export function demoClientPage(clientId: string) {
  const c = CLIENTS.find((x) => x.id === clientId);
  if (!c) return null;
  const today = londonToday();
  const notion = notionFeed(today);
  const all = emails().filter((e) => e.client_id === c.id);
  const urgent = demoDashboard().urgent.filter((u) => u.client_id === c.id);
  const brand: DemoBrandItem[] = [
    { id: "demo-brand-1", kind: "colour", label: "Primary", value: "#1f3a5f", file_path: null, file_type: null, file_size: null, created_by: "tash" },
    { id: "demo-brand-2", kind: "colour", label: "Accent", value: "#f2b880", file_path: null, file_type: null, file_size: null, created_by: "tash" },
    { id: "demo-brand-3", kind: "font", label: "Headings", value: "Playfair Display", file_path: null, file_type: null, file_size: null, created_by: "tash" },
    { id: "demo-brand-4", kind: "note", label: "Tone of voice", value: "Warm, friendly and local. No jargon.", file_path: null, file_type: null, file_size: null, created_by: "tash" },
  ];
  const ownMeetings = meetings()
    .filter((m) => m.client_id === c.id)
    .map((m) => ({ meeting_date: m.meeting_date, start_time: m.start_time, title: m.title }));
  return { client: c, emails: all, urgent, brand, notion, ownMeetings };
}
