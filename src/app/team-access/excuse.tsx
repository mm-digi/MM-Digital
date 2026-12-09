"use client";

// 🎲 A silly opening line for a chase-up email. For a laugh first; copy it if you dare.

import { useState } from "react";

const LINES = [
  "Hi {n}, just floating this back to the top like a rubber duck in the bath 🦆",
  "Hi {n}, my inbox has been staring at me, waiting for you. It's getting awkward.",
  "Hi {n}, just checking this didn't get eaten by your spam folder, a dog, or a very hungry calendar.",
  "Hi {n}, I've sent search parties. They found a biscuit but not your reply.",
  "Hi {n}, bumping this up so gently you'll barely feel it.",
  "Hi {n}, as per my last email (said with love, not passive aggression. Mostly love.)",
  "Hi {n}, our office cat has asked me to follow up. He's very invested.",
  "Hi {n}, no pressure, but the whole team is refreshing their inboxes like it's a ticket sale.",
  "Hi {n}, just resurfacing this before it qualifies as a historical artefact.",
  "Hi {n}, I know you're busy, so I've reduced this email to one question: still alive?",
  "Hi {n}, popping back in like a sitcom neighbour. Any thoughts on the below?",
  "Hi {n}, this is your friendly reminder, wearing a nice jumper and holding a cup of tea.",
  "Hi {n}, I've checked the stars, my horoscope and my inbox. Only one is empty.",
  "Hi {n}, my carrier pigeon came back alone. Thought I'd try email again.",
];

export function ExcuseGenerator({ name, seed }: { name: string; seed: number }) {
  const [i, setI] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const line = i === null ? null : LINES[i].replace("{n}", name);

  const roll = () => {
    setCopied(false);
    setI((prev) => {
      let next = (seed + Math.floor(Math.random() * LINES.length)) % LINES.length;
      if (next === prev) next = (next + 1) % LINES.length;
      return next;
    });
  };

  const copy = async () => {
    if (!line) return;
    try {
      await navigator.clipboard.writeText(line);
      setCopied(true);
    } catch {}
  };

  return (
    <>
      <button type="button" className="ax-btn ax-btn-sm" onClick={roll} title="A silly opening line for your chase-up">
        🎲 {line ? "Try another line" : "Write a funny chase-up"}
      </button>
      {line && (
        <p className="ax-excuse" aria-live="polite">
          <span>
            <small className="ax-excuse-label">A silly opener for your chase-up email:</small>
            “{line}”
          </span>
          <button type="button" className="ax-excuse-copy" onClick={copy}>
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </p>
      )}
    </>
  );
}
