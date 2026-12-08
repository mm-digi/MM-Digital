// Channel names and their display order, matching the website dashboards.
export const SOURCE_LABELS: Record<string, string> = {
  ga4: "Website",
  facebook: "Facebook",
  facebook_ads: "Facebook Ads",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  linkedin_ads: "LinkedIn Ads",
  amazon: "Amazon",
  woocommerce: "Online shop",
};

export const SOURCE_COLORS: Record<string, string> = {
  ga4: "#7dd3fc",
  facebook: "#4c8dff",
  facebook_ads: "#ff808b",
  instagram: "#e1306c",
  linkedin: "#70b5f9",
  linkedin_ads: "#f5c16c",
  amazon: "#ff9900",
  woocommerce: "#a78bfa",
};

export function sourceOrder(source: string) {
  const index = Object.keys(SOURCE_LABELS).indexOf(source);
  return index === -1 ? Infinity : index;
}
