import type { Metadata } from "next";
import { PlatformIcon } from "../../social-icons";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDashboard } from "@/lib/clients";
import { canEditClientLights, clientLight, CLIENT_LIGHT_LABEL } from "@/lib/client-health";
import {
  followUpFor,
  loadNotionFeed,
  londonToday,
  taskIsFor,
  type AdminClient,
  type EmailRow,
  type UrgentRow,
} from "@/lib/admin/data";
import { STAFF, requireTeamView } from "@/lib/admin/staff";
import { demoClientPage } from "@/lib/admin/demo";
import { agoFromIso, daysAgo, quietJoke, staffName, waitingJoke, whenDay, who } from "@/lib/admin/words";
import { addBrandItem, addUrgent, chaseNotNeeded, deleteBrandItem, markCheckedIn, resolveUrgent, setClientLight, snoozeClient, updateClient } from "../../actions";
import { Submit } from "../../ui";
import { nextStandingFor } from "@/lib/admin/standing";
import { BrandUpload } from "./brand-upload";
import { ExcuseGenerator } from "../../excuse";
import { postsForDashboard } from "@/pixel/lib/team-fun";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const robots = { index: false, follow: false };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { title: "Client", robots };
  const demo = demoClientPage(id);
  if (demo) return { title: `${demo.client.name} · Team HQ`, robots };
  const { data } = await createAdminClient().from("admin_clients").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ? `${data.name} · Team HQ` : "Client", robots };
}

type BrandItem = {
  id: string;
  kind: "colour" | "font" | "link" | "file" | "note";
  label: string;
  value: string;
  file_path: string | null;
  file_type: string | null;
  file_size: number | null;
  created_by: string;
};

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(new Date(iso));

