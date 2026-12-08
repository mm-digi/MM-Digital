import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";

// The website hero's starry background: white dots drifting slowly, joined by
// faint lines when they pass close to each other. Holds still when the phone
// is set to reduce motion.

type Star = { x: number; y: number; vx: number; vy: number; r: number };

const COUNT = 40;
const LINK_DISTANCE = 110;
const SPEED = 0.25;

function makeStars(width: number, height: number): Star[] {
  return Array.from({ length: COUNT }, () => {
    const angle = Math.random() * Math.PI * 2;
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: Math.cos(angle) * SPEED * (0.4 + Math.random()),
      vy: Math.sin(angle) * SPEED * (0.4 + Math.random()),
      r: 0.8 + Math.random() * 1.4,
    };
  });
}

export default function StarField() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [, setTick] = useState(0);
  const stars = useRef<Star[]>([]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width === size.width && height === size.height) return;
    stars.current = makeStars(width, height);
    setSize({ width, height });
  };

  useEffect(() => {
    if (!size.width) return;
    let frame = 0;
    let running = true;
    const step = () => {
      for (const s of stars.current) {
        s.x += s.vx;
        s.y += s.vy;
        // Wrap round the edges, like the website's "out" mode.
        if (s.x < -10) s.x = size.width + 10;
        if (s.x > size.width + 10) s.x = -10;
        if (s.y < -10) s.y = size.height + 10;
        if (s.y > size.height + 10) s.y = -10;
      }
      setTick((t) => t + 1);
      if (running) frame = requestAnimationFrame(step);
    };
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!reduce && running) frame = requestAnimationFrame(step);
    });
    return () => {
      running = false;
      cancelAnimationFrame(frame);
    };
  }, [size.width, size.height]);

  const list = stars.current;
  const links: { a: Star; b: Star; opacity: number }[] = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const dx = list[i].x - list[j].x;
      const dy = list[i].y - list[j].y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < LINK_DISTANCE) links.push({ a: list[i], b: list[j], opacity: 0.18 * (1 - distance / LINK_DISTANCE) });
    }
  }

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none" accessible={false}>
      {size.width ? (
        <Svg width={size.width} height={size.height}>
          {links.map(({ a, b, opacity }, index) => (
            <Line key={`l${index}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeOpacity={opacity} strokeWidth={1} />
          ))}
          {list.map((s, index) => (
            <Circle key={`s${index}`} cx={s.x} cy={s.y} r={s.r} fill="#fff" fillOpacity={0.7} />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
