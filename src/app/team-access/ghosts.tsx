"use client";

// The Hall of Silence: clients who've gone longest without replying.
// When someone who was on the board finally replies, confetti.

import { useEffect, useRef, useState } from "react";

export type Ghost = { id: string; name: string; who: string; days: number; subject: string; title: string };
export type Returned = { id: string; name: string; who: string };

const SEEN_KEY = "team-hq-ghosts";
const MEDALS = ["🥇", "🥈", "🥉"];

function confetti(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const dpr = window.devicePixelRatio || 1;
  const size = () => {
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
  };
  size();
  const colours = ["#ff808b", "#f6c35b", "#6fd6a2", "#84a9ff", "#ffffff", "#ffb3ba"];
  const bits = Array.from({ length: 160 }, () => ({
    x: innerWidth * (0.2 + Math.random() * 0.6),
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -6 - Math.random() * 12,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.4,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 10,
    c: colours[Math.floor(Math.random() * colours.length)],
  }));
  let frame = 0;
  let raf = 0;
  const tick = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += 0.32;
      b.vx *= 0.99;
      b.x += b.vx;
      b.y += b.vy;
      b.r += b.vr;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.r);
      ctx.fillStyle = b.c;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    frame += 1;
    if (frame < 260) raf = requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  raf = requestAnimationFrame(tick);
  addEventListener("resize", size);
  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", size);
  };
}

function row(g: Ghost, i: number) {
  return (
    <li key={g.id} className={i === 0 ? "is-champ" : ""}>
      <span className="ax-ghost-rank" aria-label={`Number ${i + 1}`}>{MEDALS[i] ?? "👻"}</span>
      <a href={`/team-access/clients/${g.id}/`} className="ax-ghost-body">
        <b>{g.name}</b>
        <span className="ax-ghost-title">{g.title}</span>
        <span className="ax-why" title={g.subject}>
          {g.days} days since “{g.subject.length > 34 ? `${g.subject.slice(0, 32)}…` : g.subject || "an email"}”
        </span>
      </a>
      <span className="ax-ghost-days">
        {g.days}
        <small>days</small>
      </span>
    </li>
  );
}

export function GhostBoard({ ghosts, returned }: { ghosts: Ghost[]; returned: Returned[] }) {
  const [back, setBack] = useState<Returned[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);

  // Who was on the board last visit, read once (effects can run twice).
  const lastBoard = useRef<string[] | null>(null);

  useEffect(() => {
    if (lastBoard.current === null) {
      try {
        lastBoard.current = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
      } catch {
        lastBoard.current = [];
      }
    }
    const seen = lastBoard.current ?? [];
    const risen = returned.filter((r) => seen.includes(r.id));
    // Remember who's on the board now, for next time.
    localStorage.setItem(SEEN_KEY, JSON.stringify(ghosts.map((g) => g.id)));
    if (!risen.length) return;
    const show = window.setTimeout(() => setBack(risen), 0);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stop = !calm && canvas.current ? confetti(canvas.current) : () => {};
    return () => {
      window.clearTimeout(show);
      stop();
    };
  }, [ghosts, returned]);

  return (
    <section id="ghosts" className="ax-card ax-section">
      <canvas ref={canvas} className="ax-confetti" aria-hidden />
      <div className="ax-head">
        <h2>👻 Hall of Silence</h2>
        <p>Longest without a reply</p>
      </div>
      {back.map((r) => (
        <p key={r.id} className="ax-ghost-back">
          🎉 <b>{r.who}</b> at {r.name} replied! Back from the dead. Somebody check they’re OK.
        </p>
      ))}
      {ghosts.length === 0 ? (
        <div className="ax-empty">
          <span>🕊️</span>Nobody’s ghosting us. Everyone replies. It’s honestly a bit eerie.
        </div>
      ) : (
        <>
          <ol className="ax-ghosts">{ghosts.slice(0, 3).map((g, i) => row(g, i))}</ol>
          {ghosts.length > 3 && (
            <details className="ax-ghosts-more">
              <summary>Show {ghosts.length - 3} more ghosts ▾</summary>
              <ol className="ax-ghosts" start={4}>{ghosts.slice(3).map((g, i) => row(g, i + 3))}</ol>
            </details>
          )}
        </>
      )}
    </section>
  );
}
