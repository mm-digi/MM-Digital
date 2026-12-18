import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { CLIENT_DASHBOARDS, DEMO_DASHBOARDS } from "@/lib/clients";
import { loadDashboard, type ClientSummary, type FollowUp, type UrgentRow } from "@/lib/admin/data";
import { STAFF, requireTeamView } from "@/lib/admin/staff";
import { demoDashboard } from "@/lib/admin/demo";
import { syncMailboxes } from "@/lib/admin/sync";
import { agoFromIso, blogMood, daysAgo, emptyLine, ghostTitle, greeting, quietJoke, staffName, waitingJoke, whenDay, who } from "@/lib/admin/words";
import { BLOG_LABEL, BLOG_SWITCH_DAY, blogClientName, blogsForMonth, nextBlogDay } from "@/lib/admin/notion-extra";
import { RECONNECT_MESSAGE } from "@/lib/admin/secret";
import type { TaskItem } from "@/pixel/types";
import { postsForDashboard, type MeetingSkip, type SocialFeed, type SocialPost } from "@/pixel/lib/team-fun";
import { addClient, addMeeting, addTodo, updateMeeting, toggleWeeklyMeeting, changeWeeklyMeeting, addUrgent, chaseNotNeeded, deleteMeeting, disconnectGmail, setBlogStatusForm, importFromNotion, checkSocials, markCheckedIn, resolveUrgent, snoozeClient, syncNow } from "./actions";
import { Cancel, ClientGrid, Submit, type ClientCard } from "./ui";
import { TeamCat, type CatLine } from "./cat";
import { GhostBoard, type Ghost, type Returned } from "./ghosts";
import { ExcuseGenerator } from "./excuse";
import { DisasterCounter, WheelOfResponsibility } from "./fun";
import { exeterWeather } from "@/lib/admin/weather";
import { ExerciseBreak } from "./exercise";
import { PlatformIcon } from "./social-icons";
import { factOfTheDay } from "./facts";
import { breakSoon, standingMeetings, type MeetingChange } from "@/lib/admin/standing";
import { NewslettersCard, newsletterMonth } from "./newsletters";
import { monthProgress } from "@/lib/admin/newsletters";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export const metadata: Metadata = {
  title: "Team HQ",
  robots: { index: false, follow: false },
};

type Props = {
  searchParams: Promise<{ gmail?: string; reason?: string; imported?: string; created?: string; brand?: string; importError?: string; todo?: string; todoFor?: string; todoError?: string }>;
};

function Face({ slug, emoji }: { slug?: string | null; emoji?: string }) {
  if (emoji || !slug) return <span className="ax-face ax-face-emoji">{emoji || "👋"}</span>;
  return <span className={`ax-face ax-p-${slug}`}>{staffName(slug)[0]}</span>;
}

type Meet = {
  key: string;
  date: string;
  time: string | null;
  title: string;
  with: string;
  faces: string[];
  href?: string | null;
  ownId?: string;
  clientId?: string | null;
  /** One week of a standing weekly meeting. */
  weekly?: boolean;
  cancelled?: MeetingSkip | null;
  where?: string;
  notes?: string;
  end?: string;
  extra?: string[];
  guests?: string;
  changed?: MeetingChange | null;
  series?: MeetingChange | null;
};

type MeetingDefaults = { title?: string; date: string; time?: string | null; clientId?: string | null; where?: string; attendees: string[]; notes?: string };

