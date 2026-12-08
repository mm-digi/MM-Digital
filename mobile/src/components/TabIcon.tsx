import type { ColorValue } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

// Simple line icons for the Discover tab bar, drawn here so they look the same
// on iPhone and Android.
export type TabIconName = "explore" | "work" | "blogs" | "about" | "pricing";

export default function TabIcon({ name, color, size = 24 }: { name: TabIconName; color: ColorValue; size?: number }) {
  const stroke = { stroke: color as string, strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "explore" ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M15.5 8.5l-2 5-5 2 2-5z" {...stroke} />
        </>
      ) : null}
      {name === "work" ? (
        <>
          <Rect x={3} y={7} width={18} height={13} rx={2.5} {...stroke} />
          <Path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18" {...stroke} />
        </>
      ) : null}
      {name === "blogs" ? (
        <>
          <Path d="M5 4h10l4 4v12H5z" {...stroke} />
          <Path d="M15 4v4h4M8.5 12h7M8.5 15.5h7" {...stroke} />
        </>
      ) : null}
      {name === "about" ? (
        <>
          <Circle cx={9} cy={8.5} r={3} {...stroke} />
          <Path d="M3.5 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5" {...stroke} />
          <Circle cx={16.5} cy={9.5} r={2.3} {...stroke} />
          <Path d="M16 14.2c2.3 0 4 1.7 4.5 4.3" {...stroke} />
        </>
      ) : null}
      {name === "pricing" ? (
        <>
          <Path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.5 1.5 0 0 1 0 2.1l-7 7a1.5 1.5 0 0 1-2.1 0z" {...stroke} />
          <Circle cx={8} cy={8} r={1.4} {...stroke} />
        </>
      ) : null}
    </Svg>
  );
}
