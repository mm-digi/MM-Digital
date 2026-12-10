"use client";

// "Exercise break from your chair?": plays a random Worklet chair exercise, with
// Bea or Ollie doing it. The videos are Worklet's own renders, shrunk to 360px
// (public/team-access/worklet). The chosen character is remembered per browser.

import { useEffect, useRef, useState } from "react";

type Move = { id: string; name: string; seconds: number; cue: string; oneSided?: boolean };

// From Worklet's app/src/data.ts (the eye breaks have no video, so they're left out).
const MOVES: Move[] = [
  { id: "chin-tucks", name: "Chin Tucks", seconds: 60, cue: "Draw your chin straight back, hold, then relax." },
  { id: "neck-release", name: "Neck Release", seconds: 60, cue: "Tilt one ear towards your shoulder, then switch sides. Hold each side as long as feels comfortable." },
  { id: "gentle-neck-rotations", name: "Gentle Neck Rotations", seconds: 60, cue: "Turn your head slowly to look over each shoulder." },
  { id: "shoulder-rolls", name: "Shoulder Rolls", seconds: 90, cue: "Lift your shoulders up, back and down in slow circles." },
  { id: "shoulder-shrugs", name: "Shoulder Shrugs", seconds: 60, cue: "Raise your shoulders to your ears, hold, and let go." },
  { id: "cross-body-stretch", name: "Cross-Body Stretch", seconds: 60, cue: "Hug one arm across your chest, then switch. Hold each side as long as feels comfortable." },
  { id: "shoulder-blade-squeeze", name: "Shoulder Blade Squeeze", seconds: 60, cue: "Squeeze your shoulder blades together and hold." },
  { id: "overhead-reach", name: "Overhead Reach", seconds: 60, cue: "Reach both arms up in a wide V and breathe." },
  { id: "tricep-press", name: "Tricep Press", seconds: 60, cue: "Press both arms straight back past your hips and squeeze." },
  { id: "arm-circles", name: "Arm Circles", seconds: 60, cue: "Small circles forwards, then backwards." },
  { id: "bicep-contractions", name: "Bicep Contractions", seconds: 60, cue: "Bend your elbows and squeeze, then lower slowly." },
  { id: "elbow-flexion", name: "Elbow Flexion", seconds: 60, cue: "Bend and straighten your elbows at a steady pace." },
  { id: "wrist-circles", name: "Wrist Circles", seconds: 60, cue: "Circle your wrists slowly in both directions." },
  { id: "wrist-stretch", name: "Wrist Stretch", seconds: 60, cue: "Gently press your fingers back, then down. Hold each stretch as long as feels comfortable." },
  { id: "wrist-extension-stretch", name: "Wrist Extension Stretch", seconds: 60, cue: "Arm out, palm down, ease your hand towards you. Hold as long as feels comfortable." },
  { id: "finger-stretches", name: "Finger Stretches", seconds: 60, cue: "Spread your fingers wide, then make a soft fist." },
  { id: "seated-twist", name: "Seated Twist", seconds: 90, cue: "Sit tall and turn your chest to each side." },
  { id: "side-bends", name: "Side Bends", seconds: 60, cue: "Lean gently to one side, letting that hand slide down, then the other." },
  { id: "seated-cat-cow", name: "Seated Cat-Cow", seconds: 60, cue: "Round your back, then lift your chest." },
  { id: "chest-opener", name: "Chest Opener", seconds: 60, cue: "Open your arms wide and low, palms forward, and lift your chest." },
  { id: "abdominal-contractions", name: "Abdominal Contractions", seconds: 60, cue: "Draw your belly in, hold, and release." },
  { id: "seated-marching", name: "Seated Marching", seconds: 60, cue: "Lift one knee at a time at a steady march." },
  { id: "pelvic-tilts", name: "Pelvic Tilts", seconds: 60, cue: "Tilt your hips forwards and back in the seat." },
  { id: "knee-extensions", name: "Knee Extensions", seconds: 60, cue: "Straighten one leg without locking the knee, then lower. Switch legs halfway.", oneSided: true },
  { id: "leg-raises", name: "Leg Raises", seconds: 60, cue: "Lift a straight leg a little off the floor and hold." },
  { id: "heel-slides", name: "Heel Slides", seconds: 60, cue: "Slide one heel forwards and back along the floor." },
  { id: "hip-abduction", name: "Hip Abduction", seconds: 60, cue: "Move your knees apart and back together." },
  { id: "ankle-circles", name: "Ankle Circles", seconds: 60, cue: "Lift one foot and circle the ankle both ways. Switch feet halfway.", oneSided: true },
  { id: "calf-raises", name: "Calf Raises", seconds: 60, cue: "Lift your heels, keeping your toes down." },
  { id: "toe-raises", name: "Toe Raises", seconds: 60, cue: "Lift your toes, keeping your heels down." },
  { id: "ankle-flex-and-point", name: "Ankle Flex and Point", seconds: 60, cue: "Point your toes away, then pull them back. Switch feet halfway.", oneSided: true },
  { id: "deep-breathing", name: "Deep Breathing", seconds: 60, cue: "Sit tall and breathe in through your nose, then slowly out. Let your shoulders drop." },
  { id: "box-breathing", name: "Box Breathing", seconds: 64, cue: "Breathe in for 4, hold for 4, breathe out for 4, hold for 4." },
];

