"use client";

// The Team HQ cat. Every so often he trots in from the right, stops, strikes
// the pose that fits, says one line about what's going on, then trots off.
// Click him to send him away early.

import { useCallback, useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";

export type CatPose = "hearts" | "party" | "stars" | "clipboard";
export type CatLine = { pose: CatPose; text: string; href?: string; knock?: boolean };

// Things he's allowed to bat off the page: small, visible, and nothing he'd be standing on.
const KNOCKABLE = ".ax-stat, .ax-btn-sm, .ax-pill, .ax-ghost-rank, .ax-face-sm, .ax-dot";
const KNOCK_LINES = [
  "Oops. That was there when I got here.",
  "I didn’t do that. The ghost from the Hall of Silence did.",
  "It was looking at me funny.",
  "Gravity check: still working. You’re welcome.",
  "I’ve improved your layout. No need to thank me.",
  "That’s what you get for snoozing a chase.",
];
const REVENGE_LINES = ["You shooed me. I remember.", "This is for the shooing.", "Shoo me three times, shame on you."];
const KNOCK_CHANCE = 0.25;

/**
 * Tip over one thing that's on screen. A copy tumbles to the bottom of the
 * screen and lands upside down; the real one waits invisibly in its place
 * until someone clicks the fallen copy to stand it back up.
 */
function knockSomethingOver() {
  const root = document.querySelector<HTMLElement>(".ax");
  if (!root || root.querySelectorAll(".ax-fallen").length >= 3) return false;
  const onScreen = [...root.querySelectorAll<HTMLElement>(KNOCKABLE)].filter((el) => {
    if (el.closest(".ax-cat, .ax-fallen") || el.classList.contains("ax-knocked")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.top > 60 && r.bottom < innerHeight - 80 && r.left > 0 && r.right < innerWidth;
  });
  const target = onScreen[Math.floor(Math.random() * onScreen.length)];
  if (!target) return false;

  const r = target.getBoundingClientRect();
  const fallen = target.cloneNode(true) as HTMLElement;
  fallen.removeAttribute("id");
  fallen.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  const wrap = document.createElement("button");
  wrap.type = "button";
  wrap.className = "ax-fallen";
  wrap.title = "Pick it back up";
  wrap.setAttribute("aria-label", "The cat knocked this over. Pick it back up");
  wrap.style.left = `${r.left}px`;
  wrap.style.top = `${r.top}px`;
  wrap.style.width = `${r.width}px`;
  wrap.style.height = `${r.height}px`;
  wrap.appendChild(fallen);
  root.appendChild(wrap);
  target.classList.add("ax-knocked");

  // Land somewhere along the bottom, not hidden under the cat on the right.
  const landX = Math.min(innerWidth * 0.55, Math.max(72, r.left + (Math.random() - 0.5) * 300));
  const dx = landX - r.left;
  const dy = innerHeight - r.height - 14 - r.top;
  const fall = wrap.animate(
    [
      { transform: "none" },
      { transform: "rotate(-14deg)", offset: 0.15 },
      { transform: "translateY(-10px) rotate(12deg)", offset: 0.3 },
      { transform: `translate(${dx}px, ${dy}px) rotate(190deg)`, offset: 0.85 },
      { transform: `translate(${dx}px, ${dy - 8}px) rotate(176deg)`, offset: 0.93 },
      { transform: `translate(${dx}px, ${dy}px) rotate(180deg)` },
    ],
    { duration: 1300, easing: "cubic-bezier(0.45, 0, 0.8, 0.6)", fill: "forwards" },
  );

  wrap.addEventListener(
    "click",
    () => {
      fall.cancel();
      wrap.remove();
      target.classList.remove("ax-knocked");
      target.classList.add("ax-put-back");
      window.setTimeout(() => target.classList.remove("ax-put-back"), 600);
    },
    { once: true },
  );
  return true;
}

type Stage = "away" | "in" | "talk" | "out";

const FIRST_VISIT_MS = 6_000;
const BETWEEN_MS = [90_000, 160_000];
const TROT_MS = 2_600;
const TALK_MS = 9_000;

const file = (pose: CatPose | "walk") => `/team-hq/cat/${pose}.json`;

async function loadLottie() {
  const mod = await import("lottie-web/build/player/lottie_light");
  return mod.default;
}

/** A shuffled queue, so he doesn't say the same thing twice in a row. Always uses the latest lines. */
function useQueue(lines: CatLine[]) {
  const latest = useRef(lines);
  const queue = useRef<CatLine[]>([]);
  useEffect(() => {
    latest.current = lines;
    queue.current = [];
  }, [lines]);
  return useCallback(() => {
    if (!queue.current.length) queue.current = [...latest.current].sort(() => Math.random() - 0.5);
    return queue.current.shift() ?? latest.current[0];
  }, []);
}

export function TeamCat({ lines }: { lines: CatLine[] }) {
  const [stage, setStage] = useState<Stage>("away");
  const [line, setLine] = useState<CatLine | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationItem | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const shooed = useRef(0);
  const visited = useRef(false);
  const next = useQueue(lines);

  const play = useCallback(async (name: CatPose | "walk") => {
    if (!box.current) return;
    const lottie = await loadLottie();
    anim.current?.destroy();
    anim.current = lottie.loadAnimation({ container: box.current, renderer: "svg", loop: true, autoplay: true, path: file(name) });
  }, []);

  const schedule = useCallback((ms: number) => {
    window.clearTimeout(timer.current);
    const visit = () => {
      // Wait for the tab to be looked at before visiting.
      if (document.hidden) {
        timer.current = window.setTimeout(visit, 10_000);
        return;
      }
      const revenge = shooed.current >= 3;
      // Add ?cat=knock to the address to watch him do it on his first visit.
      const showMe = !visited.current && new URLSearchParams(location.search).get("cat") === "knock";
      visited.current = true;
      if (revenge || showMe || Math.random() < KNOCK_CHANCE) {
        if (revenge) shooed.current = 0;
        const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];
        setLine({ pose: "hearts", text: revenge ? pick(REVENGE_LINES) : pick(KNOCK_LINES), knock: true });
      } else setLine(next());
      setStage("in");
    };
    timer.current = window.setTimeout(visit, ms);
  }, [next]);

  const leave = useCallback(() => {
    setStage((s) => (s === "in" || s === "talk" ? "out" : s));
  }, []);

  const hasLines = lines.length > 0;
  useEffect(() => {
    if (hasLines) schedule(FIRST_VISIT_MS);
  }, [hasLines, schedule]);

  useEffect(() => {
    if (stage === "in") {
      play("walk");
      timer.current = window.setTimeout(() => {
        // He arrives, then does the deed. Nothing on screen to knock (or motion
        // turned down)? Then he just says something useful instead.
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (line?.knock && (calm || !knockSomethingOver())) setLine(next());
        setStage("talk");
      }, TROT_MS);
    } else if (stage === "talk" && line) {
      play(line.pose);
      timer.current = window.setTimeout(() => setStage("out"), TALK_MS);
    } else if (stage === "out") {
      play("walk");
      timer.current = window.setTimeout(() => {
        anim.current?.destroy();
        anim.current = null;
        setStage("away");
      }, TROT_MS);
    } else if (stage === "away" && line) {
      // Shooed cats stay away a bit longer each time.
      const [lo, hi] = BETWEEN_MS;
      schedule((lo + Math.random() * (hi - lo)) * (1 + shooed.current));
    }
    return () => window.clearTimeout(timer.current);
  }, [stage, line, play, schedule, next]);

  useEffect(() => () => anim.current?.destroy(), []);

  if (!lines.length) return null;

  return (
    <div className={`ax-cat is-${stage}`} aria-live="polite">
      {stage === "talk" && line && (
        <p className="ax-cat-bubble">
          {line.href ? <a href={line.href}>{line.text}</a> : line.text}
        </p>
      )}
      <button
        type="button"
        className="ax-cat-body"
        aria-label="Shoo the cat"
        title="Shoo"
        onClick={() => {
          shooed.current += 1;
          leave();
        }}
        tabIndex={stage === "away" ? -1 : 0}
      >
        <div ref={box} className="ax-cat-anim" />
      </button>
    </div>
  );
}
