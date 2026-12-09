// Team HQ's silly-but-useful bits, kept in the Pixel office settings store
// so everyone sees the same thing: the disaster counter and the Wheel of
// Responsibility. Call these inside withPixel().

import { sqlOne, sqlRun } from "./db";

export type Disaster = { at: string; what: string; by: string };
export type DisasterLog = { last: Disaster | null; history: Disaster[]; recordDays: number };
export type Spin = { id: string; at: string; task: string; by: string; who: string };

const DAY_MS = 86_400_000;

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
  const streak = log.last ? Math.floor((now.getTime() - Date.parse(log.last.at)) / DAY_MS) : 0;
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
