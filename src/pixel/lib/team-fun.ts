// Team HQ's silly-but-useful bits, kept in the Pixel office settings store
// so everyone sees the same thing: the disaster counter and the Wheel of
// Responsibility. Call these inside withPixel().

import { sqlOne, sqlRun } from "./db";
import type { MeetingChange } from "@/lib/admin/standing";

export type Disaster = { at: string; what: string; by: string };
export type DisasterLog = { last: Disaster | null; history: Disaster[]; recordDays: number };
export type Spin = { id: string; at: string; task: string; by: string; who: string };
/** One week of a weekly meeting called off. key is the occurrence, e.g. "oriels-weekly-2026-12-16". */
export type MeetingSkip = { key: string; date: string; by: string; at: string; reason: string };

const DAY_MS = 86_400_000;

/** Whole calendar days between two moments, counted in UK time. */
function calendarDaysBetween(from: string, to: string) {
  const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(iso));
  return Math.max(0, Math.round((Date.parse(`${day(to)}T12:00:00Z`) - Date.parse(`${day(from)}T12:00:00Z`)) / DAY_MS));
}

function read<T>(key: string, fallback: T): T {
  const row = sqlOne<{ value: string }>("select value from settings where key = ?", key);
  if (!row?.value) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  sqlRun(
    "insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value",
    key,
    JSON.stringify(value),
  );
}

export function savedDisasters(): DisasterLog {
  const log = read<Partial<DisasterLog>>("team_disasters", {});
  return {
    last: log.last ?? null,
    history: Array.isArray(log.history) ? log.history.slice(0, 10) : [],
    recordDays: Number(log.recordDays) || 0,
  };
}

/** Reset the counter. Returns how long the streak was. */
export function logDisaster(what: string, by: string, now = new Date()) {
  const log = savedDisasters();
  const streak = log.last ? calendarDaysBetween(log.last.at, now.toISOString()) : 0;
  const entry = { at: now.toISOString(), what: what.slice(0, 240), by };
  write("team_disasters", {
    last: entry,
    history: [entry, ...log.history].slice(0, 10),
    recordDays: Math.max(log.recordDays, streak),
  });
  return streak;
}

export function savedSpins(): Spin[] {
  const spins = read<Spin[]>("team_wheel", []);
  return Array.isArray(spins) ? spins.slice(0, 8) : [];
}

export function saveSpin(spin: Spin) {
  write("team_wheel", [spin, ...savedSpins()].slice(0, 8));
}

export type SocialPost = {
  id: string;
  /** The analytics client's slug (the dashboard slug without "-dashboard"). */
  slug: string;
  platform: "facebook" | "instagram" | "linkedin";
  at: string;
  text: string;
  url: string;
  type: string;
  likes: number | null;
  comments: number | null;
  reach: number | null;
};
export type SocialFeed = { at: string | null; posts: SocialPost[]; unmatched: string[]; errors: string[] };

export function savedSocialPosts(): SocialFeed {
  const feed = read<Partial<SocialFeed>>("team_social_posts", {});
  return {
    at: feed.at ?? null,
    posts: Array.isArray(feed.posts) ? feed.posts : [],
    unmatched: Array.isArray(feed.unmatched) ? feed.unmatched : [],
    errors: Array.isArray(feed.errors) ? feed.errors : [],
  };
}

export function saveSocialPosts(feed: SocialFeed) {
  write("team_social_posts", feed);
}

/** Posts for a Team HQ client, by its dashboard slug (matched the way the dashboards are). */
export function postsForDashboard(dashboardSlug: string | null | undefined, posts: SocialPost[]) {
  if (!dashboardSlug) return [];
  const names = new Set([dashboardSlug, dashboardSlug.replace(/-dashboard$/, ""), dashboardSlug.replace(/-2$/, "")]);
  return posts.filter((p) => names.has(p.slug));
}

/**
 * One client newsletter that went out, or is scheduled to: one dated in the
 * future is scheduled, and counts as sent by itself once its time comes.
 * time ("HH:MM", London) is only there if it was scheduled.
 */
