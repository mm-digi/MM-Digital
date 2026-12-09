import { createAdminClient } from "@/lib/supabase/admin";
import type { AdminClient } from "@/lib/admin/data";

// Reads the client profiles under MM DIGITAL HQ → Clients in Notion and fills in
// Team HQ: contacts, email matching, website, brand kit and notes. It only fills
// gaps. Anything already typed into Team HQ is left alone, so it's safe to re-run.

const CLIENTS_PAGE = process.env.NOTION_CLIENTS_PAGE_ID?.trim() || "38b25a60-b082-8093-886c-d875857171b9";

const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "hotmail.co.uk", "live.com", "live.co.uk",
  "yahoo.com", "yahoo.co.uk", "icloud.com", "me.com", "aol.com", "btinternet.com", "protonmail.com", "msn.com",
]);

// Notion page titles that don't look like the Team HQ name.
const ALIASES: Record<string, string> = {
  auricperfomance: "auricperformance",
  sms: "searchmortgagesolutions",
  intentionaldating: "forth",
};

type Line = { type: string; text: string; links: string[] };

export type NotionProfile = {
  pageId: string;
  url: string;
  title: string;
  contact: string;
  emails: string[];
  phone: string;
  website: string;
  status: "active" | "paused" | "former";
  drive: string;
  colours: { hex: string; label: string }[];
  fonts: { name: string; label: string }[];
  links: { label: string; url: string }[];
  tone: string;
  notes: string;
};

async function notion<T>(path: string): Promise<T> {
  const token = process.env.NOTION_TOKEN?.trim();
  if (!token) throw new Error("NOTION_TOKEN is not set.");
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`https://api.notion.com/v1${path}`, {
      headers: { Authorization: `Bearer ${token}`, "Notion-Version": process.env.NOTION_VERSION?.trim() || "2022-06-28" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 429 && attempt < 4) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      continue;
    }
    const body = (await response.json()) as T & { message?: string };
    if (!response.ok) throw new Error(body.message || `Notion returned ${response.status}.`);
    return body;
  }
}

type Block = { id: string; type: string; has_children?: boolean; [key: string]: unknown };
type RichText = { plain_text?: string; href?: string | null };

async function children(id: string) {
  const all: Block[] = [];
  let cursor = "";
  do {
    const page = await notion<{ results: Block[]; has_more: boolean; next_cursor: string | null }>(
      `/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`,
    );
    all.push(...page.results);
    cursor = page.has_more && page.next_cursor ? page.next_cursor : "";
  } while (cursor);
  return all;
}

function line(block: Block): Line {
  const value = (block[block.type] ?? {}) as { rich_text?: RichText[] };
  const parts = value.rich_text ?? [];
  return {
    type: block.type === "bulleted_list_item" || block.type === "numbered_list_item" ? "item" : block.type.startsWith("heading") ? "heading" : "p",
    text: parts.map((p) => p.plain_text ?? "").join("").trim(),
    links: parts.map((p) => p.href).filter((h): h is string => Boolean(h)),
  };
}

async function pageLines(pageId: string) {
  const lines: Line[] = [];
  for (const block of await children(pageId)) {
    if (block.type === "child_page" || block.type === "child_database") continue;
    lines.push(line(block));
    if (block.has_children) for (const child of await children(block.id)) lines.push({ ...line(child), type: "item" });
  }
  return lines;
}

const blank = (text: string) => !text || /^\[(add|confirm|tbc)[^\]]*\]$/i.test(text.trim()) || /^\[.*\]$/.test(text.trim());
const squash = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]/g, "");

/** The lines under a heading, up to the next heading. */
function section(lines: Line[], name: RegExp) {
  const start = lines.findIndex((l) => l.type === "heading" && name.test(l.text));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && l.type === "heading");
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

/** "Label: value" paragraphs, plus the bullet points under each label. */
function fields(lines: Line[]) {
  const out = new Map<string, { value: string; items: Line[] }>();
  let current: { value: string; items: Line[] } | null = null;
  for (const l of lines) {
    const match = l.type === "p" ? /^([A-Za-z][A-Za-z /&'’]{1,40}):\s*(.*)$/.exec(l.text) : null;
    if (match && !/^https?$/i.test(match[1])) {
      current = { value: match[2].trim(), items: [] };
      out.set(match[1].trim().toLowerCase(), current);
    } else if (current && (l.type === "item" || l.type === "p")) {
      current.items.push(l);
    }
  }
  return out;
}

const urls = (text: string) => [...text.matchAll(/https?:\/\/[^\s)\]]+/g)].map((m) => m[0]);

