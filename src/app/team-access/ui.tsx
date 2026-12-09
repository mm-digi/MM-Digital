"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";

export function Submit({ children, busy, className = "ax-btn" }: { children: React.ReactNode; busy?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending}>
      {pending ? busy || "One sec…" : children}
    </button>
  );
}

export type ClientCard = {
  id: string;
  name: string;
  light: "green" | "amber" | "red" | null;
  /** Why the Pixel light is that colour, if someone said. */
  lightNote: string;
  owner: string | null;
  ownerName: string;
  mine: boolean;
  pill: { kind: "ok" | "wait" | "late" | "quiet" | "none" | "mute"; text: string };
  sent: string;
  reply: string;
  extras: string[];
  status: string;
};

const FILTERS = [
  { id: "all", label: "Everyone" },
  { id: "nudge", label: "Needs a nudge" },
  { id: "lights", label: "🟠 Amber & red" },
  { id: "untracked", label: "No email set up" },
  { id: "paused", label: "Paused & former" },
] as const;

const CLIENTS_SHOWN = 12;
const RANK = { red: 0, amber: 1, green: 2 } as const;
const LIGHT_LABEL = { green: "Good", amber: "Needs work", red: "Thinking of leaving" } as const;

export function ClientGrid({ clients }: { clients: ClientCard[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [all, setAll] = useState(false);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients
      .filter((c) => {
      if (q && !c.name.toLowerCase().includes(q)) return false;
      const inactive = c.status === "paused" || c.status === "former";
      if (filter === "paused") return inactive;
      if (inactive && filter !== "all") return false;
      if (filter === "nudge") return c.pill.kind === "late" || c.pill.kind === "wait" || c.pill.kind === "quiet";
      if (filter === "lights") return c.light === "amber" || c.light === "red";
      if (filter === "untracked") return c.pill.kind === "none";
      return true;
      })
      .sort((a, b) => RANK[a.light ?? "green"] - RANK[b.light ?? "green"]);
  }, [clients, query, filter]);
  // A dozen at a time, unless someone is searching or filtering.
  // Red and amber clients come first, so they're never hidden behind "Show all".
  const browsing = !query.trim() && filter === "all" && !all;
  const visible = browsing ? shown.slice(0, CLIENTS_SHOWN) : shown;

  return (
    <>
      <div className="ax-tools">
        <input className="ax-search" placeholder="Find a client…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find a client" />
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className="ax-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {shown.length ? (
        <div className="ax-clients">
          {visible.map((c) => (
            <a key={c.id} href={`/team-access/clients/${c.id}/`} className="ax-client">
              <span className="ax-client-name">
                <span>{c.name}</span>
                {c.light && <span className={`ax-dot ${c.light}`} title={`Pixel light: ${LIGHT_LABEL[c.light]}`} />}
              </span>
              {c.light && c.light !== "green" && (
                <p className={`ax-client-light ${c.light}`}>
                  <b>{LIGHT_LABEL[c.light]}</b>
                  {c.lightNote ? `: ${c.lightNote}` : ""}
                </p>
              )}
              <span>
                <p>{c.sent}</p>
                {c.reply && <p>{c.reply}</p>}
              </span>
              {c.extras.length > 0 && <p>{c.extras.join(" · ")}</p>}
              <span className="ax-client-foot">
                <span className={`ax-pill ${c.pill.kind}`}>{c.pill.text}</span>
                {c.owner && (
                  <span className={`ax-face ax-face-sm ax-p-${c.owner}`} title={`Looked after by ${c.ownerName}`}>
                    {c.ownerName[0]}
                  </span>
                )}
              </span>
            </a>
          ))}
        </div>
      ) : clients.length === 0 ? (
        <div className="ax-empty">
          <span>🦄</span>No clients here yet. Add your first one and they’ll appear here.
        </div>
      ) : (
        <div className="ax-empty">
          <span>🔍</span>Nobody matches that. Either a typo or a brand-new client.
        </div>
      )}
      {visible.length < shown.length && (
        <div className="ax-show-all">
          <button type="button" className="ax-btn ax-btn-sm" onClick={() => setAll(true)}>
            Show all {shown.length} clients ▾
          </button>
        </div>
      )}
    </>
  );
}