/** The fields of a meeting, for adding one and for editing one. */
function MeetingFields({ clients, defaults: d }: { clients: { id: string; name: string }[]; defaults: MeetingDefaults }) {
  return (
    <>
      <input className="ax-input" name="title" required maxLength={200} placeholder="What’s it for? e.g. Website kick-off" defaultValue={d.title} />
      <div className="ax-form-2">
        <label className="ax-label">
          Day
          <input className="ax-input" type="date" name="meeting_date" required defaultValue={d.date} />
        </label>
        <label className="ax-label">
          Time <small>leave empty for all day</small>
          <input className="ax-input" type="time" name="start_time" defaultValue={d.time?.slice(0, 5) ?? ""} />
        </label>
        <label className="ax-label">
          Client <small>(optional)</small>
          <select className="ax-select" name="client_id" defaultValue={d.clientId ?? ""}>
            <option value="">No client / internal</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="ax-label">
          Where <small>(optional)</small>
          <input className="ax-input" name="location" maxLength={300} placeholder="Office, Zoom link, their place…" defaultValue={d.where} />
        </label>
      </div>
      <fieldset className="ax-label" style={{ border: 0, padding: 0, margin: 0 }}>
        Who’s going?
        <div className="ax-row" style={{ marginTop: 6, flexWrap: "wrap" }}>
          {STAFF.map((s) => (
            <label key={s.slug} className="ax-attend">
              <input type="checkbox" name="attendees" value={s.slug} defaultChecked={d.attendees.includes(s.slug)} />
              <span className={`ax-face ax-face-sm ax-p-${s.slug}`}>{s.name[0]}</span>
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <textarea className="ax-textarea" name="notes" maxLength={2000} placeholder="Notes (optional)" style={{ minHeight: 60 }} defaultValue={d.notes} />
    </>
  );
}

/** Edit one week of a weekly meeting, or every week: bring in people who don't usually come, move the time, change the place. */
function WeeklyEdit({ m }: { m: Meet }) {
  return (
    <details className="ax-meet-edit">
      <summary>✏️ Edit / add people</summary>
      <form action={changeWeeklyMeeting} className="ax-form" style={{ marginTop: 10 }}>
        <input type="hidden" name="key" value={m.key} />
        <fieldset className="ax-label" style={{ border: 0, padding: 0, margin: 0 }}>
          Who’s coming?
          <div className="ax-row" style={{ marginTop: 6, flexWrap: "wrap" }}>
            {STAFF.map((s) => (
              <label key={s.slug} className="ax-attend">
                <input type="checkbox" name="attendees" value={s.slug} defaultChecked={m.faces.includes(s.slug)} />
                <span className={`ax-face ax-face-sm ax-p-${s.slug}`}>{s.name[0]}</span>
                {s.name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="ax-label">
          Anyone else? <small>not on the team, e.g. Josh from Oriels, a new freelancer</small>
          <input className="ax-input" name="guests" maxLength={300} placeholder="Names, separated by commas" defaultValue={m.guests} />
        </label>
        <div className="ax-form-2">
          <label className="ax-label">
            Starts
            <input className="ax-input" type="time" name="time" required defaultValue={m.time?.slice(0, 5) ?? ""} />
          </label>
          <label className="ax-label">
            Ends <small>(optional)</small>
            <input className="ax-input" type="time" name="end" defaultValue={m.end ?? ""} />
          </label>
          <label className="ax-label">
            Where
            <input className="ax-input" name="where" maxLength={300} defaultValue={m.where || "Teams"} />
          </label>
          <label className="ax-label">
            Note <small>(optional)</small>
            <input className="ax-input" name="note" maxLength={300} placeholder="e.g. Josh is joining to talk about the menu" defaultValue={(m.changed ?? m.series)?.note ?? ""} />
          </label>
        </div>
        <fieldset className="ax-label" style={{ border: 0, padding: 0, margin: 0 }}>
          For
          <div className="ax-row" style={{ marginTop: 6, flexWrap: "wrap" }}>
            <label className="ax-attend"><input type="radio" name="scope" value="week" defaultChecked /> Just this week</label>
            <label className="ax-attend"><input type="radio" name="scope" value="always" /> Every week from now</label>
          </div>
        </fieldset>
        <div className="ax-row" style={{ flexWrap: "wrap" }}>
          <Submit className="ax-btn ax-btn-pink" busy="Saving…" close>💾 Save</Submit>
          <Cancel />
        </div>
      </form>
      {(m.changed || m.series) && (
        <div className="ax-row" style={{ marginTop: 10, flexWrap: "wrap" }}>
          {m.changed && (
            <form action={changeWeeklyMeeting}>
              <input type="hidden" name="key" value={m.key} />
              <input type="hidden" name="scope" value="reset" />
              <Submit className="ax-btn ax-btn-sm" busy="…">↩️ Undo this week’s changes</Submit>
            </form>
          )}
          {m.series && (
            <form action={changeWeeklyMeeting}>
              <input type="hidden" name="key" value={m.key} />
              <input type="hidden" name="scope" value="reset-always" />
              <Submit className="ax-btn ax-btn-sm" busy="…">↩️ Back to how it used to be every week</Submit>
            </form>
          )}
        </div>
      )}
    </details>
  );
}

/** Faces for a meeting; people who don't usually come get a little ＋. */
function MeetFaces({ m }: { m: Meet }) {
  if (m.faces.length === 0) return null;
  return (
    <span className="ax-faces" title={m.faces.map((f) => `${staffName(f)}${m.extra?.includes(f) ? " (joining this time)" : ""}`).join(", ")}>
      {m.faces.map((f) => (
        <span key={f} className={`ax-face ax-face-sm ax-p-${f} ${m.extra?.includes(f) ? "is-extra" : ""}`}>{staffName(f)[0]}</span>
      ))}
    </span>
  );
}

const quote = (subject: string) => (subject ? `“${subject.length > 60 ? `${subject.slice(0, 57)}…` : subject}”` : "an email");
const whoAt = (c: ClientSummary) => (who(c) === c.name ? c.name : `${who(c)} at ${c.name}`);

function nudgeWords(c: ClientSummary, f: FollowUp) {
  const actor = f.lastOut?.staff_slug ?? c.owner_slug;
  const name = actor ? staffName(actor) : "Someone";
  if (f.kind === "quiet") {
    const lead = c.owner_slug ? staffName(c.owner_slug) : name;
    return {
      actor: c.owner_slug ?? actor,
      say: `${lead}, check in with ${who(c)}`,
      why: `No emails either way with ${c.name} for ${daysAgo(f.days).replace(" ago", "")}.`,
      joke: quietJoke(c.id),
    };
  }
  if (f.kind === "soon") {
    return {
      actor,
      say: `${name}, email ${who(c)} ${f.dueIn === 1 ? "tomorrow" : "in 2 days"}`,
      why: `If ${whoAt(c)} hasn’t replied to ${quote(f.lastOut?.subject ?? "")} by then.`,
      joke: "",
    };
  }
  return {
    actor,
    say: `${name}, email ${who(c)} today`,
    why: `${name} sent ${quote(f.lastOut?.subject ?? "")} ${daysAgo(f.days)}. No reply from ${whoAt(c)} yet.`,
    joke: waitingJoke(`${c.id}${f.lastOut?.id}`),
  };
}

const NUDGES_SHOWN = 3;

function NudgeItem({ c }: { c: ClientSummary }) {
  const w = nudgeWords(c, c.followUp!);
  return (
    <div className="ax-item">
      <Face slug={w.actor} />
      <div>
        <p className="ax-say">
          <a href={`/team-access/clients/${c.id}/`}>{w.say}</a>
        </p>
        <p className="ax-why">{w.why}</p>
        {w.joke && <p className="ax-joke">{w.joke}</p>}
        <div className="ax-row">
          <form action={markCheckedIn}>
            <input type="hidden" name="id" value={c.id} />
            <Submit className="ax-btn ax-btn-sm ax-btn-pink" busy="Nice…">✓ Done, I chased</Submit>
          </form>
          <form action={chaseNotNeeded}>
            <input type="hidden" name="id" value={c.id} />
            <Submit className="ax-btn ax-btn-sm" busy="Crossing it off…">🙅 Chase-up not needed</Submit>
          </form>
          <form action={snoozeClient}>
            <input type="hidden" name="id" value={c.id} />
            <input type="hidden" name="days" value="7" />
            <Submit className="ax-btn ax-btn-sm" busy="Snoozing…">😴 Snooze a week</Submit>
          </form>
          <ExcuseGenerator name={who(c).split(" ")[0] || "there"} seed={c.name.length} />
        </div>
      </div>
    </div>
  );
}

// How many Socials tiles show on a phone before "Show all".
const SOCIALS_ON_PHONE = 4;

type SocialRow = {
  id: string;
  name: string;
  ig: { last: SocialPost | null; month: number };
  fb: { last: SocialPost | null; month: number };
  li: { last: SocialPost | null; month: number };
  quietDays: number;
};

/** Each client's latest Instagram, Facebook and LinkedIn post, quietest first. Clients with no posts at all are left out. */
function socialRows(clients: ClientSummary[], feed: SocialFeed, now = Date.now()): SocialRow[] {
  const DAY = 86_400_000;
  const side = (posts: SocialPost[]) => ({
    last: posts[0] ?? null,
    month: posts.filter((p) => now - Date.parse(p.at) < 30 * DAY).length,
  });
  return clients
    .filter((c) => c.status === "active" && c.dashboard_slug)
    .map((c) => {
      const posts = postsForDashboard(c.dashboard_slug, feed.posts);
      const ig = side(posts.filter((p) => p.platform === "instagram"));
      const fb = side(posts.filter((p) => p.platform === "facebook"));
      const li = side(posts.filter((p) => p.platform === "linkedin"));
      const latest = posts[0];
      return { id: c.id, name: c.name, ig, fb, li, quietDays: latest ? Math.floor((now - Date.parse(latest.at)) / DAY) : -1 };
    })
    .filter((r) => r.quietDays >= 0)
    .sort((a, b) => b.quietDays - a.quietDays);
}

/** Calendar days (UK time) since the last logged disaster, or null if there's never been one. */
function daysSinceDisaster(at: string | undefined, today: string) {
  if (!at) return null;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(at));
  return Math.max(0, Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86_400_000));
}

/** The Hall of Silence: we emailed last and they haven't replied, longest first. */
function hallOfSilence(clients: ClientSummary[], now = Date.now()) {
  const DAY_MS = 86400_000;
  const ghosts: Ghost[] = clients
    .filter((c) => (c.status === "active" || c.status === "lead") && c.lastOut && !(c.lastIn && c.lastIn.sent_at > c.lastOut.sent_at))
    .filter((c) => !(c.chase_cleared_at && c.chase_cleared_at >= c.lastOut!.sent_at))
    .map((c) => {
      const days = Math.floor((now - Date.parse(c.lastOut!.sent_at)) / DAY_MS);
      return { id: c.id, name: c.name, who: who(c), days, subject: c.lastOut!.subject, title: ghostTitle(days, c.id) };
    })
    .filter((g) => g.days >= 7)
    .sort((a, b) => b.days - a.days)
    .slice(0, 5);
  // Anyone who replied in the last 3 days. The board celebrates them if they were on it last time.
  const returned: Returned[] = clients
    .filter((c) => c.lastIn && now - Date.parse(c.lastIn.sent_at) < 3 * DAY_MS)
    .map((c) => ({ id: c.id, name: c.name, who: who(c) }));
  return { ghosts, returned };
}

function cardFor(c: ClientSummary, me: string | null, today: string): ClientCard {
  let pill: ClientCard["pill"];
  if (c.status === "paused") pill = { kind: "mute", text: "Paused" };
  else if (c.status === "former") pill = { kind: "mute", text: "Former client" };
  else if (!c.email_match.length) pill = { kind: "none", text: "Add their email" };
  else if (c.followUp?.kind === "waiting") pill = { kind: "late", text: `Waiting ${c.followUp.days} days` };
  else if (c.followUp?.kind === "soon") pill = { kind: "wait", text: c.followUp.dueIn === 1 ? "Nudge tomorrow" : "Nudge in 2 days" };
  else if (c.followUp?.kind === "quiet") pill = { kind: "quiet", text: "Gone quiet" };
  else if (c.lastIn) pill = { kind: "ok", text: "All good" };
  else pill = { kind: "ok", text: c.status === "lead" ? "Lead" : "All good" };

  const extras: string[] = [];
  if (c.nextMeeting) extras.push(`📅 Meeting ${whenDay(c.nextMeeting.meeting_date, today)}`);
  if (c.openTasks.length) extras.push(`✅ ${c.openTasks.length} open task${c.openTasks.length === 1 ? "" : "s"}`);
  return {
    id: c.id,
    name: c.name,
    light: c.light,
    lightNote: c.lightNote,
    owner: c.owner_slug,
    ownerName: staffName(c.owner_slug),
    mine: Boolean(me && c.owner_slug === me),
    pill,
    sent: c.lastOut ? `${staffName(c.lastOut.staff_slug)} emailed ${agoFromIso(c.lastOut.sent_at)}` : c.email_match.length ? "No emails from us lately" : "Not tracking emails yet",
    reply: c.lastIn ? `They replied ${agoFromIso(c.lastIn.sent_at)}` : c.lastOut ? "No reply yet" : "",
    extras,
    status: c.status,
  };
}

function minutesAgo(iso: string | null) {
  if (!iso) return "not synced yet";
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return "synced just now";
  if (mins < 60) return `synced ${mins} min ago`;
  if (mins < 60 * 24) return `synced ${Math.round(mins / 60)} h ago`;
  return `synced ${agoFromIso(iso)}`;
}

type Fire = { key: string; say: string; why: string; client?: ClientSummary; urgent?: UrgentRow; task?: TaskItem; face: { slug?: string | null; emoji?: string }; red?: boolean };

export default async function TeamHQ({ searchParams }: Props) {
  const session = await requireTeamView("/team-access/");
  // The App Store reviewer's login sees made-up data and can't change anything.
  const demo = session.demo;
  const params = await searchParams;
  const me = session.staff;
  const myName = me ? staffName(me) : demo ? "App Review team" : session.name || "you";
  const [data, weather] = await Promise.all([demo ? demoDashboard() : loadDashboard(), exeterWeather()]);
  const fact = factOfTheDay(data.today);
  if (!demo) after(() => syncMailboxes(15));

  const byId = new Map(data.clients.map((c) => [c.id, c]));
  const nudges = data.clients
    .filter((c) => c.followUp && c.followUp.kind !== "soon")
    .sort((a, b) => (b.followUp!.kind === "waiting" ? 1 : 0) - (a.followUp!.kind === "waiting" ? 1 : 0) || b.followUp!.days - a.followUp!.days);
  const soon = data.clients.filter((c) => c.followUp?.kind === "soon").sort((a, b) => a.followUp!.dueIn - b.followUp!.dueIn);

  const fires: Fire[] = [
    ...data.urgent.map((u) => {
      const client = u.client_id ? byId.get(u.client_id) : undefined;
      const bits = [
        u.assignee_slug ? `for ${staffName(u.assignee_slug)}` : "for whoever’s free",
        u.due_date ? `due ${whenDay(u.due_date, data.today)}` : "",
        client ? client.name : "",
        `flagged by ${staffName(u.created_by)} ${agoFromIso(u.created_at)}`,
      ].filter(Boolean);
      return { key: u.id, say: u.title, why: bits.join(" · "), urgent: u, client, face: { slug: u.assignee_slug, emoji: u.assignee_slug ? undefined : "🔥" }, red: true };
    }),
    ...data.clients
      .filter((c) => c.light === "red" && c.status === "active")
      .map((c) => ({ key: `red-${c.id}`, say: `${c.name} might be thinking of leaving`, why: "Their light is red in the Pixel office. Time for some extra love.", client: c, face: { emoji: "💔" }, red: true })),
    ...data.urgentTasks.map((t) => ({
      key: t.id,
      say: t.title,
      why: [`Urgent in Notion`, t.assigneeName !== "Unassigned" ? `for ${t.assigneeName}` : "", t.date ? `due ${whenDay(t.date, data.today)}` : "", t.project !== "General" ? t.project : ""].filter(Boolean).join(" · "),
      task: t,
      face: { emoji: "🚨" },
    })),
  ];

  const blogDay = nextBlogDay(data.today);
  const { monthly: blogs, asAndWhen: blogsWhenever } = blogsForMonth(data.blogs, blogDay.date);
  const blogsDone = (status: string) => status === "Ready to publish" || status === "Published";
  const blogsLeft = blogs.filter((b) => !blogsDone(b.status));
  // After the 2nd: queued ones that still want marking live.
  const blogsQueued = blogs.filter((b) => b.status === "Ready to publish");
  const blogsLive = blogs.filter((b) => b.status === "Published").length;
  if (blogs.length && blogsLeft.length && !blogDay.past && blogDay.days <= 5) {
    fires.unshift({
      key: "blogs",
      say: `${blogsLeft.length} ${blogsLeft.length === 1 ? "blog isn’t" : "blogs aren’t"} ready, and they go out ${whenDay(blogDay.date, data.today)}`,
      why: `Still to do: ${blogsLeft.map((b) => b.client).join(", ")}.`,
      face: { emoji: "📝" },
      red: blogDay.days <= 2,
    });
  }

  const weekEnd = new Date(Date.parse(`${data.today}T12:00:00Z`) + 7 * 86400_000).toISOString().slice(0, 10);
  // Meetings booked in Team HQ, plus the standing weekly ones.
  const clientName = new Map(data.clients.map((c) => [c.id, c.name]));
  const skipOf = new Map(data.meetingSkips.map((k) => [k.key, k]));
  // Everything on the calendar, cancelled weeks included (they still show, crossed out).
  const calendar: Meet[] = [
    ...data.teamMeetings.map((m) => ({
      key: m.id,
      date: m.meeting_date,
      time: m.start_time,
      title: m.title,
      with: m.client_id ? clientName.get(m.client_id) ?? "" : "",
      faces: m.attendees,
      ownId: m.id,
      clientId: m.client_id,
      where: m.location,
      notes: m.notes,
    })),
    ...standingMeetings(data.today, 2, undefined, data.meetingChanges).map(({ standing: _s, ...m }) => ({ ...m, weekly: true, cancelled: skipOf.get(m.key) ?? null })),
  ].sort((a, b) => `${a.date}${a.time ?? ""}`.localeCompare(`${b.date}${b.time ?? ""}`));
  const allMeetings = calendar.filter((m) => !m.cancelled);
  const meetingsThisWeek = allMeetings.filter((m) => m.date <= weekEnd);
  const meetingDays = new Map<string, Meet[]>();
  // The weekly team meeting gets one compact line of its own instead of a row every Monday.
  const nextStanding = calendar.find((m) => m.weekly && m.key.startsWith("team-weekly") && !m.cancelled);
  const offSoon = breakSoon(data.today);
  for (const m of calendar.filter((m) => !m.key.startsWith("team-weekly")).slice(0, 40)) meetingDays.set(m.date, [...(meetingDays.get(m.date) ?? []), m]);
  const overdueByPerson = new Map<string, TaskItem[]>();
  for (const t of data.overdue) overdueByPerson.set(t.assigneeName, [...(overdueByPerson.get(t.assigneeName) ?? []), t]);

  const mailboxes = new Map(data.mailboxes.map((m) => [m.staff_slug, m]));
  const mine = me ? mailboxes.get(me) : undefined;
  const cards = data.clients.map((c) => cardFor(c, me, data.today));
  // Today, person by person: their chases, Notion tasks due or late, meetings and fires.
  type TodayItem = { key: string; icon: string; text: string; href?: string; late?: boolean };
  const todayFor = (slug: string): TodayItem[] => {
    const name = staffName(slug);
    const items: TodayItem[] = [];
    for (const f of fires) {
      if (f.urgent?.assignee_slug === slug) items.push({ key: `u-${f.key}`, icon: "🔥", text: f.say, href: "#fires", late: true });
    }
    for (const m of allMeetings) {
      if (m.date === data.today && m.faces.includes(slug)) items.push({ key: `m-${m.key}`, icon: "📅", text: `${m.time ? `${m.time} ` : ""}${m.weekly && m.with && m.title === "Weekly catch-up" ? `${m.with} catch-up` : m.title}`, href: "#meetings" });
    }
    for (const c of nudges) {
      const w = nudgeWords(c, c.followUp!);
      if (w.actor === slug) items.push({ key: `n-${c.id}`, icon: "📬", text: w.say.replace(new RegExp(`^${name}, `), "").replace(/^./, (x) => x.toUpperCase()), href: `/team-access/clients/${c.id}/` });
    }
    for (const t of data.notion.tasks) {
      if (t.status === "done" || !t.date || t.date > data.today) continue;
      if (t.assignee !== slug && !t.assigneeName.split(/,\s*/).includes(name)) continue;
      items.push({ key: `t-${t.id}`, icon: t.overdue ? "⏰" : "✅", text: t.title, href: t.notionUrl ?? undefined, late: t.overdue });
    }
    return items;
  };
  const people = [...STAFF].sort((a, b) => (a.slug === me ? -1 : b.slug === me ? 1 : 0)).map((s) => ({ ...s, items: todayFor(s.slug) }));

  const { ghosts, returned } = hallOfSilence(data.clients);
  const socials = socialRows(data.clients, data.socials);
  const quietSocials = socials.filter((r) => r.quietDays >= 14);

  const summary = [
    nudges.length ? `${nudges.length} ${nudges.length === 1 ? "person" : "people"} to nudge` : "",
    fires.length ? `${fires.length} urgent thing${fires.length === 1 ? "" : "s"}` : "",
    meetingsThisWeek.length ? `${meetingsThisWeek.length} meeting${meetingsThisWeek.length === 1 ? "" : "s"} this week` : "",
  ].filter(Boolean);

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const cat: CatLine[] = [];
  for (const c of nudges.slice(0, 3)) {
    const w = nudgeWords(c, c.followUp!);
    cat.push(
      c.followUp!.kind === "waiting"
        ? { pose: "clipboard", text: `Psst. ${w.say}. It’s been ${c.followUp!.days} days. I’ve been counting.`, href: "#nudges" }
        : { pose: "stars", text: `${c.name} has gone very quiet. Quieter than me at 3am, and I’m never quiet at 3am.`, href: "#nudges" },
    );
  }
  if (blogs.length) {
    const left = blogsLeft.length;
    if (blogDay.past) {
      if (blogsQueued.length)
        cat.push({ pose: "clipboard", text: `${plural(blogsQueued.length, "blog is", "blogs are")} still marked queued from the 2nd. If ${blogsQueued.length === 1 ? "it’s" : "they’re"} up, pop ${blogsQueued.length === 1 ? "it" : "them"} to Live. ${blogsQueued.slice(0, 3).map((b) => b.client).join(", ")}${blogsQueued.length > 3 ? " and friends" : ""}.`, href: "#blogs" });
      else if (left) cat.push({ pose: "clipboard", text: `${plural(left, "blog", "blogs")} from the 2nd never got done. ${blogsLeft.slice(0, 3).map((b) => b.client).join(", ")}, I’m keeping an eye on you.`, href: "#blogs" });
    } else if (!left && blogDay.days === 0) cat.push({ pose: "party", text: `It’s blog day and every single one is out. Treats all round!`, href: "#blogs" });
    else if (!left) cat.push({ pose: "hearts", text: `All ${blogs.length} ${blogDay.month} blogs are ready. I’m so proud I could cough up a hairball.`, href: "#blogs" });
    else if (blogDay.days === 0) cat.push({ pose: "clipboard", text: `It’s blog day and ${plural(left, "blog isn’t", "blogs aren’t")} ready yet. I’ll sit on the keyboard if that helps.`, href: "#blogs" });
    else if (blogDay.days <= 5)
      cat.push({ pose: "clipboard", text: `${plural(left, "blog", "blogs")} still to go, and they go out ${whenDay(blogDay.date, data.today)}. ${blogsLeft.slice(0, 3).map((b) => b.client).join(", ")}${left > 3 ? " and friends" : ""}, I’m looking at you.`, href: "#blogs" });
    else if (blogDay.days > 0 && blogDay.days <= 14) cat.push({ pose: "stars", text: `Blog day is in ${blogDay.days} days. “Plenty of time,” said every cat right before bath time.`, href: "#blogs" });
  }
  if (!demo) {
    const nl = newsletterMonth(data.newsletters, data.today);
    const daysLeft = monthProgress(data.today).left;
    if (nl.target && !nl.left && nl.scheduled) cat.push({ pose: "hearts", text: `Every newsletter’s sent or scheduled. They’ll send themselves while we nap.`, href: "#newsletters" });
    else if (nl.target && !nl.left) cat.push({ pose: "hearts", text: `Every newsletter’s gone out this month. I’ve subscribed to all of them. Twice.`, href: "#newsletters" });
    else if (nl.left && daysLeft <= 7)
      cat.push({ pose: "clipboard", text: `${plural(nl.left, "newsletter", "newsletters")} still to send and ${plural(daysLeft, "day", "days")} left this month. ${nl.rows.filter((r) => r.state !== "done" && r.state !== "booked" && r.perMonth).slice(0, 3).map((r) => r.n.client).join(", ")}, chop chop.`, href: "#newsletters" });
    else if (nl.behind.length) cat.push({ pose: "stars", text: `${nl.behind.map((r) => r.n.client).slice(0, 2).join(" and ")} ${nl.behind.length === 1 ? "is" : "are"} a newsletter behind. I could write one. It would mostly be about tuna.`, href: "#newsletters" });
  }
  const tomorrow = new Date(Date.parse(`${data.today}T12:00:00Z`) + 86400_000).toISOString().slice(0, 10);
  for (const m of allMeetings.filter((m) => m.date === data.today).slice(0, 2)) {
    cat.push({ pose: "clipboard", text: `${m.title}${m.with ? ` with ${m.with}` : ""} today${m.time ? ` at ${m.time}` : ""}. I’ll keep your chair warm.`, href: "#meetings" });
  }
  const firstTomorrow = allMeetings.find((m) => m.date === tomorrow);
  if (firstTomorrow) cat.push({ pose: "stars", text: `Tomorrow: ${firstTomorrow.title}${firstTomorrow.time ? ` at ${firstTomorrow.time}` : ""}. Brush your fur.`, href: "#meetings" });
  if (quietSocials[0]) cat.push({ pose: "stars", text: `${quietSocials[0].name} hasn’t posted on socials for ${quietSocials[0].quietDays} days. I’m available for modelling.`, href: "#socials" });
  if (fires.length) cat.push({ pose: "stars", text: `${plural(fires.length, "urgent thing", "urgent things")} on the list. I’d help, but no thumbs.`, href: "#fires" });
  if (data.overdue.length) cat.push({ pose: "clipboard", text: `${plural(data.overdue.length, "Notion task is", "Notion tasks are")} overdue. I’ve knocked less important things off tables.`, href: "#overdue" });
  const london = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date());
  if (london.find((p) => p.type === "weekday")?.value === "Friday" && Number(london.find((p) => p.type === "hour")?.value) >= 14)
    cat.push({ pose: "party", text: `It’s Friday afternoon! I’ve already clocked off. Lead by example, I say.` });
  if (!nudges.length && !fires.length) cat.push({ pose: "hearts", text: `Nobody to chase and nothing on fire. ${myName}, you’re doing brilliantly. Nap?` });
  if (!cat.length) cat.push({ pose: "hearts", text: `All quiet. I’m going for a nap. Wake me if anything happens.` });

  return (
    <div className="ax">
      <div className="ax-top">
        <div>
          <span className="ax-eyebrow">MM Digital · Team HQ</span>
          <h1 className="ax-hello">{greeting(myName)}</h1>
          <p className="ax-sub">
            {summary.length ? (
              <>
                On the list today:{" "}
                {summary.map((s, i) => (
                  <span key={s}>
                    <b>{s}</b>
                    {i < summary.length - 2 ? ", " : i === summary.length - 2 ? " and " : "."}
                  </span>
                ))}
              </>
            ) : (
              "Nothing needs you right now. Suspiciously calm."
            )}
          </p>
        </div>
        <div className="ax-top-side">
          {weather && (
            <div className="ax-weather" title={`Feels like ${weather.feelsLike}°. ${weather.rainChance}% chance of rain today.`}>
              <span className="ax-weather-icon" aria-hidden>{weather.emoji}</span>
              <span className="ax-weather-temp">{weather.temp}°</span>
              <span className="ax-weather-where">
                Exeter · {weather.label}
                <small>
                  H {weather.high}° · L {weather.low}° · {weather.rainChance}% rain
                </small>
              </span>
              <p className="ax-weather-line">{weather.line}</p>
            </div>
          )}
          <div className="ax-fotd">
            <small>🤯 Fact of the day</small>
            <p className="ax-fotd-fact">{fact}</p>
          </div>
        </div>
      </div>

      {demo && (
        <p className="ax-banner good">
          👋 Demo mode. You’re seeing Team HQ with made-up clients and sample data. Buttons work, but nothing you do here is saved.
        </p>
      )}
      {params.gmail === "connected" && <p className="ax-banner good">📬 Gmail connected. We’re reading the last 60 days of client emails now, so give it a minute.</p>}
      {params.gmail === "error" && <p className="ax-banner bad">😬 Gmail didn’t connect: {params.reason || "something went wrong"}.</p>}
      {params.imported && (
        <p className="ax-banner good">
          🪄 Pulled {params.imported} clients in from Notion{params.created ? ` (new: ${params.created})` : ""}, plus {params.brand ?? 0} brand kit bits. Anything you’d already typed in Team HQ was left alone.
        </p>
      )}
      {params.importError && <p className="ax-banner bad">😬 The Notion import didn’t work: {params.importError}</p>}
      {data.missing && (
        <div className="ax-banner bad">
          <b>One setup step left.</b> Run <code>supabase/migrations/005_staff_admin.sql</code> in the Supabase SQL editor, then refresh. Until then there are no clients to show.
        </div>
      )}

      <div id="todos" className="ax-todo">
        {params.todo && (
          <p className="ax-banner good">
            ✅ “{params.todo}” is on {params.todoFor === "you" ? "your" : `${params.todoFor}’s`} list in Notion. One less thing to remember.
          </p>
        )}
        {params.todoError && <p className="ax-banner bad">😬 Notion didn’t take that to-do: {params.todoError}</p>}
        <div className="ax-stats">
          <a href="#nudges" className={`ax-stat ${nudges.length ? "is-hot" : ""}`}>
            <span className="ax-stat-emoji">📬</span>
            <span className="ax-stat-num">{nudges.length}</span>
            <span className="ax-stat-label">to nudge</span>
          </a>
          <a href="#fires" className={`ax-stat ${fires.length ? "is-hot" : ""}`}>
            <span className="ax-stat-emoji">🔥</span>
            <span className="ax-stat-num">{fires.length}</span>
            <span className="ax-stat-label">urgent</span>
          </a>
          <a href="#meetings" className="ax-stat">
            <span className="ax-stat-emoji">📅</span>
            <span className="ax-stat-num">{meetingsThisWeek.length}</span>
            <span className="ax-stat-label">meetings this week</span>
          </a>
          <a href="#overdue" className="ax-stat">
            <span className="ax-stat-emoji">⏰</span>
            <span className="ax-stat-num">{data.overdue.length}</span>
            <span className="ax-stat-label">overdue tasks</span>
          </a>
          <details className="ax-todo-add" open={Boolean(params.todoError)}>
            <summary className="ax-btn ax-btn-sm ax-btn-pink">＋ Add a to-do</summary>
            <form action={addTodo} className="ax-form ax-card">
              <input className="ax-input" name="title" required maxLength={200} placeholder="What needs doing? e.g. Send Oriels the December report" />
              <div className="ax-form-2">
                <select className="ax-select" name="assignee_slug" defaultValue={me && me !== "max" ? me : "tash"} required>
                  {STAFF.filter((s) => s.slug !== "max").map((s) => (
                    <option key={s.slug} value={s.slug}>{s.slug === me ? `${s.name} (me)` : s.name}</option>
                  ))}
                </select>
                <select className="ax-select" name="client_id" defaultValue="">
                  <option value="">Which client? (optional)</option>
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="ax-form-2">
                <label className="ax-label">
                  Due <small>(optional)</small>
                  <input className="ax-input" type="date" name="due_date" />
                </label>
                <label className="ax-label">
                  Priority
                  <select className="ax-select" name="priority" defaultValue="Medium">
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </label>
              </div>
              <textarea className="ax-textarea" name="detail" maxLength={2000} placeholder="Any details (optional)" style={{ minHeight: 70 }} />
              <p className="ax-why">It goes straight into their Notion task tracker.</p>
              <div className="ax-row"><Submit className="ax-btn ax-btn-pink" busy="Writing it in Notion…" close>✅ Add it</Submit><Cancel /></div>
            </form>
          </details>
        </div>
      </div>

      <section className="ax-today" aria-label="Today, person by person">
        {people.map((p) => (
          <div key={p.slug} className={`ax-card ax-today-card ${p.slug === me ? "is-me" : ""}`}>
            <div className="ax-today-head">
              <span className={`ax-face ax-face-sm ax-p-${p.slug}`}>{p.name[0]}</span>
              <b>{p.slug === me ? "You" : p.name}</b>
              <span className="ax-why">{p.items.length ? `${p.items.length} thing${p.items.length === 1 ? "" : "s"} today` : "Clear"}</span>
            </div>
            {p.items.length === 0 ? (
              <p className="ax-joke">Nothing today.</p>
            ) : (
              <ul className="ax-today-list">
                {p.items.slice(0, 5).map((i) => (
                  <li key={i.key} className={i.late ? "is-late" : ""}>
                    <span aria-hidden>{i.icon}</span>
                    {i.href ? (
                      <a href={i.href} {...(i.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{i.text}</a>
                    ) : (
                      <span>{i.text}</span>
                    )}
                  </li>
                ))}
                {p.items.length > 5 && <li className="ax-today-more">and {p.items.length - 5} more</li>}
              </ul>
            )}
          </div>
        ))}
      </section>

      <div className="ax-fun">
        <DisasterCounter log={data.disasters} days={daysSinceDisaster(data.disasters.last?.at, data.today)} />
        <WheelOfResponsibility spins={data.spins} />
      </div>

      <div className="ax-layout ax-level">
        <div className="ax-main">
          <section id="nudges" className="ax-card ax-section">
            <div className="ax-head">
              <h2>Who needs a nudge</h2>
              <p>No reply in a week, or gone quiet</p>
            </div>
            <div className="ax-list">
              {nudges.length === 0 && (
                <div className="ax-empty">
                  <span>😇</span>
                  {emptyLine("checkins", data.today)}
                </div>
              )}
              {nudges.slice(0, NUDGES_SHOWN).map((c) => (
                <NudgeItem key={c.id} c={c} />
              ))}
              {nudges.length > NUDGES_SHOWN && (
                <details className="ax-more">
                  <summary className="ax-btn ax-btn-sm">
                    Show {nudges.length - NUDGES_SHOWN} more ▾
                  </summary>
                  <div className="ax-list" style={{ marginTop: 10 }}>
                    {nudges.slice(NUDGES_SHOWN).map((c) => (
                      <NudgeItem key={c.id} c={c} />
                    ))}
                  </div>
                </details>
              )}
              {soon.length > 0 && (
                <>
                  <p className="ax-why" style={{ marginTop: 10 }}>Coming up</p>
                  {soon.map((c) => {
                    const w = nudgeWords(c, c.followUp!);
                    return (
                      <div key={c.id} className="ax-item is-soon">
                        <Face slug={w.actor} />
                        <div>
                          <p className="ax-say" style={{ fontSize: 17 }}>
                            <a href={`/team-access/clients/${c.id}/`}>{w.say}</a>
                          </p>
                          <p className="ax-why">{w.why}</p>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </section>
        </div>

        <div className="ax-side">
          <section id="fires" className="ax-card ax-section">
            <div className="ax-head">
              <h2>Urgent</h2>
              <p>Fires, red lights and urgent Notion tasks</p>
            </div>
            <div className="ax-list">
              {fires.length === 0 && (
                <div className="ax-empty">
                  <span>🧯</span>
                  {emptyLine("urgent", data.today)}
                </div>
              )}
              {fires.map((f) => (
                <div key={f.key} className={`ax-item ${f.red ? "is-red" : ""}`}>
                  <Face slug={f.face.slug} emoji={f.face.emoji} />
                  <div>
                    <p className="ax-say" style={{ fontSize: 17 }}>{f.say}</p>
                    <p className="ax-why">{f.why}</p>
                    {f.urgent?.detail && <p className="ax-joke" style={{ fontStyle: "normal" }}>{f.urgent.detail}</p>}
                    <div className="ax-row">
                      {f.urgent && (
                        <form action={resolveUrgent}>
                          <input type="hidden" name="id" value={f.urgent.id} />
                          <Submit className="ax-btn ax-btn-sm ax-btn-pink" busy="Putting it out…">✓ Sorted</Submit>
                        </form>
                      )}
                      {f.client && <a className="ax-btn ax-btn-sm" href={`/team-access/clients/${f.client.id}/`}>Open {f.client.name}</a>}
                      {f.task?.notionUrl && <a className="ax-btn ax-btn-sm" href={f.task.notionUrl} target="_blank" rel="noreferrer">Open in Notion ↗</a>}
                    </div>
                  </div>
                </div>
              ))}
              <details style={{ marginTop: 6 }}>
                <summary className="ax-btn ax-btn-sm">＋ Flag something urgent</summary>
                <form action={addUrgent} className="ax-form" style={{ marginTop: 14 }}>
                  <input className="ax-input" name="title" required maxLength={200} placeholder="What’s on fire? e.g. Auric’s website is down" />
                  <div className="ax-form-2">
                    <select className="ax-select" name="client_id" defaultValue="">
                      <option value="">Which client? (optional)</option>
                      {data.clients.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <select className="ax-select" name="assignee_slug" defaultValue={me ?? ""}>
                      <option value="">Who’s on it?</option>
                      {STAFF.map((s) => (
                        <option key={s.slug} value={s.slug}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <label className="ax-label">
                    Needs doing by <small>(optional)</small>
                    <input className="ax-input" type="date" name="due_date" />
                  </label>
                  <textarea className="ax-textarea" name="detail" maxLength={2000} placeholder="Anything else the team should know" style={{ minHeight: 70 }} />
                  <div className="ax-row"><Submit className="ax-btn ax-btn-pink" busy="Raising the alarm…" close>🔥 Flag it</Submit><Cancel /></div>
                </form>
              </details>
            </div>
          </section>
        </div>

        <aside className="ax-side">
          <ExerciseBreak />
        </aside>
      </div>

      <section id="meetings" className="ax-card ax-section ax-meetings">
        <div className="ax-head">
          <h2>Meetings</h2>
          <p>Booked here in Team HQ</p>
        </div>
        {nextStanding && (
          <>
            <div className="ax-standing">
              <MeetFaces m={nextStanding} />
              <span>
                <b>🔁 Weekly team meeting</b>
                <span className="ax-why">
                  Mondays at {nextStanding.time} · next {whenDay(nextStanding.date, data.today).replace(/^on /, "")}
                  {nextStanding.changed ? " · ✏️ changed that week" : ""}
                </span>
                {(nextStanding.extra?.length || nextStanding.guests) && (
                  <span className="ax-why">
                    👋 Also coming: {[...(nextStanding.extra ?? []).map(staffName), ...(nextStanding.guests ? [nextStanding.guests] : [])].join(", ")}
                  </span>
                )}
                {(nextStanding.changed ?? nextStanding.series)?.note && <span className="ax-why">{(nextStanding.changed ?? nextStanding.series)?.note}</span>}
              </span>
            </div>
            <WeeklyEdit m={nextStanding} />
          </>
        )}
        {offSoon && (
          <p className="ax-joke" style={{ margin: "10px 0 12px" }}>
            🎄 {offSoon.label}: we’re off {new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${offSoon.from}T12:00:00Z`))} to {new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${offSoon.to}T12:00:00Z`))}, so the weekly meetings skip those weeks.
          </p>
        )}
        {meetingDays.size === 0 ? (
          // The weekly meeting line already fills the card, so only say "none booked" without it.
          !nextStanding && <div className="ax-empty">
            <span>🌴</span>
            {emptyLine("meetings", data.today)}
          </div>
        ) : (
          <div className="ax-days">
            {[...meetingDays.entries()].slice(0, 10).map(([day, list]) => (
              <div key={day} className="ax-day">
                <div className="ax-day-name">
                  {whenDay(day, data.today).replace(/^on /, "")}
                  <small>{new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`))}</small>
                </div>
                <div>
                  {list.map((m) => {
                    const body = (
                      <>
                        <span className="ax-time">{m.time ?? "All day"}</span>
                        <MeetFaces m={m} />
                        <span>
                          <b>{m.title}</b>
                          {m.with && <span className="ax-why" style={{ display: "inline", marginLeft: 6 }}>with {m.with}</span>}
                          {(m.extra?.length || m.guests) && (
                            <span className="ax-why" style={{ display: "block", marginTop: 2 }}>
                              👋 Also coming: {[...(m.extra ?? []).map(staffName), ...(m.guests ? [m.guests] : [])].join(", ")}
                            </span>
                          )}
                          {m.where && <span className="ax-why" style={{ display: "block", marginTop: 2 }}>📍 {m.where}</span>}
                          {m.notes && <span className="ax-why" style={{ display: "block", marginTop: 2 }}>{m.notes}</span>}
                        </span>
                      </>
                    );
                    if (m.weekly) {
                      return (
                        <div key={m.key} className={`ax-meet-own ${m.cancelled ? "is-cancelled" : ""}`}>
                          <div className="ax-meet">
                            {body}
                            {m.cancelled && (
                              <form action={toggleWeeklyMeeting} style={{ marginLeft: "auto" }}>
                                <input type="hidden" name="key" value={m.key} />
                                <Submit className="ax-btn ax-btn-sm" busy="…">↩️ It’s back on</Submit>
                              </form>
                            )}
                          </div>
                          {m.cancelled ? (
                            <p className="ax-cancelled-note">
                              🚫 Cancelled this week by {staffName(m.cancelled.by)}
                              {m.cancelled.reason ? `: ${m.cancelled.reason}` : ""}
                            </p>
                          ) : (
                            <>
                            <WeeklyEdit m={m} />
                            <details className="ax-meet-edit">
                              <summary>🚫 Cancel this week</summary>
                              <form action={toggleWeeklyMeeting} className="ax-form" style={{ marginTop: 10 }}>
                                <input type="hidden" name="key" value={m.key} />
                                <input className="ax-input" name="reason" maxLength={200} placeholder="Why? (optional) e.g. Oriels don’t need one this week" />
                                <div className="ax-row">
                                  <Submit className="ax-btn ax-btn-pink" busy="Cancelling…">Yes, cancel it</Submit>
                                  <Cancel label="Keep it" />
                                </div>
                              </form>
                            </details>
                            </>
                          )}
                        </div>
                      );
                    }
                    if (!m.ownId) {
                      return m.href ? (
                        <a key={m.key} className="ax-meet" href={m.href} target="_blank" rel="noreferrer">{body}</a>
                      ) : (
                        <div key={m.key} className="ax-meet">{body}</div>
                      );
                    }
                    return (
                      <div key={m.key} className="ax-meet-own">
                        <div className="ax-meet">
                          {body}
                          <form action={deleteMeeting} style={{ marginLeft: "auto" }}>
                            <input type="hidden" name="id" value={m.ownId} />
                            <Submit className="ax-btn ax-btn-sm" busy="…">Remove</Submit>
                          </form>
                        </div>
                        <details className="ax-meet-edit">
                          <summary>✏️ Edit</summary>
                          <form action={updateMeeting} className="ax-form" style={{ marginTop: 10 }}>
                            <input type="hidden" name="id" value={m.ownId} />
                            <MeetingFields
                              clients={data.clients}
                              defaults={{ title: m.title, date: m.date, time: m.time, clientId: m.clientId, where: m.where, attendees: m.faces, notes: m.notes }}
                            />
                            <div className="ax-row"><Submit className="ax-btn ax-btn-pink" busy="Saving…" close>💾 Save changes</Submit><Cancel /></div>
                          </form>
                        </details>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        {data.teamMeetingsReady ? (
          <details style={{ marginTop: 14 }}>
            <summary className="ax-btn ax-btn-sm">＋ Add a meeting</summary>
            <form action={addMeeting} className="ax-form" style={{ marginTop: 14 }}>
              <MeetingFields clients={data.clients} defaults={{ date: data.today, attendees: me ? [me] : [], where: "Teams" }} />
              <div className="ax-row"><Submit className="ax-btn ax-btn-pink" busy="Booking…" close>📅 Add meeting</Submit><Cancel /></div>
            </form>
          </details>
        ) : (
          <p className="ax-joke" style={{ marginTop: 12 }}>Adding your own meetings needs a one-off database setup first.</p>
        )}
        {data.notion.message && <p className="ax-joke" style={{ marginTop: 12 }}>{data.notion.message}</p>}
      </section>

      {blogs.length + blogsWhenever.length > 0 ? (
        <div className="ax-layout">
          <div className="ax-main">
            <section id="blogs" className="ax-card ax-section">
              <div className="ax-head">
                <h2>📝 {blogDay.month} blogs</h2>
                <p>
                  {blogDay.past ? (
                    <>
                      Went out {whenDay(blogDay.date, data.today).replace(/^on /, "on ")} · {blogsLive} of {blogs.length} marked live · next month’s show from the {BLOG_SWITCH_DAY}th
                    </>
                  ) : (
                    <>
                      Go out {whenDay(blogDay.date, data.today).replace(/^on /, "on ")} ·{" "}
                      {blogDay.days === 0 ? "today!" : `${blogDay.days} day${blogDay.days === 1 ? "" : "s"} to go`} ·{" "}
                      {blogs.length - blogsLeft.length} of {blogs.length} queued or live
                    </>
                  )}
                </p>
              </div>
              <div className="ax-blog-bar" aria-hidden>
                <span style={{ width: `${Math.round(((blogDay.past ? blogsLive : blogs.length - blogsLeft.length) / (blogs.length || 1)) * 100)}%` }} />
              </div>
              <p className="ax-joke" style={{ margin: "8px 0 14px" }}>{blogDay.past
                  ? blogsQueued.length
                    ? `Anything that went up on the 2nd, click Live so we know it’s out there.`
                    : blogsLeft.length
                      ? "Most are out. The rest are fashionably late."
                      : "All live. Somewhere, a Google bot is very happy."
                  : blogMood(blogDay.days, blogsLeft.length)}</p>
              <div className="ax-blogs">
                {blogs.map((b) => {
                  const current = b.status === "Drafting" ? "Not started" : b.status;
                  const choices = [
                    { status: "Not started", kind: blogDay.days <= 5 ? "late" : "none" },
                    { status: "Ready to publish", kind: "quiet" },
                    { status: "Published", kind: "ok" },
                  ] as const;
                  return (
                    <form key={b.client} action={setBlogStatusForm} className={`ax-blog ${blogsDone(b.status) ? "is-done" : "is-todo"}`}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="client" value={b.client} />
                      <input type="hidden" name="blog_date" value={blogDay.date} />
                      <b>{b.client}</b>
                      <div className="ax-blog-pick" role="group" aria-label={`${b.client} blog`}>
                        {choices.map((c) => (
                          <button
                            key={c.status}
                            name="status"
                            value={c.status}
                            aria-pressed={current === c.status}
                            className={`ax-pill ${current === c.status ? c.kind : "mute"}`}
                          >
                            {BLOG_LABEL[c.status]}
                          </button>
                        ))}
                      </div>
                    </form>
                  );
                })}
              </div>
              {blogsWhenever.length > 0 && (
                <div className="ax-blogs" style={{ marginTop: 14 }}>
                  <p className="ax-why" style={{ margin: 0 }}>🕊️ As and when: these go up whenever they send one, so they don’t count for the 2nd.</p>
                  {blogsWhenever.map((b) => {
                    // A blank "not started" row with no title is just a placeholder, not a blog he's sent.
                    const blank = b.status === "Not started" && !b.title.trim();
                    const waiting = b.status !== "Published" && !blank;
                    const name = blogClientName(b.client);
                    const current = b.status === "Drafting" ? "Not started" : b.status;
                    return (
                      <form key={b.client} action={setBlogStatusForm} className={`ax-blog ${waiting ? "is-todo" : "is-done"}`}>
                        <input type="hidden" name="id" value={b.status !== "Published" ? b.id : ""} />
                        <input type="hidden" name="client" value={b.client} />
                        <input type="hidden" name="blog_date" value={blogDay.date} />
                        <b>
                          {name}
                          <span className="ax-why" style={{ display: "block", fontWeight: 400 }}>
                            {waiting
                              ? "One’s come in, get it on the website"
                              : b.published
                                ? `Last one went up ${whenDay(b.published, data.today).replace(/^on /, "")}. Nothing waiting.`
                                : "Nothing waiting. Over to you, Richard."}
                          </span>
                        </b>
                        <div className="ax-blog-pick" role="group" aria-label={`${name} blog`}>
                          {waiting ? (
                            (["Not started", "Ready to publish", "Published"] as const).map((st) => (
                              <button key={st} name="status" value={st} aria-pressed={current === st} className={`ax-pill ${current === st ? (st === "Published" ? "ok" : st === "Ready to publish" ? "quiet" : "none") : "mute"}`}>
                                {BLOG_LABEL[st]}
                              </button>
                            ))
                          ) : (
                            <button name="status" value="Drafting" className="ax-pill mute">📨 He’s sent one</button>
                          )}
                        </div>
                      </form>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
          <aside className="ax-side">
            <GhostBoard ghosts={ghosts} returned={returned} />

            <section id="overdue" className="ax-card ax-section">
              <div className="ax-head">
                <h2>Overdue in Notion</h2>
                <p>Past their due date, not done</p>
              </div>
              {overdueByPerson.size === 0 ? (
                <div className="ax-empty">
                  <span>🏆</span>Nothing overdue. Who even are we?
                </div>
              ) : (
                <div className="ax-list">
                  {[...overdueByPerson.entries()].map(([person, tasks]) => (
                    <details key={person} className="ax-item" style={{ display: "block" }}>
                      <summary className="ax-say" style={{ fontSize: 17 }}>
                        {person === "Unassigned" ? "Nobody’s" : `${person}’s`} got {tasks.length} overdue {tasks.length === 1 ? "task" : "tasks"} ▾
                      </summary>
                      <div style={{ marginTop: 8 }}>
                        {tasks.slice(0, 15).map((t) => (
                          <a key={t.id} className="ax-meet" href={t.notionUrl ?? "#"} target="_blank" rel="noreferrer">
                            <span className="ax-time" style={{ minWidth: 90 }}>{whenDay(t.date, data.today).replace(/^on /, "")}</span>
                            <span>
                              {t.title}
                              {t.project !== "General" && <span className="ax-why" style={{ display: "inline", marginLeft: 6 }}>· {t.project}</span>}
                            </span>
                          </a>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      ) : (
        <div className="ax-pair">
          <GhostBoard ghosts={ghosts} returned={returned} />

          <section id="overdue" className="ax-card ax-section">
            <div className="ax-head">
              <h2>Overdue in Notion</h2>
              <p>Past their due date, not done</p>
            </div>
            {overdueByPerson.size === 0 ? (
              <div className="ax-empty">
                <span>🏆</span>Nothing overdue. Who even are we?
              </div>
            ) : (
              <div className="ax-list">
                {[...overdueByPerson.entries()].map(([person, tasks]) => (
                  <details key={person} className="ax-item" style={{ display: "block" }}>
                    <summary className="ax-say" style={{ fontSize: 17 }}>
                      {person === "Unassigned" ? "Nobody’s" : `${person}’s`} got {tasks.length} overdue {tasks.length === 1 ? "task" : "tasks"} ▾
                    </summary>
                    <div style={{ marginTop: 8 }}>
                      {tasks.slice(0, 15).map((t) => (
                        <a key={t.id} className="ax-meet" href={t.notionUrl ?? "#"} target="_blank" rel="noreferrer">
                          <span className="ax-time" style={{ minWidth: 90 }}>{whenDay(t.date, data.today).replace(/^on /, "")}</span>
                          <span>
                            {t.title}
                            {t.project !== "General" && <span className="ax-why" style={{ display: "inline", marginLeft: 6 }}>· {t.project}</span>}
                          </span>
                        </a>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {!demo && <NewslettersCard log={data.newsletters} today={data.today} demo={demo} />}

      <section id="socials" className="ax-card ax-section">
        <div className="ax-head">
          <h2>📣 Socials</h2>
          <p>
            Instagram, Facebook and LinkedIn, via Windsor{data.socials.at ? ` · updated ${agoFromIso(data.socials.at)}` : ""}
          </p>
          <form action={checkSocials}>
            <Submit className="ax-btn ax-btn-sm" busy="Asking Windsor… (up to 2 minutes)">🔄 Check socials now</Submit>
          </form>
        </div>
        {data.socials.errors.length > 0 && <p className="ax-why" style={{ color: "var(--ax-amber)" }}>Windsor said: {data.socials.errors.join(" · ")}</p>}
        {socials.length === 0 ? (
          <div className="ax-empty">
            <span>📭</span>
            {data.socials.at ? "No client posts found in the last 60 days." : "Not checked yet. Press “Check socials now”."}
          </div>
        ) : (
          <>
          {/* On phones only the quietest few show; the checkbox (styled as a button) shows the rest. */}
          <input type="checkbox" id="ax-socials-all" className="ax-socials-toggle" />
          <div className="ax-socials">
            {socials.map((r, i) => (
              <a key={r.id} href={`/team-access/clients/${r.id}/#posts`} className={`ax-social-row${r.quietDays >= 14 ? " is-quiet" : ""}${i >= SOCIALS_ON_PHONE ? " is-extra" : ""}`}>
                <b>{r.name}</b>
                {/* LinkedIn only shows for clients who have a company page posting through Windsor. */}
                {(["ig", "fb", "li"] as const).filter((k) => k !== "li" || r.li.last).map((k) => {
                  const side = r[k];
                  return (
                    <span key={k} className="ax-social-side">
                      <PlatformIcon platform={k === "ig" ? "instagram" : k === "fb" ? "facebook" : "linkedin"} />
                      {side.last ? (
                        <>
                          <span>{agoFromIso(side.last.at)}</span>
                          <small>{side.month} in 30 days</small>
                        </>
                      ) : (
                        <small>No posts</small>
                      )}
                    </span>
                  );
                })}
                {r.quietDays >= 14 && <span className="ax-pill ax-social-flag">Quiet for {r.quietDays} days</span>}
              </a>
            ))}
          </div>
          {socials.length > SOCIALS_ON_PHONE && (
            <label htmlFor="ax-socials-all" className="ax-socials-more">
              <span className="when-closed">Show all {socials.length} clients ▾</span>
              <span className="when-open">Show fewer ▴</span>
            </label>
          )}
          </>
        )}
      </section>

      <section id="inboxes" className="ax-card ax-section ax-inboxes-card">
        <div className="ax-head">
          <h2>Inboxes</h2>
          <form action={syncNow}>
            <Submit className="ax-btn ax-btn-sm" busy="Checking inboxes…">🔄 Check emails now</Submit>
          </form>
        </div>
        <div className="ax-inboxes">
          {STAFF.map((s) => {
            const box = mailboxes.get(s.slug);
            return (
              <div key={s.slug} className="ax-inbox">
                <Face slug={s.slug} />
                <div style={{ minWidth: 0 }}>
                  <b>{s.name}</b>
                  {box ? (
                    <small className={box.last_error ? "ax-err" : ""}>{box.last_error ? `⚠️ ${/unable to authenticate data/i.test(box.last_error) ? RECONNECT_MESSAGE : box.last_error}` : `📬 Connected · ${minutesAgo(box.last_synced_at)}`}</small>
                  ) : (
                    <small>Not connected yet</small>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="ax-row" style={{ marginTop: 16 }}>
          {me && (!mine || mine.last_error) && (
            // A full page load: this hands over to Google's sign-in.
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a className="ax-btn ax-btn-pink" href="/api/admin/gmail/connect/">📬 {mine ? "Reconnect" : "Connect"} my Gmail</a>
          )}
          {mine && (
            <form action={disconnectGmail}>
              <Submit className="ax-btn ax-btn-sm ax-btn-quiet" busy="Disconnecting…">Disconnect my Gmail</Submit>
            </form>
          )}
          <p className="ax-why" style={{ flex: "1 1 320px" }}>
            Read-only. We only keep the subject line and Gmail’s one-line preview of emails to and from clients. Nothing else in your inbox is saved.
          </p>
        </div>
      </section>

      <section id="clients" className="ax-section">
        <div className="ax-head">
          <h2>Clients</h2>
          <div className="ax-row">
          <form action={importFromNotion}>
            <Submit className="ax-btn" busy="Reading Notion… (about a minute)">🪄 Import from Notion</Submit>
          </form>
          <details>
            <summary className="ax-btn ax-btn-pink">＋ Add a client</summary>
            <div className="ax-card" style={{ position: "absolute", right: 20, zIndex: 5, width: "min(460px, calc(100vw - 40px))", marginTop: 10 }}>
              <form action={addClient} className="ax-form">
                <input className="ax-input" name="name" required placeholder="Business name" />
                <div className="ax-form-2">
                  <input className="ax-input" name="contact_name" placeholder="Main contact (e.g. Ed Smith)" />
                  <input className="ax-input" name="contact_email" type="email" placeholder="ed@theirbusiness.co.uk" />
                </div>
                <label className="ax-label">
                  Other email domains or addresses <small>to recognise their emails</small>
                  <input className="ax-input" name="email_match" placeholder="theirbusiness.co.uk, boss@gmail.com" />
                </label>
                <div className="ax-form-2">
                  <input className="ax-input" name="website" placeholder="Website" />
                  <select className="ax-select" name="owner_slug" defaultValue={me ?? ""}>
                    <option value="">Who looks after them?</option>
                    {STAFF.map((s) => (
                      <option key={s.slug} value={s.slug}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <select className="ax-select" name="status" defaultValue="active">
                  <option value="active">Active client</option>
                  <option value="lead">Lead (not signed yet)</option>
                  <option value="paused">Paused</option>
                </select>
                <div><Submit className="ax-btn ax-btn-pink" busy="Adding…" close>Add client 🎉</Submit></div>
              </form>
            </div>
          </details>
          </div>
        </div>
        <ClientGrid clients={cards} />
      </section>
      <section className="ax-section">
        <div className="ax-head">
          <h2>Tools</h2>
        </div>
        <div className="ax-clients">
          {!demo && (
            <>
              <Link className="ax-client" href="/pixel/">
                <span className="ax-client-name">👾 Pixel office</span>
                <p>The 8-bit office. Desks, quests and Frank.</p>
              </Link>
              <Link className="ax-client" href="/team-access/academy/">
                <span className="ax-client-name">🎓 Academy access</span>
                <p>Give clients every MM Academy course for free.</p>
              </Link>
            </>
          )}
          <details className="ax-client">
            <summary className="ax-client-name">📊 Client analytics dashboards ▾</summary>
            <div style={{ display: "grid", gap: 6 }}>
              {[...(demo ? DEMO_DASHBOARDS : CLIENT_DASHBOARDS)]
                .sort((a, b) => a.name.localeCompare(b.name, "en-GB"))
                .map((d) => (
                  <a key={d.slug} href={`/${d.slug}/`} className="ax-why" style={{ marginTop: 0 }}>
                    {d.name} →
                  </a>
                ))}
            </div>
          </details>
        </div>
      </section>
      <TeamCat lines={cat} />
    </div>
  );
}