const LOOKS = [
  { id: "high_bun", name: "Bea", pic: "/team-access/worklet/bea.webp" },
  { id: "swept", name: "Ollie", pic: "/team-access/worklet/ollie.webp" },
] as const;
type Look = (typeof LOOKS)[number]["id"];
const LOOK_KEY = "team-hq-worklet-look";

const DONE_LINES = [
  "Done. Your spine sends its regards.",
  "Lovely. Back to the emails, you athlete.",
  "That counts as cardio. We checked.",
  "Your chair is proud of you.",
  "Posture: briefly excellent.",
];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function ExerciseBreak() {
  const [look, setLook] = useState<Look>("high_bun");
  const [move, setMove] = useState<Move | null>(null);
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const loaded = useRef(false);

  // Remember Bea or Ollie for next time.
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const saved = localStorage.getItem(LOOK_KEY);
    if (saved === "swept" || saved === "high_bun") queueMicrotask(() => setLook(saved));
  }, []);

  const pickLook = (next: Look) => {
    setLook(next);
    localStorage.setItem(LOOK_KEY, next);
  };

  // Count down; at zero, say well done.
  useEffect(() => {
    if (!move) return;
    const timer = setInterval(() => {
      setLeft((s) => {
        if (s > 1) return s - 1;
        clearInterval(timer);
        setMove(null);
        setDone(DONE_LINES[Math.floor(Math.random() * DONE_LINES.length)]);
        return 0;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [move]);

  const start = () => {
    const options = MOVES.filter((m) => m.id !== move?.id);
    const next = options[Math.floor(Math.random() * options.length)];
    setDone(null);
    setMove(next);
    setLeft(next.seconds);
  };

  // One-sided videos show the left side: flip them for the second half.
  const mirrored = !!move?.oneSided && left <= move.seconds / 2;

  return (
    <section id="exercise" className="ax-card ax-section ax-exercise">
      <div className="ax-head">
        <h2>🪑 Exercise break?</h2>
        <div className="ax-looks" role="group" aria-label="Pick your character">
          {LOOKS.map((l) => (
            <button key={l.id} type="button" aria-pressed={look === l.id} onClick={() => pickLook(l.id)} title={`Exercise with ${l.name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.pic} alt="" width={28} height={28} />
              {l.name}
            </button>
          ))}
        </div>
      </div>

      {move ? (
        <div className="ax-exercise-play">
          <video
            key={`${move.id}-${look}`}
            src={`/team-access/worklet/${move.id}_${look}.mp4`}
            autoPlay
            loop
            muted
            playsInline
            className={mirrored ? "is-mirrored" : undefined}
          />
          <div className="ax-exercise-info">
            <b>{move.name}</b>
            <span className="ax-exercise-clock">{clock(left)}</span>
          </div>
          <p className="ax-why">{move.cue}</p>
          <div className="ax-row">
            <button type="button" className="ax-btn ax-btn-sm" onClick={start}>🔀 Different one</button>
            <button type="button" className="ax-btn ax-btn-sm" onClick={() => setMove(null)}>Stop</button>
          </div>
        </div>
      ) : (
        <div className="ax-exercise-start">
          {done && <p className="ax-exercise-done">🎉 {done}</p>}
          <p className="ax-why">A minute from your chair, with {LOOKS.find((l) => l.id === look)?.name} from Worklet.</p>
          <button type="button" className="ax-btn ax-btn-pink" onClick={start}>
            {done ? "Another one" : "Give me an exercise"}
          </button>
        </div>
      )}
    </section>
  );
}
