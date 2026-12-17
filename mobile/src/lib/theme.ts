import { Platform } from "react-native";

export const colors = {
  background: "#000000",
  card: "#0d0d0d",
  cardBorder: "rgba(255,255,255,0.12)",
  text: "#ffffff",
  textMuted: "#cfcfcf",
  textFaint: "rgba(255,255,255,0.5)",
  pink: "#ff808b",
  pinkPressed: "#ff6d79",
  // Teal points at things: labels, links, ticks, key stats, active states, secondary buttons.
  teal: "#15c8b5",
  tealPressed: "#11ad9d",
  inputBackground: "rgba(255,255,255,0.04)",
  inputBorder: "rgba(255,255,255,0.2)",
  danger: "#ff9494",
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 12,
  md: 16,
  lg: 22,
  pill: 999,
};

// Headings use a serif, like the website (Libre Baskerville there).
export const fonts = {
  serif: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" }),
};
