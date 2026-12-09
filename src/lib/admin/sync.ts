import { createAdminClient } from "@/lib/supabase/admin";
import { GmailClient, GmailError, headersOf, type GmailMessage } from "@/lib/admin/gmail";
import { unseal } from "@/lib/admin/secret";

const FIRST_LOOK_DAYS = 60;
const OVERLAP_DAYS = 2;
const OUR_DOMAIN = "@mm-digi.co.uk";

type Matcher = { id: string; match: string[]; name?: string; notion_name?: string | null };
type Mailbox = { staff_slug: string; email: string; refresh_token_enc: string; synced_through: string | null; last_synced_at: string | null };

/** An entry is either a domain (theirbusiness.co.uk) or a full address (name@gmail.com). */
/**
 * Addresses and domains that identify a client. "to:" in front means we only
 * ever send there: mail *from* it (the brand's own newsletters) isn't the
 * client talking to us, so it never counts as a reply.
 */
export function normaliseMatch(raw: string) {
  return raw
    .split(/[\s,;]+/)
    .map((entry) => {
      const e = entry.trim().toLowerCase();
      const sendOnly = e.startsWith("to:");
      const bare = e
        .replace(/^to:/, "")
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .replace(/^@/, "")
        .replace(/\/.*$/, "");
      return sendOnly ? `to:${bare}` : bare;
    })
    .filter((entry) => /^(to:)?([\w.+'-]+@)?[\w-]+(\.[\w-]+)+$/.test(entry))
    .filter((entry, i, all) => all.indexOf(entry) === i)
    .slice(0, 20);
}

const bare = (entry: string) => entry.replace(/^to:/, "");
const sendOnly = (entry: string) => entry.startsWith("to:");

function matches(address: string, entry: string) {
  entry = bare(entry);
  if (entry.includes("@")) return address === entry;
  return address.endsWith(`@${entry}`) || address.endsWith(`.${entry}`);
}

/** Sign-in links, codes and other robot mail: not a person replying, and not worth keeping. */
const ROBOT_FROM = /^(no-?reply|do-?not-?reply|notifications?|mailer-daemon|postmaster|bounce)[^@]*@/i;
const ROBOT_SUBJECT = /\b(sign[- ]?in (link|code)|log[- ]?in (link|code)|verification code|verify your|your (intent |forth )?code|one[- ]time (code|password)|password reset|reset your password|security code|magic link|compliance reminders?)\b/i;

export function isAutomated(from: string, subject: string) {
  return ROBOT_FROM.test(from) || ROBOT_SUBJECT.test(subject);
}

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Words that point at this client in a subject line: its names and its email domains. */
function hintsFor(client: Matcher) {
  const names = [client.name ?? "", (client.name ?? "").replace(/^(my|the)\s+/i, ""), client.notion_name ?? ""];
  const domains = client.match.map(bare).filter((e) => !e.includes("@")).map((e) => e.split(".")[0]);
  return [...names, ...domains].map(squash).filter((h) => h.length >= 4);
}

/**
 * Which client an email belongs to. An address several clients share (the
 * same owners' personal Gmail or Hotmail, say) can't decide on its own, so:
 * 1. a client matched by an address or domain nobody else has wins;
 * 2. otherwise the shared client whose name or domain is in the subject;
 * 3. otherwise the first of them, by name, so it's at least the same every time.
 */
export function clientFor(addresses: string[], clients: Matcher[], subject = "", incoming = false) {
  const owners = new Map<string, number>();
  for (const c of clients) for (const e of new Set(c.match.map(bare))) owners.set(e, (owners.get(e) ?? 0) + 1);
  const hits = clients
    .map((c) => ({
      c,
      entries: c.match.filter((e) => !(incoming && sendOnly(e)) && addresses.some((a) => matches(a, e))).map(bare),
    }))
    .filter((h) => h.entries.length);
  if (!hits.length) return null;
  if (hits.length === 1) return hits[0].c.id;
  const own = hits.find((h) => h.entries.some((e) => owners.get(e) === 1));
  if (own) return own.c.id;
  const text = squash(subject);
  const named = text && hits.find((h) => hintsFor(h.c).some((hint) => text.includes(hint)));
  if (named) return named.c.id;
  return [...hits].sort((a, b) => (a.c.name ?? "").localeCompare(b.c.name ?? ""))[0].c.id;
}

function queries(clients: Matcher[], afterSeconds: number) {
  const entries = [...new Set(clients.flatMap((c) => c.match))];
  const groups: string[] = [];
  for (let i = 0; i < entries.length; i += 12) {
    const terms = entries
      .slice(i, i + 12)
      .flatMap((e) => (sendOnly(e) ? [`to:${bare(e)}`, `cc:${bare(e)}`] : [`from:${e}`, `to:${e}`, `cc:${e}`]));
    groups.push(`after:${afterSeconds} -in:spam -in:trash -in:drafts {${terms.join(" ")}}`);
  }
  return groups;
}

async function inBatches<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return out;
}

export type SyncResult = { staff: string; added: number; error?: string };

export async function syncMailbox(mailbox: Mailbox): Promise<SyncResult> {
  const db = createAdminClient();
  const started = new Date();
  try {
    const { data: clientRows, error } = await db.from("admin_clients").select("id, email_match, name, notion_name").neq("status", "former");
    if (error) throw new Error(error.message);
    const clients = (clientRows ?? [])
      .map((c) => ({ id: c.id as string, match: (c.email_match as string[]) ?? [], name: c.name as string, notion_name: c.notion_name as string | null }))
      .filter((c) => c.match.length);
    if (!clients.length) {
      await db.from("admin_mailboxes").update({ last_synced_at: started.toISOString(), last_error: null }).eq("staff_slug", mailbox.staff_slug);
      return { staff: mailbox.staff_slug, added: 0 };
    }

    const since = mailbox.synced_through
      ? new Date(mailbox.synced_through).getTime() - OVERLAP_DAYS * 86400_000
      : started.getTime() - FIRST_LOOK_DAYS * 86400_000;
    const gmail = new GmailClient(unseal(mailbox.refresh_token_enc));
    const ids = new Set<string>();
    for (const q of queries(clients, Math.floor(since / 1000))) {
      for (const id of await gmail.search(q, 400)) ids.add(id);
    }

    // Skip what is already saved.
    const wanted = [...ids];
    const known = new Set<string>();
    for (let i = 0; i < wanted.length; i += 200) {
      const keys = wanted.slice(i, i + 200).map((id) => `${mailbox.staff_slug}:${id}`);
      const { data } = await db.from("admin_emails").select("id").in("id", keys);
      for (const row of data ?? []) known.add(String(row.id));
    }
    const fresh = wanted.filter((id) => !known.has(`${mailbox.staff_slug}:${id}`)).slice(0, 600);

    const messages = await inBatches(fresh, 8, (id) => gmail.message(id).catch(() => null as GmailMessage | null));
    const rows = [];
    for (const message of messages) {
      if (!message || message.labelIds?.some((l) => l === "DRAFT" || l === "SPAM" || l === "TRASH")) continue;
      const h = headersOf(message);
      // Robots and newsletters aren't conversations, so they never count as a reply.
      if (h.bulk || isAutomated(h.from, h.subject)) continue;
      const out = h.from === mailbox.email.toLowerCase() || h.from.endsWith(OUR_DOMAIN);
      const clientId = clientFor(out ? h.to : [h.from], clients, `${h.subject} ${h.snippet}`, !out);
      if (!clientId) continue;
      rows.push({
        id: `${mailbox.staff_slug}:${message.id}`,
        client_id: clientId,
        staff_slug: mailbox.staff_slug,
        thread_id: message.threadId,
        direction: out ? "out" : "in",
        from_email: h.from,
        to_emails: h.to.slice(0, 20),
        subject: h.subject,
        snippet: h.snippet,
        sent_at: h.sentAt,
      });
    }
    if (rows.length) {
      const { error: saveError } = await db.from("admin_emails").upsert(rows, { onConflict: "id" });
      if (saveError) throw new Error(saveError.message);
    }
    await db
      .from("admin_mailboxes")
      .update({ last_synced_at: started.toISOString(), synced_through: started.toISOString(), last_error: null })
      .eq("staff_slug", mailbox.staff_slug);
    return { staff: mailbox.staff_slug, added: rows.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed.";
    await db
      .from("admin_mailboxes")
      .update({ last_synced_at: started.toISOString(), last_error: message.slice(0, 300) })
      .eq("staff_slug", mailbox.staff_slug);
    return { staff: mailbox.staff_slug, added: 0, error: error instanceof GmailError ? error.message : message };
  }
}

/** Syncs every connected inbox not synced in the last `olderThanMinutes`. */
export async function syncMailboxes(olderThanMinutes = 0, only?: string) {
  const db = createAdminClient();
  let query = db.from("admin_mailboxes").select("staff_slug, email, refresh_token_enc, synced_through, last_synced_at");
  if (only) query = query.eq("staff_slug", only);
  const { data, error } = await query;
  if (error) return [];
  const cutoff = Date.now() - olderThanMinutes * 60_000;
  const due = ((data ?? []) as Mailbox[]).filter((m) => !m.last_synced_at || Date.parse(m.last_synced_at) < cutoff);
  return Promise.all(due.map(syncMailbox));
}

/** After a client's email domains change, look back over the full window again. */
export async function lookBackAgain() {
  await createAdminClient().from("admin_mailboxes").update({ synced_through: null }).neq("staff_slug", "");
}
