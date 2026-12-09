// Plain-English (and slightly cheeky) wording for the staff admin.
// Lines are picked by a stable hash, so they don't shuffle on every refresh.

const NAMES: Record<string, string> = { max: "Max", tash: "Tash", mariette: "Mariette", natasha: "Natasha" };

export const staffName = (slug: string | null | undefined) => (slug && NAMES[slug]) || "Someone";

function pick<T>(seed: string, list: T[]) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return list[Math.abs(hash) % list.length];
}

/** "Ed" if we know the contact, otherwise the business. */
export function who(client: { name: string; contact_name: string | null }) {
  return client.contact_name?.trim().split(/\s+/)[0] || client.name;
}

export function greeting(name: string, now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "numeric", hourCycle: "h23" }).format(now));
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long" }).format(now);
  if (day === "Friday" && hour >= 12) return `Happy Friday, ${name}. Nearly there.`;
  if (day === "Monday" && hour < 12) return `Morning, ${name}. Monday’s here, coffee first.`;
  if (hour < 12) return `Morning, ${name}.`;
  if (hour < 17) return `Afternoon, ${name}.`;
  return `Evening, ${name}. Still here?`;
}

export function daysAgo(days: number) {
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return `${Math.round(days / 30)} months ago`;
}

export function agoFromIso(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "never";
  return daysAgo(Math.floor((now - Date.parse(iso)) / 86400_000));
}

/** "today", "tomorrow", "on Thursday", "on 18 Dec". */
export function whenDay(date: string, today: string) {
  if (!date) return "some day";
  const diff = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400_000);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  const d = new Date(`${date}T12:00:00Z`);
  if (diff > 1 && diff < 7) return `on ${new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(d)}`;
  return `on ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(d)}`;
}

const WAITING_JOKES = [
  "Still nothing. Not even a carrier pigeon.",
  "Tumbleweed is rolling through the inbox.",
  "Their reply is probably stuck in traffic.",
  "Maybe it went to spam. Maybe they’re on a beach.",
  "The silence is getting loud.",
  "We’ve heard more from the office plant.",
  "Read receipts would be cheating, so let’s just ask.",
];

const QUIET_JOKES = [
  "Suspiciously quiet.",
  "Have they moved to the moon?",
  "No news isn’t always good news.",
  "Time for a friendly “just checking in”.",
  "Pop the kettle on and give them a ring.",
];

export function waitingJoke(seed: string) {
  return pick(seed, WAITING_JOKES);
}

export function quietJoke(seed: string) {
  return pick(seed, QUIET_JOKES);
}

export const EMPTY = {
  checkins: [
    "Nobody needs chasing. Everyone’s replying like angels.",
    "All caught up. Treat yourself to a biscuit.",
  ],
  urgent: ["No fires today. Suspicious, but we’ll take it.", "Nothing on fire. Lovely."],
  meetings: ["No meetings booked. Deep work time.", "Calendar’s clear. Go make something brilliant."],
};

export const emptyLine = (kind: keyof typeof EMPTY, seed: string) => pick(seed, EMPTY[kind]);

/** How we feel about the blog deadline. */
export function blogMood(days: number, notReady: number) {
  if (notReady === 0) return "Every blog is ready. Look at us go. 🎉";
  if (days === 0) return "It’s blog day! Publish button, meet finger.";
  if (days === 1) return "Tomorrow! Fingers on keyboards, please.";
  if (days <= 5) return "Crunch time. Kettle on, notifications off.";
  if (days <= 14) return "Time to get drafting. Future you says thanks.";
  return "Plenty of time. (Famous last words.)";
}

/** A dramatic title for a client who hasn't replied, worse the longer it's been. */
export function ghostTitle(days: number, seed: string) {
  if (days >= 60) return pick(seed, ["Presumed living in a lighthouse", "Legally a myth now", "Last seen boarding a ferry"]);
  if (days >= 45) return pick(seed, ["Entered witness protection", "Faked their own inbox", "Joined a monastery, probably"]);
  if (days >= 30) return pick(seed, ["Phone in a drawer, drawer in the sea", "Replying by carrier snail", "Out of office since autumn"]);
  if (days >= 21) return pick(seed, ["Still drafting it in their head", "Typing… (for three weeks)", "Waiting for Mercury to leave retrograde"]);
  if (days >= 14) return pick(seed, ["Left us on read, emotionally", "Saving it for a special occasion", "Thinking about it in the bath"]);
  return pick(seed, ["Fashionably late", "Probably just busy", "Warming up their fingers"]);
}
