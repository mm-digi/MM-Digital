import { createAdminClient } from "@/lib/supabase/admin";
import { GmailClient, GmailError, headersOf, type GmailMessage } from "@/lib/admin/gmail";
import { unseal } from "@/lib/admin/secret";

const FIRST_LOOK_DAYS = 60;
const OVERLAP_DAYS = 2;
const OUR_DOMAIN = "@mm-digi.co.uk";

type Matcher = { id: string; match: string[] };
type Mailbox = { staff_slug: string; email: string; refresh_token_enc: string; synced_through: string | null; last_synced_at: string | null };

/** An entry is either a domain (theirbusiness.co.uk) or a full address (name@gmail.com). */
export function normaliseMatch(raw: string) {
  return raw
    .split(/[\s,;]+/)
    .map((entry) =>
      entry
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .replace(/^@/, "")
        .replace(/\/.*$/, ""),
    )
    .filter((entry) => /^([\w.+'-]+@)?[\w-]+(\.[\w-]+)+$/.test(entry))
    .filter((entry, i, all) => all.indexOf(entry) === i)
    .slice(0, 20);
}

function matches(address: string, entry: string) {
  if (entry.includes("@")) return address === entry;
  return address.endsWith(`@${entry}`) || address.endsWith(`.${entry}`);
}

export function clientFor(addresses: string[], clients: Matcher[]) {
  for (const client of clients) {
    if (addresses.some((address) => client.match.some((entry) => matches(address, entry)))) return client.id;
  }
  return null;
}

function queries(clients: Matcher[], afterSeconds: number) {
  const entries = [...new Set(clients.flatMap((c) => c.match))];
  const groups: string[] = [];
  for (let i = 0; i < entries.length; i += 12) {
    const terms = entries.slice(i, i + 12).flatMap((e) => [`from:${e}`, `to:${e}`, `cc:${e}`]);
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
    const { data: clientRows, error } = await db.from("admin_clients").select("id, email_match").neq("status", "former");
    if (error) throw new Error(error.message);
    const clients = (clientRows ?? [])
      .map((c) => ({ id: c.id as string, match: (c.email_match as string[]) ?? [] }))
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
      const out = h.from === mailbox.email.toLowerCase() || h.from.endsWith(OUR_DOMAIN);
      const clientId = clientFor(out ? h.to : [h.from], clients);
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
