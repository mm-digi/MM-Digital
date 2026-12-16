import { NEWSLETTERS, expectedBy, monthName, monthOf, monthProgress, planFor, type Newsletter } from "@/lib/admin/newsletters";
import { STAFF } from "@/lib/admin/staff";
import { staffName } from "@/lib/admin/words";
import type { NewsletterLog, NewsletterSend, NewsletterWaiting } from "@/pixel/lib/team-fun";
import { markNewsletterSent, markNewsletterWaiting, settleNewsletterWaiting, toggleNewsletterJob, unmarkNewsletterSent } from "./actions";
import { Submit } from "./ui";

export type NewsletterRow = {
  n: Newsletter;
  perMonth: number | null;
  sent: NewsletterSend[];
  /** Sent to the client to look over, waiting for their OK. */
  waiting: NewsletterWaiting[];
  state: "done" | "ok" | "behind" | "open";
  /** Why this month is already taken care of, if it is. */
  covered: string | null;
};

/** This month's newsletters, worked out from the list and what's been marked sent. */
export function newsletterMonth(log: NewsletterLog, today: string) {
  const month = monthOf(today);
  const rows: NewsletterRow[] = [];
  const later: Newsletter[] = [];
  for (const n of NEWSLETTERS) {
    const plan = planFor(n, month);
    if (!plan) {
      later.push(n);
      continue;
    }
    const sent = log.sends.filter((s) => s.newsletter === n.key && monthOf(s.date) === month).sort((a, b) => a.date.localeCompare(b.date));
    const per = plan.perMonth;
    const covered = n.covered?.find((c) => c.month === month)?.note ?? null;
    const waiting = (log.waiting ?? []).filter((w) => w.newsletter === n.key).sort((a, b) => a.since.localeCompare(b.since));
    // One waiting on the client's OK isn't us being behind.
    const state = covered ? "done" : per == null ? "open" : sent.length >= per ? "done" : sent.length + waiting.length < expectedBy(per, today) ? "behind" : "ok";
    rows.push({ n, perMonth: per, sent, waiting, state, covered });
  }
  const target = rows.reduce((sum, r) => sum + (r.perMonth ?? 0), 0);
  const out = rows.reduce((sum, r) => sum + (r.perMonth == null ? 0 : r.covered ? r.perMonth : Math.min(r.sent.length, r.perMonth)), 0);
  const waiting = rows.reduce((sum, r) => sum + r.waiting.length, 0);
  return { month, rows, later, target, out, left: target - out, waiting, behind: rows.filter((r) => r.state === "behind") };
}

const shortDay = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function mood(left: number, daysLeft: number, behind: number) {
  if (left === 0) return "Every newsletter’s out. Inboxes across the land are delighted (or at least not unsubscribing).";
  if (daysLeft <= 3) return `${left} still to send and the month’s nearly over. Mailchimp’s monkey is watching.`;
  if (behind) return "A couple are lagging. Nothing a strong coffee and a subject line with an emoji can’t fix.";
  return "Nicely paced. Spread them out, nobody likes four emails on a Tuesday.";
}