const size = (bytes: number | null) => (!bytes ? "" : bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Black or white text, whichever reads better on this colour. */
function ink(hex: string) {
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#111" : "#fff";
}

type Meeting = { meeting_date: string; start_time: string | null; title: string };

/** Everything one client's page shows, from Supabase, Notion and the brand-kit store. */
async function loadClient(id: string) {
  const db = createAdminClient();
  const [clientRes, emailRes, urgentRes, brandRes, mailboxRes, notion, meetingRes] = await Promise.all([
    db.from("admin_clients").select("*").eq("id", id).maybeSingle(),
    db.from("admin_emails").select("*").eq("client_id", id).order("sent_at", { ascending: false }).limit(40),
    db.from("admin_urgent").select("*").eq("client_id", id).is("resolved_at", null).order("created_at", { ascending: false }),
    db.from("admin_brand_items").select("*").eq("client_id", id).order("created_at"),
    db.from("admin_mailboxes").select("staff_slug, email"),
    loadNotionFeed(),
    db.from("admin_meetings").select("meeting_date, start_time, title").eq("client_id", id).order("meeting_date").order("start_time", { nullsFirst: true }),
  ]);
  const client = clientRes.data as AdminClient | null;
  if (!client) return null;
  const brand = (brandRes.data ?? []) as BrandItem[];
  const files = brand.filter((b) => b.kind === "file" && b.file_path);
  const signed = new Map<string, string>();
  if (files.length) {
    const { data } = await db.storage.from("brand-kits").createSignedUrls(files.map((f) => f.file_path!), 3600);
    for (const item of data ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
  }
  return {
    client,
    emails: (emailRes.data ?? []) as EmailRow[],
    urgent: (urgentRes.data ?? []) as UrgentRow[],
    brand,
    inboxOf: new Map((mailboxRes.data ?? []).map((m) => [m.staff_slug as string, m.email as string])),
    notion,
    ownMeetings: (meetingRes.data ?? []) as Meeting[],
    signed,
  };
}

/** The same, made up, for the App Store reviewer's login. Nothing is read from Supabase or Notion. */
function demoClient(id: string): Awaited<ReturnType<typeof loadClient>> {
  const demo = demoClientPage(id);
  if (!demo) return null;
  return { ...demo, inboxOf: new Map<string, string>(), signed: new Map<string, string>() };
}

// The newest few emails show; the rest sit behind a drop-down.
const SHOW_EMAILS = 3;

export default async function ClientPage({ params }: Props) {
  const { id } = await params;
  const session = await requireTeamView(`/team-access/clients/${id}/`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const today = londonToday();
  // The App Store reviewer's login only ever sees the made-up demo clients.
  const loaded = session.demo ? demoClient(id) : await loadClient(id);
  if (!loaded) notFound();
  const { client, emails, urgent, brand, inboxOf, notion, ownMeetings, signed } = loaded;

  const posts = postsForDashboard(client.dashboard_slug, notion.socials.posts).slice(0, 6);
  const lastOut = emails.find((e) => e.direction === "out") ?? null;
  const lastIn = emails.find((e) => e.direction === "in") ?? null;
  const follow = followUpFor(client, lastOut, lastIn, today);
  const dashboard = client.dashboard_slug ? getDashboard(client.dashboard_slug) : undefined;
  const light = client.dashboard_slug ? clientLight(client.dashboard_slug, notion.lights) : null;
  const lightNote = client.dashboard_slug ? notion.lightNotes[client.dashboard_slug] ?? "" : "";
  const canLight = Boolean(session.staff && canEditClientLights(session.staff));

  const tasks = notion.feed.tasks.filter((t) => t.status !== "done" && taskIsFor(t, client));
  // Meetings live in Team HQ, not Notion.
  const booked = ownMeetings.find((m) => m.meeting_date >= today);
  const weekly = nextStandingFor(client.name, today, new Set(notion.skips.map((k) => k.key)), notion.meetingChanges);
  // Whichever comes first: a meeting booked in Team HQ or the client's weekly call.
  const nextMeet =
    weekly && (!booked || `${weekly.date}${weekly.time}` < `${booked.meeting_date}${booked.start_time ?? ""}`)
      ? { meeting_date: weekly.date, start_time: weekly.time, title: weekly.standing.title }
      : booked;
  const lastMet = ownMeetings.filter((m) => m.meeting_date < today).at(-1);
  const todo = [...tasks].sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));

  const files = brand.filter((b) => b.kind === "file" && b.file_path);
  const colours = brand.filter((b) => b.kind === "colour");
  const fonts = brand.filter((b) => b.kind === "font");
  const links = brand.filter((b) => b.kind === "link");
  const notes = brand.filter((b) => b.kind === "note");

  // The big friendly sentence at the top.
  const person = who(client);
  let headline: { emoji: string; say: string; why: string; joke?: string };
  if (!client.email_match.length) {
    headline = { emoji: "✉️", say: `Tell us ${person}’s email address`, why: "Add their email or domain below and we’ll keep an eye on replies." };
  } else if (follow?.kind === "waiting") {
    const actor = staffName(follow.lastOut?.staff_slug ?? client.owner_slug);
    headline = {
      emoji: "📬",
      say: `${actor}, email ${person} today`,
      why: `“${follow.lastOut?.subject || "Your last email"}” went ${daysAgo(follow.days)} and there’s been no reply.`,
      joke: waitingJoke(`${client.id}${follow.lastOut?.id}`),
    };
  } else if (follow?.kind === "soon") {
    headline = {
      emoji: "⏳",
      say: `${staffName(follow.lastOut?.staff_slug ?? client.owner_slug)}, email ${person} ${follow.dueIn === 1 ? "tomorrow" : "in 2 days"}`,
      why: "That’s if they haven’t replied by then. Fingers crossed.",
    };
  } else if (follow?.kind === "quiet") {
    headline = { emoji: "🦗", say: `${staffName(client.owner_slug)}, check in with ${person}`, why: `Nothing either way for ${daysAgo(follow.days).replace(" ago", "")}.`, joke: quietJoke(client.id) };
  } else if (client.snoozed_until && client.snoozed_until >= today) {
    headline = { emoji: "😴", say: `Snoozed until ${whenDay(client.snoozed_until, today).replace(/^on /, "")}`, why: "We’ll start nagging again after that." };
  } else if (lastIn) {
    headline = { emoji: "💬", say: `${person} replied ${agoFromIso(lastIn.sent_at)}`, why: "All good here. The ball’s in our court if anything." };
  } else if (lastOut) {
    headline = { emoji: "📤", say: `${staffName(lastOut.staff_slug)} emailed ${person} ${agoFromIso(lastOut.sent_at)}`, why: `We’ll remind you if there’s no reply in ${client.followup_days} days.` };
  } else {
    headline = { emoji: "🌱", say: "No emails yet", why: "Once someone connects their Gmail and emails them, it’ll show up here." };
  }

  const mailRow = (e: (typeof emails)[number]) => {
                const inbox = inboxOf.get(e.staff_slug);
                const mineToOpen = inbox && e.staff_slug === session.staff;
                return (
                  <div key={e.id} className="ax-mail">
                    <span className="ax-mail-dir" title={e.direction === "out" ? "We sent this" : "They sent this"}>{e.direction === "out" ? "📤" : "📥"}</span>
                    <div style={{ minWidth: 0 }}>
                      <b>
                        {e.direction === "out" ? `${staffName(e.staff_slug)} → them` : `Them → ${staffName(e.staff_slug)}`} · {e.subject || "(no subject)"}
                      </b>
                      {e.snippet && <p>{e.snippet}</p>}
                      {mineToOpen && (
                        <a className="ax-why" style={{ fontSize: 13 }} href={`https://mail.google.com/mail/u/?authuser=${encodeURIComponent(inbox)}#all/${e.thread_id}`} target="_blank" rel="noreferrer">
                          Open in Gmail ↗
                        </a>
                      )}
                    </div>
                    <time dateTime={e.sent_at}>{longDate(e.sent_at)}</time>
                  </div>
                );
              };
  return (
    <div className="ax">
      <Link className="ax-crumb" href="/team-access/">← Team HQ</Link>

      <div className="ax-hero">
        <div>
          <span className="ax-eyebrow">{client.status === "lead" ? "Lead" : client.status === "active" ? "Client" : client.status === "paused" ? "Paused client" : "Former client"}</span>
          <h1 className="ax-serif">
            {client.name}
            {light && <span className={`ax-dot ${light}`} title={CLIENT_LIGHT_LABEL[light]} />}
          </h1>
          <div className="ax-facts">
            {client.owner_slug && (
              <span>
                Looked after by <b>{staffName(client.owner_slug)}</b>
              </span>
            )}
            {client.contact_name && <span>👤 {client.contact_name}</span>}
            {client.contact_email && <a href={`mailto:${client.contact_email}`}>{client.contact_email}</a>}
            {client.contact_phone && <a href={`tel:${(/\+?\d[\d\s]{6,}\d/.exec(client.contact_phone)?.[0] ?? client.contact_phone).replace(/\s/g, "")}`}>{client.contact_phone}</a>}
            {client.website && (
              <a href={client.website.startsWith("http") ? client.website : `https://${client.website}`} target="_blank" rel="noreferrer">
                Website ↗
              </a>
            )}
            {nextMeet && <span>📅 {nextMeet.title} {whenDay(nextMeet.meeting_date, today)}{nextMeet.start_time ? ` at ${nextMeet.start_time}` : ""}</span>}
            {lastMet && <span>☕ Last met {agoFromIso(`${lastMet.meeting_date}T12:00:00Z`)}</span>}
            {dashboard && <a href={`/${dashboard.slug}/`}>Analytics dashboard</a>}
          </div>
        </div>
      </div>

      {light && client.dashboard_slug && (
        <div className={`ax-card ax-light-card ${light}`}>
          <span className={`ax-dot ${light}`} />
          <div className="ax-light-body">
            <p className="ax-say" style={{ fontSize: 16 }}>
              Pixel light: {CLIENT_LIGHT_LABEL[light]}
            </p>
            {canLight ? (
              <form action={setClientLight} className="ax-light-form">
                <input type="hidden" name="slug" value={client.dashboard_slug} />
                <input className="ax-input ax-input-sm" name="note" defaultValue={lightNote} maxLength={200} placeholder={light === "green" ? "All good? Add a note if you like" : "Why? e.g. unhappy with last month’s leads"} />
                <Submit className="ax-btn ax-btn-sm" busy="…">Save</Submit>
                {(["green", "amber", "red"] as const).map((l) => (
                  <button key={l} name="light" value={l} className="ax-light-pick" aria-pressed={l === light} aria-label={`Make it ${CLIENT_LIGHT_LABEL[l].toLowerCase()}`} title={CLIENT_LIGHT_LABEL[l]}>
                    <span className={`ax-dot ${l}`} />
                  </button>
                ))}
              </form>
            ) : (
              <p className="ax-why">{lightNote || "No reason noted yet. Tash or Max can add one."}</p>
            )}
          </div>
        </div>
      )}

      <div className="ax-card ax-status-card">
        <div className="ax-item" style={{ background: "none", border: 0, padding: 0 }}>
          <span className="ax-face ax-face-emoji">{headline.emoji}</span>
          <div>
            <p className="ax-say">{headline.say}</p>
            <p className="ax-why">{headline.why}</p>
            {headline.joke && <p className="ax-joke">{headline.joke}</p>}
          </div>
        </div>
        {client.email_match.length > 0 && (
        <div className="ax-row">
          <form action={markCheckedIn}>
            <input type="hidden" name="id" value={client.id} />
            <Submit className="ax-btn ax-btn-pink" busy="Nice…">✓ I’ve checked in</Submit>
          </form>
          {follow && (
            <form action={chaseNotNeeded}>
              <input type="hidden" name="id" value={client.id} />
              <Submit busy="Crossing it off…">🙅 Chase-up not needed</Submit>
            </form>
          )}
          <form action={snoozeClient} className="ax-row">
            <input type="hidden" name="id" value={client.id} />
            <select className="ax-select" name="days" defaultValue="7" style={{ width: "auto", borderRadius: 999, padding: "9px 14px" }} aria-label="Snooze for">
              <option value="3">3 days</option>
              <option value="7">1 week</option>
              <option value="14">2 weeks</option>
              <option value="30">1 month</option>
            </select>
            <Submit busy="Snoozing…">😴 Snooze</Submit>
          </form>
          {follow && <ExcuseGenerator name={person.split(" ")[0] || "there"} seed={client.name.length} />}
        </div>
        )}
      </div>
      {client.checked_in_at && (
        <p className="ax-joke" style={{ marginTop: 8 }}>
          Last checked in by {staffName(client.checked_in_by)} {agoFromIso(client.checked_in_at)}.
        </p>
      )}

      {urgent.length > 0 && (
        <section className="ax-section" style={{ marginTop: 24 }}>
          <div className="ax-list">
            {urgent.map((u) => (
              <div key={u.id} className="ax-item is-red">
                <span className="ax-face ax-face-emoji">🔥</span>
                <div>
                  <p className="ax-say" style={{ fontSize: 17 }}>{u.title}</p>
                  <p className="ax-why">
                    {[u.assignee_slug ? `For ${staffName(u.assignee_slug)}` : "", u.due_date ? `due ${whenDay(u.due_date, today)}` : "", `flagged by ${staffName(u.created_by)}`].filter(Boolean).join(" · ")}
                  </p>
                  {u.detail && <p className="ax-joke" style={{ fontStyle: "normal" }}>{u.detail}</p>}
                  <div className="ax-row">
                    <form action={resolveUrgent}>
                      <input type="hidden" name="id" value={u.id} />
                      <Submit className="ax-btn ax-btn-sm ax-btn-pink" busy="Putting it out…">✓ Sorted</Submit>
                    </form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="ax-grid-2" style={{ marginTop: 24 }}>
        <section className="ax-card">
          <div className="ax-head">
            <h2>Emails</h2>
            <p>{emails.length ? `Latest ${emails.length}` : ""}</p>
          </div>
          {emails.length === 0 ? (
            <div className="ax-empty">
              <span>📭</span>
              {client.email_match.length ? "No emails found in the last 60 days." : "Add their email below to start tracking."}
            </div>
          ) : (
            <>
              <div className="ax-timeline">{emails.slice(0, SHOW_EMAILS).map(mailRow)}</div>
              {emails.length > SHOW_EMAILS && (
                <details className="ax-ghosts-more ax-mail-more">
                  <summary>Show {emails.length - SHOW_EMAILS} older email{emails.length - SHOW_EMAILS === 1 ? "" : "s"} ▾</summary>
                  <div className="ax-timeline">{emails.slice(SHOW_EMAILS).map(mailRow)}</div>
                </details>
              )}
            </>
          )}
        </section>

        <section className="ax-card">
          <div className="ax-head">
            <h2>Notion</h2>
            <p>{client.notion_name ? `Matching “${client.notion_name}”` : "Matching the client name"}</p>
          </div>
          <p className="ax-eyebrow" style={{ margin: "0 0 6px" }}>Open tasks</p>
          {todo.length === 0 ? (
            <div className="ax-empty"><span>🧘</span>Nothing open in Notion for them.</div>
          ) : (
            todo.slice(0, 20).map((t) => (
              <a key={t.id} className="ax-meet" href={t.notionUrl ?? "#"} target="_blank" rel="noreferrer">
                <span className="ax-time" style={{ minWidth: 90, color: t.overdue ? "var(--ax-red)" : undefined }}>{t.date ? whenDay(t.date, today).replace(/^on /, "") : "No date"}</span>
                <span>
                  {t.priority === "urgent" ? "🚨 " : t.priority === "high" ? "❗ " : ""}
                  {t.title} <span className="ax-why" style={{ display: "inline" }}>· {t.assigneeName}</span>
                </span>
              </a>
            ))
          )}
          {notion.feed.message && <p className="ax-joke" style={{ marginTop: 12 }}>{notion.feed.message}</p>}
        </section>
      </div>

      {posts.length > 0 && (
        <section id="posts" className="ax-section ax-card">
          <div className="ax-head">
            <h2>Latest posts</h2>
            <p>Instagram, Facebook and LinkedIn, via Windsor</p>
          </div>
          <ul className="ax-posts">
            {posts.map((p) => (
              <li key={p.id}>
                <a href={p.url || undefined} target="_blank" rel="noreferrer">
                  <PlatformIcon platform={p.platform} />
                  <span className="ax-post-text">
                    <b>{agoFromIso(p.at)}</b> · {p.text || (p.type ? `A ${p.type.replace("_", " ")}` : "No caption")}
                  </span>
                  <span className="ax-post-stats">
                    {[p.reach != null && `${p.reach.toLocaleString("en-GB")} ${p.platform === "facebook" ? "seen" : "reached"}`, p.likes != null && `♥ ${p.likes}`, p.comments != null && `💬 ${p.comments}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ax-section ax-card">
        <div className="ax-head">
          <h2>Brand kit</h2>
          <p>Everything you need to make something on-brand</p>
        </div>
        <div className="ax-kit-tabs">
          <div>
            <p className="ax-eyebrow" style={{ marginBottom: 10 }}>Colours</p>
            {colours.length ? (
              <div className="ax-swatches">
                {colours.map((c) => (
                  <div key={c.id} className="ax-swatch">
                    <div className="ax-swatch-colour" style={{ background: c.value, color: ink(c.value), padding: 8, fontSize: 13 }}>{c.label}</div>
                    <div className="ax-swatch-body">
                      <b>{c.value}</b>
                      <form action={deleteBrandItem}>
                        <input type="hidden" name="id" value={c.id} />
                        <button className="ax-x" title="Remove colour">×</button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="ax-why">No colours yet. Beige is not a brand.</p>
            )}
            <form action={addBrandItem} className="ax-row" style={{ marginTop: 12 }}>
              <input type="hidden" name="client_id" value={client.id} />
              <input type="hidden" name="kind" value="colour" />
              <input className="ax-input" name="value" required placeholder="#FF808B" style={{ width: 120 }} />
              <input className="ax-input" name="label" placeholder="Name (e.g. Primary pink)" style={{ flex: "1 1 150px", width: "auto" }} />
              <Submit className="ax-btn ax-btn-sm" close>＋ Colour</Submit>
            </form>

            <p className="ax-eyebrow" style={{ margin: "26px 0 10px" }}>Fonts</p>
            {fonts.map((f) => (
              <div key={f.id} className="ax-kit-row">
                <span className="ax-kit-main">
                  <span style={{ fontFamily: `"${f.value}", inherit`, fontSize: 20 }}>Aa</span>
                  <span><b>{f.value}</b>{f.label && <span className="ax-why" style={{ display: "inline" }}> · {f.label}</span>}</span>
                </span>
                <form action={deleteBrandItem}>
                  <input type="hidden" name="id" value={f.id} />
                  <button className="ax-x" title="Remove font">×</button>
                </form>
              </div>
            ))}
            <form action={addBrandItem} className="ax-row" style={{ marginTop: 10 }}>
              <input type="hidden" name="client_id" value={client.id} />
              <input type="hidden" name="kind" value="font" />
              <input className="ax-input" name="value" required placeholder="Font name" style={{ flex: "1 1 140px", width: "auto" }} />
              <input className="ax-input" name="label" placeholder="Used for (headings)" style={{ flex: "1 1 140px", width: "auto" }} />
              <Submit className="ax-btn ax-btn-sm" close>＋ Font</Submit>
            </form>
          </div>

          <div>
            <p className="ax-eyebrow" style={{ marginBottom: 10 }}>Files</p>
            {files.map((f) => {
              const url = signed.get(f.file_path!);
              const image = f.file_type?.startsWith("image/");
              return (
                <div key={f.id} className="ax-kit-row">
                  <a className="ax-kit-main" href={url} target="_blank" rel="noreferrer" download={f.label}>
                    {image && url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt="" style={{ width: 44, height: 44, objectFit: "contain", borderRadius: 10, background: "#fff" }} />
                    ) : (
                      <span className="ax-face ax-face-emoji" style={{ width: 44, height: 44, borderRadius: 10 }}>📄</span>
                    )}
                    <span>
                      {f.label} <span className="ax-why" style={{ display: "inline" }}>· {size(f.file_size)}</span>
                    </span>
                  </a>
                  <form action={deleteBrandItem}>
                    <input type="hidden" name="id" value={f.id} />
                    <button className="ax-x" title="Delete file">×</button>
                  </form>
                </div>
              );
            })}
            <div style={{ marginTop: 10 }}>
              <BrandUpload clientId={client.id} />
            </div>

            <p className="ax-eyebrow" style={{ margin: "26px 0 10px" }}>Links</p>
            {links.map((l) => (
              <div key={l.id} className="ax-kit-row">
                <a className="ax-kit-main" href={l.value} target="_blank" rel="noreferrer">
                  <span>🔗</span>
                  <span>{l.label || l.value.replace(/^https?:\/\//, "")}</span>
                </a>
                <form action={deleteBrandItem}>
                  <input type="hidden" name="id" value={l.id} />
                  <button className="ax-x" title="Remove link">×</button>
                </form>
              </div>
            ))}
            <form action={addBrandItem} className="ax-row" style={{ marginTop: 10 }}>
              <input type="hidden" name="client_id" value={client.id} />
              <input type="hidden" name="kind" value="link" />
              <input className="ax-input" name="value" required placeholder="Canva, Drive, Figma link" style={{ flex: "1 1 160px", width: "auto" }} />
              <input className="ax-input" name="label" placeholder="Label" style={{ flex: "1 1 110px", width: "auto" }} />
              <Submit className="ax-btn ax-btn-sm" close>＋ Link</Submit>
            </form>

            <p className="ax-eyebrow" style={{ margin: "26px 0 10px" }}>Tone & notes</p>
            {notes.map((n) => (
              <div key={n.id} className="ax-kit-row">
                <span className="ax-why" style={{ marginTop: 0, whiteSpace: "pre-wrap" }}>{n.value}</span>
                <form action={deleteBrandItem}>
                  <input type="hidden" name="id" value={n.id} />
                  <button className="ax-x" title="Remove note">×</button>
                </form>
              </div>
            ))}
            <form action={addBrandItem} className="ax-form" style={{ marginTop: 10 }}>
              <input type="hidden" name="client_id" value={client.id} />
              <input type="hidden" name="kind" value="note" />
              <textarea className="ax-textarea" name="value" required placeholder="e.g. Friendly, never salesy. Always ‘Waldron’s’ with the apostrophe." style={{ minHeight: 70 }} />
              <div><Submit className="ax-btn ax-btn-sm" close>＋ Note</Submit></div>
            </form>
          </div>
        </div>
      </section>

      <div className="ax-grid-2">
        <section className="ax-section ax-card">
          <div className="ax-head">
            <h2>Details</h2>
          </div>
          <form action={updateClient} className="ax-form">
            <input type="hidden" name="id" value={client.id} />
            <div className="ax-form-2">
              <label className="ax-label">Business name<input className="ax-input" name="name" defaultValue={client.name} required /></label>
              <label className="ax-label">
                Status
                <select className="ax-select" name="status" defaultValue={client.status}>
                  <option value="active">Active client</option>
                  <option value="lead">Lead</option>
                  <option value="paused">Paused</option>
                  <option value="former">Former client</option>
                </select>
              </label>
              <label className="ax-label">Main contact<input className="ax-input" name="contact_name" defaultValue={client.contact_name ?? ""} placeholder="Ed Smith" /></label>
              <label className="ax-label">
                Who looks after them?
                <select className="ax-select" name="owner_slug" defaultValue={client.owner_slug ?? ""}>
                  <option value="">Nobody yet</option>
                  {STAFF.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
              </label>
              <label className="ax-label">Contact email<input className="ax-input" name="contact_email" type="email" defaultValue={client.contact_email ?? ""} /></label>
              <label className="ax-label">Phone<input className="ax-input" name="contact_phone" defaultValue={client.contact_phone ?? ""} /></label>
              <label className="ax-label">Website<input className="ax-input" name="website" defaultValue={client.website ?? ""} /></label>
              <label className="ax-label">
                Nudge after <small>days with no reply</small>
                <input className="ax-input" name="followup_days" type="number" min={1} max={60} defaultValue={client.followup_days} />
              </label>
            </div>
            <label className="ax-label">
              Their email domains and addresses
              <small>How we spot their emails. Use the domain for company email (auricperformance.co.uk), and full addresses for Gmail, Hotmail and so on. Put <b>to:</b> in front of one we only send to, like a brand inbox that only sends newsletters (to:lostinhound.co.uk).</small>
              <input className="ax-input" name="email_match" defaultValue={client.email_match.join(", ")} placeholder="theirbusiness.co.uk, owner@gmail.com" />
            </label>
            <label className="ax-label">
              Name in Notion <small>only if the Notion Client field spells it differently</small>
              <input className="ax-input" name="notion_name" defaultValue={client.notion_name ?? ""} />
            </label>
            <label className="ax-label">
              Notes
              <textarea className="ax-textarea" name="notes" defaultValue={client.notes} placeholder="Anything the team should know: how they like to be contacted, what they’re like, who signs things off." />
            </label>
            <div><Submit className="ax-btn ax-btn-pink" busy="Saving…">Save changes</Submit></div>
          </form>
        </section>

        <section className="ax-section ax-card">
          <div className="ax-head">
            <h2>Flag something urgent</h2>
          </div>
          <form action={addUrgent} className="ax-form">
            <input type="hidden" name="client_id" value={client.id} />
            <input className="ax-input" name="title" required maxLength={200} placeholder={`What’s up with ${client.name}?`} />
            <select className="ax-select" name="assignee_slug" defaultValue={session.staff ?? ""}>
              <option value="">Who’s on it?</option>
              {STAFF.map((s) => (
                <option key={s.slug} value={s.slug}>{s.name}</option>
              ))}
            </select>
            <label className="ax-label">
              Needs doing by <small>(optional)</small>
              <input className="ax-input" type="date" name="due_date" />
            </label>
            <textarea className="ax-textarea" name="detail" maxLength={2000} placeholder="Details" style={{ minHeight: 70 }} />
            <div><Submit className="ax-btn ax-btn-pink" busy="Raising the alarm…" close>🔥 Flag it</Submit></div>
          </form>
        </section>
      </div>
    </div>
  );
}
