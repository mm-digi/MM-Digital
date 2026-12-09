"use client";

// Two shared toys for the top of Team HQ: the disaster counter and the
// Wheel of Responsibility. Both are saved for everyone, not per browser.

import { useState, useTransition } from "react";
import type { DisasterLog, Spin } from "@/pixel/lib/team-fun";
import { resetDisasters, spinWheel } from "./actions";
import { Submit } from "./ui";

const PEOPLE = [
  { slug: "max", name: "Max", colour: "var(--ax-blue)" },
  { slug: "tash", name: "Tash", colour: "var(--ax-pink)" },
  { slug: "mariette", name: "Mariette", colour: "var(--ax-amber)" },
  { slug: "natasha", name: "Natasha", colour: "var(--ax-green)" },
];
const nameOf = (slug: string) => PEOPLE.find((p) => p.slug === slug)?.name ?? "Someone";

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" }).format(new Date(iso));

export function DisasterCounter({ log, days }: { log: DisasterLog; days: number | null }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="ax-card ax-disaster" aria-label="Days since our last disaster">
      <div className="ax-disaster-sign">
        <span className="ax-disaster-num">{days ?? "∞"}</span>
        <span className="ax-disaster-label">
          {days === 1 ? "day" : "days"} since our
          <br />
          last disaster
        </span>
      </div>
      <div className="ax-disaster-body">
        {log.last ? (
          <p className="ax-why">
            Last time: <b>{log.last.what}</b> <span className="ax-faint">({nameOf(log.last.by)}, {when(log.last.at)})</span>
          </p>
        ) : (
          <p className="ax-why">No disasters logged yet. Suspicious.</p>
        )}
        {log.recordDays > 0 && <p className="ax-joke">Record: {log.recordDays} days. Let’s beat it.</p>}
        {open ? (
          <form
            action={async (form) => {
              await resetDisasters(form);
              setOpen(false);
            }}
            className="ax-disaster-form"
          >
            <textarea
              className="ax-input"
              name="what"
              required
              minLength={3}
              maxLength={240}
              rows={2}
              autoFocus
              placeholder="What happened? (Compulsory. We need this for the memoirs.)"
            />
            <div className="ax-row">
              <Submit className="ax-btn ax-btn-sm ax-btn-pink" busy="Resetting…">💥 Reset to 0</Submit>
              <button type="button" className="ax-btn ax-btn-sm" onClick={() => setOpen(false)}>
                Phew, false alarm
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="ax-btn ax-btn-sm" onClick={() => setOpen(true)}>
            💥 We had a disaster
          </button>
        )}
      </div>
    </section>
  );
}

export function WheelOfResponsibility({ spins }: { spins: Spin[] }) {
  const [task, setTask] = useState("");
  const [turn, setTurn] = useState(0);
  const [result, setResult] = useState<Spin | null>(null);
  const [error, setError] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [, startTransition] = useTransition();

  const spin = () => {
    if (spinning) return;
    setError("");
    setResult(null);
    setSpinning(true);
    // Start turning straight away; land once the server has picked.
    setTurn((t) => t + 720);
    startTransition(async () => {
      const outcome = await spinWheel(task);
      if ("error" in outcome) {
        setError(outcome.error);
        setSpinning(false);
        return;
      }
      const index = PEOPLE.findIndex((p) => p.slug === outcome.who);
      // Segment i sits at i*90..i*90+90 degrees; bring its middle to the pointer at the top.
      const target = 360 - (index * 90 + 45);
      setTurn((t) => t - (t % 360) + 360 * 4 + target);
      window.setTimeout(() => {
        setResult(outcome);
        setSpinning(false);
        setTask("");
      }, 3600);
    });
  };

  return (
    <section className="ax-card ax-wheel-card" aria-label="Wheel of Responsibility">
      <div className="ax-wheel-wrap">
        <span className="ax-wheel-pointer" aria-hidden>▼</span>
        <div className="ax-wheel" style={{ transform: `rotate(${turn}deg)` }} aria-hidden>
          {PEOPLE.map((p, i) => (
            <span key={p.slug} className="ax-wheel-name" style={{ transform: `translate(-50%, -50%) rotate(${i * 90 + 45}deg) translateY(-44px) rotate(${-(i * 90 + 45)}deg)` }}>
              {p.name}
            </span>
          ))}
        </div>
      </div>
      <div className="ax-wheel-body">
        <h2>🎡 Wheel of Responsibility</h2>
        <p className="ax-why">Type the annoying task, spin once, and the wheel decides. No re-rolls.</p>
        <form
          className="ax-wheel-form"
          onSubmit={(e) => {
            e.preventDefault();
            spin();
          }}
        >
          <input
            className="ax-input ax-input-sm"
            value={task}
            onChange={(e) => setTask(e.target.value)}
            maxLength={140}
            required
            minLength={3}
            placeholder="e.g. Ring the printer people"
            disabled={spinning}
          />
          <button className="ax-btn ax-btn-sm ax-btn-pink" disabled={spinning || task.trim().length < 3}>
            {spinning ? "Spinning…" : "Spin"}
          </button>
        </form>
        {error && <p className="ax-why" style={{ color: "var(--ax-red)" }}>{error}</p>}
        {result && (
          <p className="ax-wheel-result" aria-live="polite">
            🎯 <b>{nameOf(result.who)}</b> is on “{result.task}”. The wheel has spoken.
          </p>
        )}
        {spins.length > 0 && (
          <ul className="ax-wheel-log">
            {spins.slice(0, 4).map((s) => (
              <li key={s.id}>
                <span className={`ax-face ax-face-sm ax-p-${s.who}`}>{nameOf(s.who)[0]}</span>
                <span>
                  <b>{nameOf(s.who)}</b>: {s.task}
                  <span className="ax-faint"> · spun by {nameOf(s.by)}, {when(s.at)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