export function parseProfile(pageId: string, url: string, title: string, lines: Line[]): NotionProfile {
  const overview = fields(section(lines, /client overview/i));
  const brand = fields(section(lines, /brand summary/i));
  const tone = fields(section(lines, /tone of voice/i));
  const get = (map: Map<string, { value: string; items: Line[] }>, ...keys: string[]) => {
    for (const key of keys) {
      const hit = map.get(key);
      if (hit) return hit;
    }
    return { value: "", items: [] as Line[] };
  };

  const contactField = get(overview, "key contacts", "key contact");
  const contactRaw = contactField.value || contactField.items.find((i) => !blank(i.text))?.text || "";
  const contact = blank(contactRaw) ? "" : contactRaw.split(/[,(]| - /)[0].trim().slice(0, 120);

  const emailText = get(overview, "email", "emails").value;
  const emails = [...new Set([...emailText.matchAll(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0].toLowerCase()))];
  const websiteRaw = get(overview, "website").value;
  const website = blank(websiteRaw) || /tbc/i.test(websiteRaw) ? "" : websiteRaw.split(/\s/)[0].replace(/\/?#?$/, "");
  const phoneRaw = get(overview, "phone").value;
  const statusRaw = get(overview, "current status", "status").value.toLowerCase();
  const status = /former|ended|left|cancel/.test(statusRaw) ? "former" : /paus|hold/.test(statusRaw) ? "paused" : "active";

  const driveLine = section(lines, /google drive/i).flatMap((l) => [...urls(l.text), ...l.links]);

  const colourField = get(brand, "brand colours", "brand colors", "colours", "colors");
  const colours: NotionProfile["colours"] = [];
  for (const l of [{ text: colourField.value } as Line, ...colourField.items]) {
    for (const piece of l.text.split(/,(?=[^,]*#)/)) {
      const hex = /#([0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(piece);
      if (!hex) continue;
      const label = piece
        .replace(hex[0], "")
        .replace(/^[\s—–:-]+|[\s—–:-]+$/g, "")
        .replace(/\s+[—–-]\s+/g, " · ")
        .trim();
      const value = `#${hex[1].toUpperCase()}`;
      if (!colours.some((c) => c.hex === value)) colours.push({ hex: value, label: label.slice(0, 120) });
    }
  }

  const fonts: NotionProfile["fonts"] = [];
  const typeNotes: string[] = [];
  for (const item of get(brand, "typography", "fonts").items) {
    if (blank(item.text) || /^hierarchy/i.test(item.text)) continue;
    const split = /^(.{1,40}?)\s*(?::| - | — | – )\s*(.+)$/.exec(item.text);
    const label = split ? split[1].trim() : "";
    const name = (split ? split[2] : item.text).trim();
    if (!name) continue;
    // "Tall, clean sans-serif" describes a font rather than naming one.
    if (name.length > 40 || /[,(]/.test(name) || name.split(/\s+/).length > 4) {
      typeNotes.push(item.text);
      continue;
    }
    const seen = fonts.find((f) => f.name.toLowerCase() === name.toLowerCase());
    if (seen) seen.label = [seen.label, label].filter(Boolean).join(", ");
    else fonts.push({ name, label });
  }

  const links: NotionProfile["links"] = [];
  for (const item of get(brand, "logo").items) {
    const label = /guideline/i.test(item.text) ? "Brand guidelines" : /logo/i.test(item.text) ? "Logo files" : "";
    for (const href of [...item.links, ...urls(item.text)]) if (label) links.push({ label, url: href });
  }

  const bullets = (...keys: string[]) => get(tone, ...keys).items.map((i) => i.text).filter((t) => !blank(t));
  const toneParts = [
    ["Personality", get(tone, "brand personality").value],
    ["Audience", get(tone, "target audience").value],
    ["Sounds like", bullets("how the brand sounds").join("; ")],
    ["Do", bullets("content dos").join("; ")],
    ["Don’t", bullets("content don'ts", "content don’ts").join("; ")],
    ["Type", typeNotes.join("; ")],
  ].filter(([, v]) => v && !blank(v));
  const toneText = toneParts.map(([k, v]) => `${k}: ${v}`).join("\n");

  const important = section(lines, /important notes/i)
    .filter((l) => l.type === "item" && !blank(l.text) && !/^\[add/i.test(l.text))
    .map((l) => `• ${l.text}`);

  return {
    pageId,
    url,
    title: title.trim(),
    contact,
    emails,
    phone: blank(phoneRaw) ? "" : phoneRaw.slice(0, 40),
    website,
    status,
    drive: driveLine[0] ?? "",
    colours,
    fonts,
    links,
    tone: toneText,
    notes: important.join("\n"),
  };
}

export async function readNotionProfiles() {
  const pages = (await children(CLIENTS_PAGE)).filter((b) => b.type === "child_page");
  const profiles: NotionProfile[] = [];
  // Three at a time keeps us inside Notion's rate limit.
  for (let i = 0; i < pages.length; i += 3) {
    const batch = await Promise.all(
      pages.slice(i, i + 3).map(async (page) => {
        const title = (page.child_page as { title?: string })?.title ?? "";
        const lines = await pageLines(page.id);
        return parseProfile(page.id, `https://www.notion.so/${page.id.replace(/-/g, "")}`, title, lines);
      }),
    );
    profiles.push(...batch);
  }
  return profiles;
}

const siteOf = (website: string) => website.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0].toLowerCase();

/**
 * Company addresses on their own website's domain match the whole domain.
 * Personal (Gmail, Outlook...) and other companies' addresses match exactly.
 * Anything another client already owns is left out.
 */
function matchFor(profile: NotionProfile, taken: Set<string>) {
  const site = siteOf(profile.website);
  const out: string[] = [];
  for (const email of profile.emails) {
    const domain = email.split("@")[1];
    const ownDomain = !FREE_MAIL.has(domain) && Boolean(site) && (domain === site || site.endsWith(`.${domain}`));
    const entry = ownDomain ? domain : email;
    if (taken.has(entry) || (!FREE_MAIL.has(domain) && taken.has(domain))) continue;
    if (!out.includes(entry)) out.push(entry);
  }
  return out;
}

export type ImportReport = { matched: string[]; created: string[]; skipped: string[]; brandAdded: number };

export async function importNotionClients(by: string): Promise<ImportReport> {
  const db = createAdminClient();
  const profiles = await readNotionProfiles();
  const { data, error } = await db.from("admin_clients").select("*");
  if (error) throw new Error(error.message);
  const clients = (data ?? []) as AdminClient[];
  const report: ImportReport = { matched: [], created: [], skipped: [], brandAdded: 0 };

  // Who already owns which domains/addresses, so two clients never claim the same one.
  const taken = new Set(clients.flatMap((c) => c.email_match));
  // Websites claim their own domain first (Intentional Dating lists Lost In Hound's inbox).
  const siteOwner = new Map<string, string>();
  for (const p of profiles) {
    const site = siteOf(p.website);
    if (site) siteOwner.set(site, p.pageId);
  }

  const findClient = (title: string) => {
    const key = ALIASES[squash(title)] ?? squash(title);
    return (
      clients.find((c) => squash(c.name) === key || squash(c.notion_name ?? "") === squash(title)) ??
      clients.find((c) => {
        const name = squash(c.name);
        return key.length >= 5 && name.length >= 5 && (name.includes(key) || key.includes(name));
      })
    );
  };

  for (const profile of profiles) {
    if (!profile.title) continue;
    const emptyPage = !profile.emails.length && !profile.website && !profile.contact && !profile.colours.length;
    const forThisClient = new Set(taken);
    for (const [site, owner] of siteOwner) if (owner !== profile.pageId) forThisClient.add(site);
    const match = matchFor(profile, forThisClient);

    let client = findClient(profile.title);
    if (!client) {
      const { data: made, error: makeError } = await db
        .from("admin_clients")
        .insert({ name: profile.title, status: profile.status, notion_name: profile.title })
        .select("*")
        .single();
      if (makeError || !made) {
        report.skipped.push(`${profile.title} (${makeError?.message ?? "not saved"})`);
        continue;
      }
      client = made as AdminClient;
      clients.push(client);
      report.created.push(profile.title);
    } else {
      report.matched.push(profile.title === client.name ? client.name : `${profile.title} → ${client.name}`);
    }
    if (emptyPage) continue;

    const update: Partial<AdminClient> = {};
    if (!client.notion_name) update.notion_name = profile.title;
    if (!client.contact_name && profile.contact) update.contact_name = profile.contact;
    if (!client.contact_email && profile.emails[0]) update.contact_email = profile.emails[0];
    if (!client.contact_phone && profile.phone) update.contact_phone = profile.phone;
    if (!client.website && profile.website) update.website = profile.website;
    if (!client.email_match.length && match.length) update.email_match = match;
    if (!client.notes && profile.notes) update.notes = profile.notes;
    if (Object.keys(update).length) {
      await db.from("admin_clients").update({ ...update, updated_at: new Date().toISOString() }).eq("id", client.id);
      for (const entry of update.email_match ?? []) taken.add(entry);
    }

    // Brand kit: add what isn't there yet.
    const { data: existing } = await db.from("admin_brand_items").select("kind, value").eq("client_id", client.id);
    const have = new Set((existing ?? []).map((b) => `${b.kind}:${String(b.value).toLowerCase()}`));
    const rows: Record<string, string>[] = [];
    const add = (kind: string, value: string, label: string) => {
      const key = `${kind}:${value.toLowerCase()}`;
      if (!value || have.has(key)) return;
      have.add(key);
      rows.push({ client_id: client!.id, kind, value, label, created_by: by });
    };
    add("link", profile.url, "Notion profile");
    if (profile.drive) add("link", profile.drive, "Google Drive");
    for (const link of profile.links) add("link", link.url, link.label);
    for (const colour of profile.colours) add("colour", colour.hex, colour.label);
    for (const font of profile.fonts) add("font", font.name, font.label);
    if (profile.tone) add("note", profile.tone, "Tone of voice");
    if (rows.length) {
      const { error: brandError } = await db.from("admin_brand_items").insert(rows);
      if (!brandError) report.brandAdded += rows.length;
    }
  }
  return report;
}