export type NewsletterSend = { id: string; newsletter: string; date: string; time?: string; by: string; at: string };
/** One newsletter sent to the client to look over, not approved yet. */
export type NewsletterWaiting = { id: string; newsletter: string; since: string; by: string; at: string };
export type NewsletterLog = { sends: NewsletterSend[]; waiting: NewsletterWaiting[]; setupDone: { key: string; by: string; at: string }[] };

export function savedNewsletters(): NewsletterLog {
  const log = read<Partial<NewsletterLog>>("team_newsletters", {});
  return {
    sends: Array.isArray(log.sends) ? log.sends : [],
    waiting: Array.isArray(log.waiting) ? log.waiting : [],
    setupDone: Array.isArray(log.setupDone) ? log.setupDone : [],
  };
}

/** Mark one as sent. Sends older than about a year are tidied away. */
export function addNewsletterSend(send: NewsletterSend, today: string) {
  const log = savedNewsletters();
  const keepFrom = new Date(Date.parse(`${today}T12:00:00Z`) - 400 * DAY_MS).toISOString().slice(0, 10);
  write("team_newsletters", { ...log, sends: [send, ...log.sends.filter((s) => s.date >= keepFrom)].slice(0, 1000) });
}

export function removeNewsletterSend(id: string) {
  const log = savedNewsletters();
  write("team_newsletters", { ...log, sends: log.sends.filter((s) => s.id !== id) });
}

/** Sent to the client to approve. */
export function addNewsletterWaiting(item: NewsletterWaiting) {
  const log = savedNewsletters();
  write("team_newsletters", { ...log, waiting: [item, ...log.waiting].slice(0, 200) });
}

/** Take one off the waiting list (approved, or not happening). Returns it. */
export function removeNewsletterWaiting(id: string) {
  const log = savedNewsletters();
  const item = log.waiting.find((w) => w.id === id) ?? null;
  write("team_newsletters", { ...log, waiting: log.waiting.filter((w) => w.id !== id) });
  return item;
}

/** Tick a setup job off, or untick it. key is "<newsletter>:<job>". */
export function toggleNewsletterSetup(key: string, by: string) {
  const log = savedNewsletters();
  const had = log.setupDone.some((s) => s.key === key);
  write("team_newsletters", {
    ...log,
    setupDone: had ? log.setupDone.filter((s) => s.key !== key) : [{ key, by, at: new Date().toISOString() }, ...log.setupDone],
  });
}

/** Weeks of the weekly meetings that were cancelled. */
export function savedSkips(): MeetingSkip[] {
  const skips = read<MeetingSkip[]>("team_meeting_skips", []);
  return Array.isArray(skips) ? skips : [];
}

/** Cancel that week, or put it back if it was already cancelled. Old weeks are tidied away. */
export function toggleSkip(skip: MeetingSkip, today: string) {
  const keepFrom = new Date(Date.parse(`${today}T12:00:00Z`) - 30 * DAY_MS).toISOString().slice(0, 10);
  const rest = savedSkips().filter((s) => s.date >= keepFrom);
  const had = rest.some((s) => s.key === skip.key);
  write("team_meeting_skips", (had ? rest.filter((s) => s.key !== skip.key) : [skip, ...rest]).slice(0, 300));
  return !had;
}

/** Changes to the weekly meetings: extra people, a new time or place, for one week or every week. */
export function savedMeetingChanges(): MeetingChange[] {
  const changes = read<MeetingChange[]>("team_meeting_changes", []);
  return Array.isArray(changes) ? changes : [];
}

/** Save a change (replacing any for the same key), or drop it when `change` has nothing but its key. Old weeks are tidied away. */
export function saveMeetingChange(key: string, change: MeetingChange | null, today: string) {
  const keepFrom = new Date(Date.parse(`${today}T12:00:00Z`) - 30 * DAY_MS).toISOString().slice(0, 10);
  const weekOf = (k: string) => /-(\d{4}-\d{2}-\d{2})$/.exec(k)?.[1];
  const rest = savedMeetingChanges().filter((c) => c.key !== key && (weekOf(c.key) ?? "9") >= keepFrom);
  write("team_meeting_changes", (change ? [change, ...rest] : rest).slice(0, 300));
}
