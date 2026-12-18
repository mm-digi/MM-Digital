import type { StaffSlug } from "@/lib/admin/staff";

/**
 * The client newsletters we send, and how many a month. Hard-coded like the
 * weekly meetings: change this list when a client's plan changes. What's
 * been sent each month is stored in the Pixel settings store
 * (key `team_newsletters`, see src/pixel/lib/team-fun.ts).
 */
export type Newsletter = {
  key: string;
  client: string;
  owner: StaffSlug;
  /** Where it's built and sent from. */
  platform?: "Mailchimp" | "Shopify";
  /** How many a month, from a month ("YYYY-MM") onwards. Latest matching entry wins. null: not agreed yet. */
  plan: { from: string; perMonth: number | null }[];
  /** Shown under the name, e.g. what the sends are. */
  note?: string;
  /** Months that are already taken care of, e.g. a daily run that's all scheduled. They count as done. */
  covered?: { month: string; note: string }[];
  /** One-off setup jobs. Ticked off on the dashboard. */
  setup?: { key: string; label: string }[];
};

export const NEWSLETTERS: Newsletter[] = [
  { key: "pebble-brook", client: "Pebble Brook", owner: "tash", plan: [{ from: "2026-01", perMonth: 4 }] },
  {
    key: "evolution-padel",
    client: "Evolution Padel",
    owner: "tash",
    platform: "Mailchimp",
    plan: [
      { from: "2026-01", perMonth: 2 },
      { from: "2027-01", perMonth: 4 },
    ],
    note: "Goes up to 4 a month in January",
    setup: [{ key: "welcome-automation", label: "Welcome email automation for new sign-ups (“opening soon”)" }],
  },
  { key: "rnp", client: "Richard N Philip", owner: "tash", platform: "Mailchimp", plan: [{ from: "2026-01", perMonth: 2 }], note: "A newsletter plus one other email" },
  {
    key: "lost-in-hound",
    client: "Lost In Hound",
    owner: "tash",
    platform: "Shopify",
    plan: [{ from: "2026-01", perMonth: 2 }],
    covered: [{ month: "2026-12", note: "One going out every day, 1–31 December. All sorted." }],
  },
  { key: "oriels", client: "Oriels", owner: "mariette", platform: "Mailchimp", plan: [{ from: "2026-01", perMonth: 2 }] },
  { key: "captrad", client: "Captrad", owner: "natasha", plan: [{ from: "2026-01", perMonth: 2 }] },
  {
    key: "tors",
    client: "Tors",
    owner: "tash",
    plan: [
      { from: "2026-12", perMonth: 1 },
      { from: "2027-01", perMonth: 2 },
    ],
    note: "Goes up to 2 a month in January",
  },
  // Starting in January, details to be confirmed.
  { key: "waldrons", client: "Waldron’s", owner: "mariette", plan: [{ from: "2027-01", perMonth: null }] },
  { key: "vaala", client: "Vaala", owner: "mariette", plan: [{ from: "2027-01", perMonth: null }] },
  { key: "bastion", client: "Bastion", owner: "natasha", plan: [{ from: "2027-01", perMonth: null }] },
  { key: "my-private-gp", client: "My Private GP", owner: "natasha", plan: [{ from: "2027-01", perMonth: null }] },
  { key: "mm-digi", client: "MM Digi", owner: "tash", platform: "Mailchimp", plan: [{ from: "2027-01", perMonth: 1 }], note: "Monthly marketing newsletter" },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const monthOf = (date: string) => date.slice(0, 7);
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1] ?? month;

/** The time in London now, "HH:MM". */
export const londonTime = (now = new Date()) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);

/** Booked in to go out later, rather than already out. */
export const isScheduled = (send: { date: string; time?: string }, today: string, time: string) =>
  send.date > today || (send.date === today && !!send.time && send.time > time);

/** The plan for a month, or null if this newsletter hasn't started by then. */
export function planFor(n: Newsletter, month: string) {
  return [...n.plan].reverse().find((p) => p.from <= month) ?? null;
}

/** Days in the month of `today` and how far through it we are. */
export function monthProgress(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { day: d, days, left: days - d };
}

/** How many should be out by today if they're spread across the month. */
export function expectedBy(perMonth: number, today: string) {
  const { day, days } = monthProgress(today);
  return Math.floor((perMonth * day) / days);
}
