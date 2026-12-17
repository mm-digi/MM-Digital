"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAFF, STAFF_NAME, isStaffSlug, requireStaff } from "@/lib/admin/staff";
import { getSession } from "@/lib/auth";
import { lookBackAgain, normaliseMatch, syncMailboxes } from "@/lib/admin/sync";
import { forgetNotionFeed, londonToday } from "@/lib/admin/data";
import { STANDING } from "@/lib/admin/standing";
import { canEditClientLights, isClientLight } from "@/lib/client-health";
import { DASHBOARD_SLUGS } from "@/lib/clients";
import { withPixel } from "@/pixel/lib/db";
import { createNotionTask, forgetNotionCache } from "@/pixel/lib/notion";
import { saveClientLight, saveLightNote } from "@/pixel/lib/lights";
import { addNewsletterSend, addNewsletterWaiting, logDisaster, removeNewsletterSend, removeNewsletterWaiting, saveSpin, savedSpins, saveMeetingChange, toggleNewsletterSetup, toggleSkip, type Spin } from "@/pixel/lib/team-fun";
import { NEWSLETTERS } from "@/lib/admin/newsletters";
import { importNotionClients } from "@/lib/admin/notion-import";
import { refreshSocialPosts } from "@/lib/admin/socials";
import { BLOG_STATUSES, setBlogStatus, type BlogStatus } from "@/lib/admin/notion-extra";

const BUCKET = "brand-kits";
const STATUSES = new Set(["active", "paused", "lead", "former"]);
const text = (form: FormData, key: string, max = 300) => String(form.get(key) ?? "").trim().slice(0, max);
const orNull = (value: string) => value || null;

function refresh(clientId?: string) {
  revalidatePath("/team-access/");
  if (clientId) revalidatePath(`/team-access/clients/${clientId}/`);
}

