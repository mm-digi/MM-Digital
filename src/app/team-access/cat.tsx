"use client";

// The Team HQ cat. Every so often he trots in from the right, stops, strikes
// the pose that fits, says one line about what's going on, then trots off.
// Click him to send him away early.

import { useCallback, useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";

export type CatPose = "hearts" | "party" | "stars" | "clipboard";
export type CatLine = { pose: CatPose; text: string; href?: string };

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
      setLine(next());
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
      timer.current = window.setTimeout(() => setStage("talk"), TROT_MS);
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
  }, [stage, line, play, schedule]);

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
