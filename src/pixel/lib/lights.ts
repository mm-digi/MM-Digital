import { isClientLight, type ClientLight } from "@/lib/client-health";
import { DASHBOARD_SLUGS } from "@/lib/clients";
import { sqlOne, sqlRun } from "@/pixel/lib/db";

export function savedClientLights(): Record<string, ClientLight> {
  const row = sqlOne<{ value: string }>("select value from settings where key = 'client_lights'");
  if (!row?.value) return {};
  try {
    const parsed = JSON.parse(row.value) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const saved: Record<string, ClientLight> = {};
    for (const [slug, light] of Object.entries(parsed)) {
      if (DASHBOARD_SLUGS.has(slug) && isClientLight(light)) saved[slug] = light;
    }
    return saved;
  } catch {
    return {};
  }
}

export function saveClientLight(slug: string, light: ClientLight) {
  const saved = savedClientLights();
  saved[slug] = light;
  sqlRun(
    "insert into settings (key, value) values ('client_lights', ?) on conflict(key) do update set value = excluded.value",
    JSON.stringify(saved),
  );
}
/** Why a client's light is the colour it is: one short line per client, set in Team HQ. */
export function savedLightNotes(): Record<string, string> {
  const row = sqlOne<{ value: string }>("select value from settings where key = 'client_light_notes'");
  if (!row?.value) return {};
  try {
    const parsed = JSON.parse(row.value) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const notes: Record<string, string> = {};
    for (const [slug, note] of Object.entries(parsed)) {
      if (DASHBOARD_SLUGS.has(slug) && typeof note === "string" && note.trim()) notes[slug] = note.trim().slice(0, 200);
    }
    return notes;
  } catch {
    return {};
  }
}

export function saveLightNote(slug: string, note: string) {
  const notes = savedLightNotes();
  if (note.trim()) notes[slug] = note.trim().slice(0, 200);
  else delete notes[slug];
  sqlRun(
    "insert into settings (key, value) values ('client_light_notes', ?) on conflict(key) do update set value = excluded.value",
    JSON.stringify(notes),
  );
}
