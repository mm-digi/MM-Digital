import type { StaffSlug } from "@/lib/admin/staff";

/** Meetings that happen every week. weekday: 0 Sunday … 6 Saturday. */
export type Standing = {
  key: string;
  weekday: number;
  time: string;
  end: string;
  title: string;
  /** Who it's with, as shown on the dashboard. */
  with: string;
  /** Team HQ client names it belongs to, for their client pages. */
  clients: string[];
  faces: StaffSlug[];
  where?: string;
};

const EVERYONE: StaffSlug[] = ["max", "tash", "mariette", "natasha"];

export const STANDING: Standing[] = [
  { key: "team-weekly", weekday: 1, time: "09:00", end: "", title: "Weekly team meeting", with: "", clients: [], faces: EVERYONE },
  { key: "padel-weekly", weekday: 3, time: "09:30", end: "10:00", title: "Weekly catch-up", with: "Evolution Padel", clients: ["Evolution Padel"], faces: ["max"] },
  { key: "bastion-weekly", weekday: 3, time: "10:00", end: "10:30", title: "Weekly catch-up", with: "Bastion", clients: ["Bastion"], faces: ["max"] },
  { key: "oriels-weekly", weekday: 3, time: "12:00", end: "12:30", title: "Weekly catch-up", with: "Oriels", clients: ["Oriels Exeter"], faces: EVERYONE },
  {
    key: "nick-louise-weekly",
    weekday: 2,
    time: "16:00",
    end: "17:00",
    title: "Joint weekly with Nick & Louise",
    with: "Lost In Hound, My Prop Pilot & Forth",
    clients: ["Lost In Hound", "My Prop Pilot", "Forth"],
    faces: ["max", "tash"],
  },
  { key: "rnp-weekly", weekday: 2, time: "17:00", end: "17:30", title: "Weekly catch-up", with: "Richard N Philip", clients: ["Richard N Philip"], faces: ["max"] },
  { key: "auric-weekly", weekday: 5, time: "12:00", end: "12:30", title: "Weekly catch-up", with: "Auric Performance", clients: ["Auric Performance"], faces: ["max"] },
];

/** Days the whole team is off. Standing meetings don't happen on these (from and to included). */
export const TIME_OFF = [{ from: "2026-12-21", to: "2027-01-03", label: "Christmas break" }];

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function offOn(date: string) {
  return TIME_OFF.find((off) => date >= off.from && date <= off.to) ?? null;
}

/** The next break that's on now or starts within `days` days. */
export function breakSoon(today: string, days = 14) {
  const horizon = new Date(Date.parse(`${today}T12:00:00Z`) + days * 86400_000).toISOString().slice(0, 10);
  return TIME_OFF.find((off) => off.to >= today && off.from <= horizon) ?? null;
}

/**
 * A change to a weekly meeting made on the dashboard. key is either the meeting
 * ("oriels-weekly", every week from now) or one week of it ("oriels-weekly-2026-12-16").
 * Only the fields set replace the usual ones.
 */
export type MeetingChange = {
  key: string;
  /** Every-week changes start from this date. */
  from?: string;
  faces?: string[];
  /** People who aren't on the team, e.g. "Josh from Oriels". */
  guests?: string;
  time?: string;
  end?: string;
  where?: string;
  note?: string;
  by: string;
  at: string;
};

export type StandingMeet = {
  key: string;
  date: string;
  time: string;
  end: string;
  title: string;
  with: string;
  faces: string[];
  /** Staff coming who don't usually. */
  extra: string[];
  guests: string;
  where: string;
  notes: string;
  /** The week's own change, if it has one. */
  changed: MeetingChange | null;
  /** The every-week change, if there is one. */
  series: MeetingChange | null;
  standing: Standing;
};

const nameOf = (f: string) => f[0].toUpperCase() + f.slice(1);

/** The next `count` real (not on a break) dates of each standing meeting, from today, with any changes made on the dashboard. */
export function standingMeetings(today: string, count = 2, only?: (m: Standing) => boolean, changes: MeetingChange[] = []): StandingMeet[] {
  const start = new Date(`${today}T12:00:00Z`);
  const changeOf = new Map(changes.map((c) => [c.key, c]));
  return STANDING.filter((m) => !only || only(m)).flatMap((m) => {
    const series = changeOf.get(m.key) ?? null;
    const first = start.getTime() + ((m.weekday - start.getUTCDay() + 7) % 7) * 86400_000;
    const out: StandingMeet[] = [];
    for (let i = 0; out.length < count && i < count + 8; i += 1) {
      const date = new Date(first + i * 7 * 86400_000).toISOString().slice(0, 10);
      if (offOn(date)) continue;
      // The usual meeting, then the every-week change (from its start date), then this week's own change.
      const usual = series && (!series.from || date >= series.from) ? series : null;
      const week = changeOf.get(`${m.key}-${date}`) ?? null;
      const pick = <K extends "faces" | "guests" | "time" | "end" | "where" | "note">(k: K) => week?.[k] ?? usual?.[k];
      const normal = {
        time: usual?.time ?? m.time,
        end: usual?.end ?? m.end,
        faces: usual?.faces ?? m.faces,
      };
      const faces = pick("faces") ?? m.faces;
      const span = normal.end ? `${normal.time}–${normal.end}` : `at ${normal.time}`;
      const who = normal.faces.length === 4 ? "all four of us" : normal.faces.map(nameOf).join(" & ");
      const note = pick("note");
      out.push({
        key: `${m.key}-${date}`,
        date,
        time: pick("time") ?? m.time,
        end: pick("end") ?? m.end,
        title: m.title,
        with: m.with,
        faces,
        extra: faces.filter((f) => !normal.faces.includes(f)),
        guests: pick("guests") ?? "",
        // Every meeting is on Teams unless one says otherwise.
        where: pick("where") ?? m.where ?? "Teams",
        notes: [`🔁 Every ${DAYS[m.weekday]} ${span}, ${who}`, week ? "✏️ Changed this week" : "", note ?? ""].filter(Boolean).join(" · "),
        changed: week,
        series: usual,
        standing: m,
      });
    }
    return out;
  });
}

/** The next standing meeting for a Team HQ client that hasn't been cancelled, if it has one. */
export function nextStandingFor(clientName: string, today: string, cancelled: Set<string> = new Set(), changes: MeetingChange[] = []) {
  const squash = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    standingMeetings(today, 4, (m) => m.clients.some((c) => squash(c) === squash(clientName)), changes)
      .filter((m) => !cancelled.has(m.key))
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0] ?? null
  );
}