export function NewslettersCard({ log, today, demo }: { log: NewsletterLog; today: string; demo: boolean }) {
  const { month, rows, later, target, out, left, waiting, behind } = newsletterMonth(log, today);
  const daysSince = (date: string) => Math.max(0, Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86400_000));
  const { left: daysLeft } = monthProgress(today);
  const done = new Set(log.setupDone.map((s) => s.key));
  const name = monthName(month);
  const owners = STAFF.filter((s) => rows.some((r) => r.n.owner === s.slug));

  return (
    <section id="newsletters" className="ax-card ax-section">
      <div className="ax-head">
        <h2>💌 {name} newsletters</h2>
        <p>
          {out} of {target} sent · {daysLeft === 0 ? "last day of the month!" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left in ${name}`}
          {waiting > 0 && ` · ${waiting} waiting for the client’s OK`}
          {behind.length > 0 && ` · ${behind.length} behind`}
        </p>
      </div>
      <div className="ax-blog-bar" aria-hidden>
        <span style={{ width: `${target ? Math.round((out / target) * 100) : 0}%` }} />
      </div>
      <p className="ax-joke" style={{ margin: "8px 0 14px" }}>{mood(left, daysLeft, behind.length)}</p>

      {owners.map((owner) => (
        <div key={owner.slug} className="ax-nl-group">
          <h3 className="ax-nl-who">
            <span className={`ax-face ax-face-sm ax-p-${owner.slug}`}>{owner.name[0]}</span>
            {owner.name}
          </h3>
          <div className="ax-nls">
            {rows
              .filter((r) => r.n.owner === owner.slug)
              .map((r) => {
                if (r.covered) {
                  return (
                    <div key={r.n.key} className="ax-nl is-done">
                      <div className="ax-nl-top">
                        <b>{r.n.client}</b>
                        {r.n.platform && <span className="ax-pill mute">{r.n.platform}</span>}
                        <span className="ax-pill ok">Sorted ✓</span>
                      </div>
                      <p className="ax-why">{r.covered}</p>
                    </div>
                  );
                }
                const empty = r.perMonth == null ? 0 : Math.max(0, r.perMonth - r.sent.length - r.waiting.length);
                return (
                  <div key={r.n.key} className={`ax-nl is-${r.state}`}>
                    <div className="ax-nl-top">
                      <b>{r.n.client}</b>
                      {r.n.platform && <span className="ax-pill mute">{r.n.platform}</span>}
                      <span className={`ax-pill ${{ done: "ok", ok: "quiet", behind: "late", open: "none" }[r.state]}`}>
                        {r.perMonth == null
                          ? `${r.sent.length} sent`
                          : r.state === "done"
                            ? `All ${r.perMonth} out ✓`
                            : `${r.sent.length} of ${r.perMonth}${r.state === "behind" ? " · behind" : ""}`}
                      </span>
                    </div>
                    {r.n.note && <p className="ax-why">{r.n.note}</p>}
                    <div className="ax-nl-slots">
                      {r.sent.map((s) => (
                        <form key={s.id} action={unmarkNewsletterSent}>
                          <input type="hidden" name="id" value={s.id} />
                          <button className="ax-nl-slot is-sent" title={`Sent by ${staffName(s.by)}. Click to take it back.`} disabled={demo}>
                            ✓ {shortDay(s.date)}
                          </button>
                        </form>
                      ))}
                      {r.waiting.map((w) => {
                        const days = daysSince(w.since);
                        return (
                          <span key={w.id} className={`ax-nl-slot is-waiting ${days >= 3 ? "is-stale" : ""}`} title={`Sent to ${r.n.client} by ${staffName(w.by)} on ${shortDay(w.since)}`}>
                            👀 With client{days === 0 ? " since today" : ` · ${days} day${days === 1 ? "" : "s"}`}
                          </span>
                        );
                      })}
                      {Array.from({ length: empty }, (_, i) => (
                        <span key={i} className="ax-nl-slot" aria-hidden>
                          {r.sent.length + r.waiting.length + i + 1}
                        </span>
                      ))}
                    </div>
                    {!demo &&
                      r.waiting.map((w) => (
                        <div key={w.id} className="ax-nl-mark ax-nl-waiting">
                          <span className="ax-why" style={{ margin: 0 }}>
                            {daysSince(w.since) >= 3 ? `Still no word from ${r.n.client}. A gentle nudge?` : `Waiting for ${r.n.client} to say they like it`}
                          </span>
                          <form action={settleNewsletterWaiting}>
                            <input type="hidden" name="id" value={w.id} />
                            <input type="hidden" name="how" value="approve" />
                            <Submit className="ax-btn ax-btn-sm ax-btn-pink" busy="Hooray…">👍 Approved &amp; sent</Submit>
                          </form>
                          <form action={settleNewsletterWaiting}>
                            <input type="hidden" name="id" value={w.id} />
                            <input type="hidden" name="how" value="drop" />
                            <Submit className="ax-btn ax-btn-sm" busy="…">✖</Submit>
                          </form>
                        </div>
                      ))}
                    {!demo && (
                      <form action={markNewsletterSent} className="ax-nl-mark">
                        <input type="hidden" name="newsletter" value={r.n.key} />
                        <input className="ax-input ax-nl-date" type="date" name="date" defaultValue={today} max={today} aria-label={`Day the ${r.n.client} newsletter went out`} />
                        <Submit className={`ax-btn ax-btn-sm ${r.state === "done" || r.state === "open" ? "" : "ax-btn-pink"}`} busy="Sending confetti…">
                          {r.state === "done" ? "＋ Sent an extra" : "✓ Mark sent"}
                        </Submit>
                      </form>
                    )}
                    {!demo && (
                      <form action={markNewsletterWaiting} className="ax-nl-mark">
                        <input type="hidden" name="newsletter" value={r.n.key} />
                        <Submit className="ax-btn ax-btn-sm" busy="Off it goes…">👀 Sent to client to approve</Submit>
                      </form>
                    )}
                    {r.n.setup?.map((job) => {
                      const key = `${r.n.key}:${job.key}`;
                      const ticked = done.has(key);
                      return (
                        <form key={key} action={toggleNewsletterJob}>
                          <input type="hidden" name="key" value={key} />
                          <button className={`ax-nl-job ${ticked ? "is-done" : ""}`} aria-pressed={ticked} disabled={demo}>
                            <span aria-hidden>{ticked ? "☑" : "☐"}</span> {ticked ? "Set up: " : "To set up: "}
                            {job.label}
                          </button>
                        </form>
                      );
                    })}
                  </div>
                );
              })}
          </div>
        </div>
      ))}

      {later.length > 0 && (
        <div className="ax-nl-later">
          <b>Coming soon, details TBC:</b>{" "}
          {STAFF.filter((s) => later.some((n) => n.owner === s.slug)).map((s) => (
            <span key={s.slug} className="ax-nl-later-who">
              <span className={`ax-face ax-face-sm ax-p-${s.slug}`}>{s.name[0]}</span>
              {later
                .filter((n) => n.owner === s.slug)
                .map((n) => `${n.client}${n.plan[0] ? ` (from ${monthName(n.plan[0].from)})` : ""}`)
                .join(", ")}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