export async function addClient(form: FormData) {
  await requireStaff();
  const name = text(form, "name", 120);
  if (!name) return;
  const owner = text(form, "owner_slug");
  const { data, error } = await createAdminClient()
    .from("admin_clients")
    .insert({
      name,
      website: orNull(text(form, "website")),
      contact_name: orNull(text(form, "contact_name", 120)),
      contact_email: orNull(text(form, "contact_email", 200).toLowerCase()),
      email_match: normaliseMatch(`${text(form, "email_match", 1000)} ${text(form, "contact_email", 200)}`),
      owner_slug: isStaffSlug(owner) ? owner : null,
      status: STATUSES.has(text(form, "status")) ? text(form, "status") : "active",
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message || "The client couldn’t be added.");
  await lookBackAgain();
  after(() => syncMailboxes(0));
  refresh();
  redirect(`/team-access/clients/${data.id}/`);
}

export async function updateClient(form: FormData) {
  await requireStaff();
  const id = text(form, "id");
  if (!id) return;
  const db = createAdminClient();
  const { data: before } = await db.from("admin_clients").select("email_match").eq("id", id).single();
  const owner = text(form, "owner_slug");
  const days = Math.min(60, Math.max(1, Number(text(form, "followup_days")) || 7));
  const match = normaliseMatch(text(form, "email_match", 1000));
  const { error } = await db
    .from("admin_clients")
    .update({
      name: text(form, "name", 120) || undefined,
      status: STATUSES.has(text(form, "status")) ? text(form, "status") : "active",
      owner_slug: isStaffSlug(owner) ? owner : null,
      contact_name: orNull(text(form, "contact_name", 120)),
      contact_email: orNull(text(form, "contact_email", 200).toLowerCase()),
      contact_phone: orNull(text(form, "contact_phone", 40)),
      website: orNull(text(form, "website")),
      notion_name: orNull(text(form, "notion_name", 120)),
      notes: text(form, "notes", 5000),
      email_match: match,
      followup_days: days,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  const changed = JSON.stringify([...((before?.email_match as string[]) ?? [])].sort()) !== JSON.stringify([...match].sort());
  if (changed) {
    // Re-match from scratch: this client's emails, and those of any client
    // sharing an address with it (same owners, several businesses).
    const touched = new Set([...((before?.email_match as string[]) ?? []), ...match]);
    const { data: others } = await db.from("admin_clients").select("id, email_match");
    const ids = (others ?? [])
      .filter((c) => c.id === id || ((c.email_match as string[]) ?? []).some((e) => touched.has(e)))
      .map((c) => c.id as string);
    await db.from("admin_emails").delete().in("client_id", ids);
    await lookBackAgain();
    after(() => syncMailboxes(0));
  }
  refresh(id);
}

export async function markCheckedIn(form: FormData) {
  const session = await requireStaff();
  const id = text(form, "id");
  await createAdminClient()
    .from("admin_clients")
    .update({ checked_in_at: new Date().toISOString(), checked_in_by: session.staff ?? session.username, snoozed_until: null })
    .eq("id", id);
  refresh(id);
}

/** No chase needed for what we've sent so far. A new email from us starts the clock again. */
export async function chaseNotNeeded(form: FormData) {
  await requireStaff();
  const id = text(form, "id");
  const { error } = await createAdminClient().from("admin_clients").update({ chase_cleared_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error("Team HQ needs one quick setup step: run supabase/migrations/007_chase_not_needed.sql in Supabase.");
  refresh(id);
}

export async function snoozeClient(form: FormData) {
  await requireStaff();
  const id = text(form, "id");
  const days = Math.min(90, Math.max(1, Number(text(form, "days")) || 7));
  const until = new Date(Date.parse(`${londonToday()}T12:00:00Z`) + days * 86400_000).toISOString().slice(0, 10);
  await createAdminClient().from("admin_clients").update({ snoozed_until: until }).eq("id", id);
  refresh(id);
}

export async function addUrgent(form: FormData) {
  const session = await requireStaff();
  const title = text(form, "title", 200);
  if (!title) return;
  const clientId = orNull(text(form, "client_id"));
  const assignee = text(form, "assignee_slug");
  const due = text(form, "due_date");
  await createAdminClient()
    .from("admin_urgent")
    .insert({
      title,
      detail: text(form, "detail", 2000),
      client_id: clientId,
      assignee_slug: isStaffSlug(assignee) ? assignee : null,
      due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
      created_by: session.staff ?? session.username,
    });
  refresh(clientId ?? undefined);
}

export async function resolveUrgent(form: FormData) {
  const session = await requireStaff();
  const id = text(form, "id");
  const { data } = await createAdminClient()
    .from("admin_urgent")
    .update({ resolved_at: new Date().toISOString(), resolved_by: session.staff ?? session.username })
    .eq("id", id)
    .select("client_id")
    .single();
  refresh(data?.client_id ?? undefined);
}

export async function syncNow() {
  await requireStaff();
  await syncMailboxes(0);
  refresh();
}

export async function disconnectGmail() {
  const session = await requireStaff();
  if (!session.staff) return;
  await createAdminClient().from("admin_mailboxes").delete().eq("staff_slug", session.staff);
  refresh();
}

// Brand kit ------------------------------------------------------------------

export async function addBrandItem(form: FormData) {
  const session = await requireStaff();
  const clientId = text(form, "client_id");
  const kind = text(form, "kind");
  if (!clientId || !["colour", "font", "link", "note"].includes(kind)) return;
  let value = text(form, "value", 2000);
  if (kind === "colour") {
    const hex = value.replace(/^#?/, "#").toUpperCase();
    if (!/^#([0-9A-F]{3}|[0-9A-F]{6})$/.test(hex)) return;
    value = hex;
  }
  if (kind === "link" && value && !/^https?:\/\//i.test(value)) value = `https://${value}`;
  if (!value) return;
  await createAdminClient()
    .from("admin_brand_items")
    .insert({ client_id: clientId, kind, label: text(form, "label", 120), value, created_by: session.staff ?? session.username });
  refresh(clientId);
}

export async function deleteBrandItem(form: FormData) {
  await requireStaff();
  const id = text(form, "id");
  const db = createAdminClient();
  const { data } = await db.from("admin_brand_items").delete().eq("id", id).select("client_id, file_path").single();
  if (data?.file_path) await db.storage.from(BUCKET).remove([data.file_path]);
  refresh(data?.client_id ?? undefined);
}

async function ensureBucket() {
  const db = createAdminClient();
  const { data } = await db.storage.getBucket(BUCKET);
  if (!data) await db.storage.createBucket(BUCKET, { public: false, fileSizeLimit: "50MB" });
  return db;
}

/** A one-off upload address, so big files go straight to storage (not through Vercel). */
export async function brandUploadUrl(clientId: string, fileName: string) {
  await requireStaff();
  const safe = fileName.toLowerCase().replace(/[^a-z0-9.\-_]+/g, "-").slice(-80) || "file";
  const path = `${clientId}/${Date.now()}-${safe}`;
  const db = await ensureBucket();
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: error?.message || "Upload couldn’t start." };
  return { signedUrl: data.signedUrl, path };
}

export async function recordBrandFile(clientId: string, path: string, label: string, type: string, size: number) {
  const session = await requireStaff();
  if (!path.startsWith(`${clientId}/`)) return { error: "That upload doesn’t belong to this client." };
  const { error } = await createAdminClient()
    .from("admin_brand_items")
    .insert({
      client_id: clientId,
      kind: "file",
      label: label.slice(0, 120),
      value: label.slice(0, 120),
      file_path: path,
      file_type: type.slice(0, 100),
      file_size: Math.max(0, Math.round(size)),
      created_by: session.staff ?? session.username,
    });
  if (error) return { error: error.message };
  refresh(clientId);
  return { ok: true };
}

// Notion ---------------------------------------------------------------------

/** Fills Team HQ from the client profiles in Notion (only the empty bits). */
export async function importFromNotion() {
  const session = await requireStaff();
  let query: string;
  try {
    const report = await importNotionClients(session.staff ?? "notion");
    await lookBackAgain();
    after(() => syncMailboxes(0));
    query = new URLSearchParams({
      imported: String(report.matched.length + report.created.length),
      created: report.created.join(", "),
      brand: String(report.brandAdded),
    }).toString();
  } catch (error) {
    query = new URLSearchParams({ importError: error instanceof Error ? error.message : "Notion import failed." }).toString();
  }
  refresh();
  redirect(`/team-access/?${query}#clients`);
}

const isoDate = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);

/** Tick a client's blog as not done, queued or live for the coming blog day. */
export async function setBlogStatusForm(form: FormData) {
  await requireStaff();
  const client = text(form, "client", 120);
  const status = text(form, "status") as BlogStatus;
  const blogDate = isoDate(text(form, "blog_date"));
  if (!client || !blogDate || !BLOG_STATUSES.includes(status)) return;
  await setBlogStatus(orNull(text(form, "id")), client, status, blogDate, londonToday());
  forgetNotionFeed();
  revalidatePath("/team-access/");
}

const PRIORITIES = ["High", "Medium", "Low"] as const;

/** Add a to-do from Team HQ. It's written straight into the person's Notion tracker. */
export async function addTodo(form: FormData) {
  const session = await requireStaff();
  const title = text(form, "title", 200);
  const assignee = text(form, "assignee_slug");
  // Max has no Notion tracker, and his to-dos aren't to go in anyone else's.
  if (!title || !isStaffSlug(assignee) || assignee === "max") return;
  const clientId = orNull(text(form, "client_id"));
  const priority = text(form, "priority");
  let clientNames: string[] = [];
  if (clientId) {
    const { data } = await createAdminClient().from("admin_clients").select("name, notion_name").eq("id", clientId).single();
    if (data) clientNames = [data.notion_name ?? "", data.name].filter(Boolean);
  }
  let query: string;
  try {
    await createNotionTask({
      title,
      assignee,
      clientNames,
      due: isoDate(text(form, "due_date")),
      priority: (PRIORITIES as readonly string[]).includes(priority) ? (priority as (typeof PRIORITIES)[number]) : null,
      description: text(form, "detail", 2000),
    });
    try {
      await withPixel(async () => forgetNotionCache(), { persist: true });
    } catch {
      // The office copy catches up on its own within a couple of minutes.
    }
    forgetNotionFeed();
    query = new URLSearchParams({ todo: title, todoFor: assignee === session.staff ? "you" : STAFF_NAME[assignee] }).toString();
  } catch (error) {
    query = new URLSearchParams({ todoError: error instanceof Error ? error.message : "Notion didn’t take it." }).toString();
  }
  refresh(clientId ?? undefined);
  redirect(`/team-access/?${query}#todos`);
}

/** Add one of the team's own meetings (kept in Team HQ, not Notion). */
export async function addMeeting(form: FormData) {
  const session = await requireStaff();
  const title = text(form, "title", 200);
  const date = isoDate(text(form, "meeting_date"));
  if (!title || !date) return;
  const time = text(form, "start_time", 5);
  const clientId = orNull(text(form, "client_id"));
  const attendees = form.getAll("attendees").map(String).filter(isStaffSlug);
  const { error } = await createAdminClient()
    .from("admin_meetings")
    .insert({
      title,
      client_id: clientId,
      meeting_date: date,
      start_time: /^\d{2}:\d{2}$/.test(time) ? time : null,
      location: text(form, "location", 300),
      attendees: [...new Set(attendees)],
      notes: text(form, "notes", 2000),
      created_by: session.staff ?? session.username,
    });
  if (error) throw new Error(/admin_meetings/.test(error.message) ? "Meetings need a one-off database setup first." : error.message);
  refresh(clientId ?? undefined);
}

/** Cancel one week of a weekly meeting (it stays on the dashboard, marked cancelled), or undo that. */
export async function toggleWeeklyMeeting(form: FormData) {
  const session = await requireStaff();
  const key = text(form, "key", 80);
  const match = /^(.+)-(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (!match || !STANDING.some((m) => m.key === match[1])) return;
  await withPixel(
    async () =>
      toggleSkip({ key, date: match[2], by: session.staff ?? session.username, at: new Date().toISOString(), reason: text(form, "reason", 200) }, londonToday()),
    { persist: true },
  );
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/**
 * Change a weekly meeting: who's coming (team and guests), time, place, a note.
 * scope "week" changes just that week; "always" changes every week from that one on.
 * "reset" puts it back to normal.
 */
export async function changeWeeklyMeeting(form: FormData) {
  const session = await requireStaff();
  const key = text(form, "key", 80);
  const match = /^(.+)-(\d{4}-\d{2}-\d{2})$/.exec(key);
  const standing = match && STANDING.find((m) => m.key === match[1]);
  if (!match || !standing) return;
  const scope = text(form, "scope", 10);
  const target = scope === "always" || scope === "reset-always" ? standing.key : key;
  const time = text(form, "time", 5);
  const end = text(form, "end", 5);
  const faces = [...new Set(form.getAll("attendees").map(String).filter(isStaffSlug))];
  const change =
    scope.startsWith("reset")
      ? null
      : {
          key: target,
          ...(target === standing.key ? { from: match[2] } : {}),
          faces,
          guests: text(form, "guests", 300),
          time: /^\d{2}:\d{2}$/.test(time) ? time : standing.time,
          end: /^\d{2}:\d{2}$/.test(end) ? end : "",
          where: text(form, "where", 300) || "Teams",
          note: text(form, "note", 300),
          by: session.staff ?? session.username,
          at: new Date().toISOString(),
        };
  await withPixel(
    async () => {
      saveMeetingChange(target, change, londonToday());
      // A new every-week change shouldn't be hidden behind an older change to this week.
      if (scope === "always") saveMeetingChange(key, null, londonToday());
    },
    { persist: true },
  );
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/** Mark a client newsletter as sent (today, or the day picked). */
export async function markNewsletterSent(form: FormData) {
  const session = await requireStaff();
  const newsletter = text(form, "newsletter", 60);
  if (!NEWSLETTERS.some((n) => n.key === newsletter)) return;
  const today = londonToday();
  const picked = text(form, "date", 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(picked) && picked <= today ? picked : today;
  await withPixel(
    async () => addNewsletterSend({ id: crypto.randomUUID(), newsletter, date, by: session.staff ?? session.username, at: new Date().toISOString() }, today),
    { persist: true },
  );
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/** The day and time a newsletter's scheduled for, or null if the day's missing or already gone. */
function scheduleSlot(form: FormData, today: string) {
  const date = isoDate(text(form, "date", 10));
  if (!date || date < today) return null;
  const time = text(form, "time", 5);
  return { date, ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? { time } : {}) };
}

/** It's scheduled in Mailchimp (or wherever) to go out later. It counts as sent once that time comes. */
export async function scheduleNewsletter(form: FormData) {
  const session = await requireStaff();
  const newsletter = text(form, "newsletter", 60);
  if (!NEWSLETTERS.some((n) => n.key === newsletter)) return;
  const today = londonToday();
  const slot = scheduleSlot(form, today);
  if (!slot) return;
  await withPixel(
    async () => addNewsletterSend({ id: crypto.randomUUID(), newsletter, ...slot, by: session.staff ?? session.username, at: new Date().toISOString() }, today),
    { persist: true },
  );
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/** The newsletter's gone to the client to look over: it waits for their OK. */
export async function markNewsletterWaiting(form: FormData) {
  const session = await requireStaff();
  const newsletter = text(form, "newsletter", 60);
  if (!NEWSLETTERS.some((n) => n.key === newsletter)) return;
  await withPixel(
    async () => addNewsletterWaiting({ id: crypto.randomUUID(), newsletter, since: londonToday(), by: session.staff ?? session.username, at: new Date().toISOString() }),
    { persist: true },
  );
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/** The client said yes ("approve", and it counts as sent today; "schedule", for later) or it's not happening ("drop"). */
export async function settleNewsletterWaiting(form: FormData) {
  const session = await requireStaff();
  const id = text(form, "id", 60);
  const how = text(form, "how", 10);
  if (!id) return;
  const today = londonToday();
  const slot = how === "schedule" ? scheduleSlot(form, today) : how === "approve" ? { date: today } : null;
  if (!slot && how !== "drop") return;
  await withPixel(
    async () => {
      const item = removeNewsletterWaiting(id);
      if (item && slot) {
        addNewsletterSend({ id: crypto.randomUUID(), newsletter: item.newsletter, ...slot, by: session.staff ?? session.username, at: new Date().toISOString() }, today);
      }
    },
    { persist: true },
  );
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/** Take back a newsletter marked sent or scheduled by mistake. */
export async function unmarkNewsletterSent(form: FormData) {
  await requireStaff();
  const id = text(form, "id", 60);
  if (!id) return;
  await withPixel(async () => removeNewsletterSend(id), { persist: true });
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/** Tick off (or untick) a newsletter setup job, like a welcome automation. */
export async function toggleNewsletterJob(form: FormData) {
  const session = await requireStaff();
  const key = text(form, "key", 120);
  const [nl, job] = key.split(":");
  if (!NEWSLETTERS.some((n) => n.key === nl && n.setup?.some((s) => s.key === job))) return;
  await withPixel(async () => toggleNewsletterSetup(key, session.staff ?? session.username), { persist: true });
  forgetNotionFeed();
  revalidatePath("/team-access/", "layout");
}

/** Change one of the team's own meetings. */
export async function updateMeeting(form: FormData) {
  await requireStaff();
  const id = text(form, "id");
  const title = text(form, "title", 200);
  const date = isoDate(text(form, "meeting_date"));
  if (!id || !title || !date) return;
  const time = text(form, "start_time", 5);
  const clientId = orNull(text(form, "client_id"));
  const attendees = form.getAll("attendees").map(String).filter(isStaffSlug);
  const db = createAdminClient();
  const { data: before } = await db.from("admin_meetings").select("client_id").eq("id", id).maybeSingle();
  const { error } = await db
    .from("admin_meetings")
    .update({
      title,
      client_id: clientId,
      meeting_date: date,
      start_time: /^\d{2}:\d{2}$/.test(time) ? time : null,
      location: text(form, "location", 300),
      attendees: [...new Set(attendees)],
      notes: text(form, "notes", 2000),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refresh(clientId ?? undefined);
  if (before?.client_id && before.client_id !== clientId) refresh(before.client_id);
}

export async function deleteMeeting(form: FormData) {
  await requireStaff();
  const id = text(form, "id");
  if (!id) return;
  const { data } = await createAdminClient().from("admin_meetings").delete().eq("id", id).select("client_id").maybeSingle();
  refresh(data?.client_id ?? undefined);
}

/** Change a client's Pixel light and say why. Same rule as the Pixel office: Tash and Max only. */
export async function setClientLight(form: FormData) {
  const session = await requireStaff();
  if (!session.staff || !canEditClientLights(session.staff)) throw new Error("Only Tash and Max can change the lights.");
  const slug = text(form, "slug");
  const light = text(form, "light");
  if (!DASHBOARD_SLUGS.has(slug)) return;
  await withPixel(
    async () => {
      if (isClientLight(light)) saveClientLight(slug, light);
      if (form.has("note")) saveLightNote(slug, text(form, "note", 200));
    },
    { persist: true },
  );
  forgetNotionFeed();
  refresh();
}

/** Reset "days since our last disaster". Saying what happened is compulsory. */
export async function resetDisasters(form: FormData) {
  const session = await requireStaff();
  const what = text(form, "what", 240);
  if (what.length < 3) throw new Error("Tell us what happened first.");
  await withPixel(async () => logDisaster(what, session.staff ?? "someone"), { persist: true });
  forgetNotionFeed();
  refresh();
}

/** Spin the Wheel of Responsibility. One spin per task; the server picks, so nobody can re-roll. */
export async function spinWheel(task: string): Promise<Spin | { error: string }> {
  if ((await getSession())?.role === "reviewer") return { error: "This is the demo, so the wheel doesn’t spin for real." };
  const session = await requireStaff();
  const clean = task.trim().slice(0, 140);
  if (clean.length < 3) return { error: "What’s the annoying task?" };
  const spin: Spin = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    task: clean,
    by: session.staff ?? "someone",
    who: STAFF[Math.floor(Math.random() * STAFF.length)].slug,
  };
  const saved = await withPixel(
    async () => {
      // Same task already spun? That result stands.
      const already = savedSpins().find((s) => s.task.toLowerCase() === clean.toLowerCase());
      if (already) return already;
      saveSpin(spin);
      return spin;
    },
    { persist: true },
  );
  forgetNotionFeed();
  refresh();
  return saved;
}

/** "Check socials now": fetch the latest posts from Windsor (takes up to a minute or so). */
export async function checkSocials() {
  await requireStaff();
  await refreshSocialPosts();
  forgetNotionFeed();
  refresh();
}
