// Exeter's weather for Team HQ, the Unhinged Weather way: Open-Meteo (free, no
// key) for the forecast, and one of the app's lines to say what it means.

import { WEATHER_LINES, type WeatherCondition } from "./weather-lines";

const EXETER = { latitude: 50.7184, longitude: -3.5339 };
const KEEP_MS = 15 * 60 * 1000;

export type ExeterWeather = {
  temp: number;
  feelsLike: number;
  high: number;
  low: number;
  rainChance: number;
  condition: WeatherCondition;
  emoji: string;
  label: string;
  line: string;
  highlight?: string;
};

/** Open-Meteo weather codes to Unhinged Weather's conditions (same rules as the app). */
function conditionFor(code: number, temp: number, wind: number): WeatherCondition {
  if (code === 0) return temp >= 28 ? "hot" : temp <= 0 ? "freezing" : "clear";
  if (code === 1 || code === 2) return "partlyCloudy";
  if (code === 3) return wind >= 40 ? "windy" : "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 55) return "drizzle";
  if (code === 56 || code === 57 || code === 66 || code === 67) return "sleet";
  if (code === 61) return "lightRain";
  if (code === 63 || code === 81) return "rain";
  if (code === 65 || code === 82) return "heavyRain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return temp <= -4 ? "freezing" : "snow";
  if (code === 80) return "sunShower";
  if (code === 95) return "thunderstorm";
  if (code === 96 || code === 99) return "hail";
  return "cloudy";
}

const LOOK: Record<WeatherCondition, [string, string, string?]> = {
  clear: ["☀️", "Clear", "🌙"],
  partlyCloudy: ["⛅", "Sunny spells", "☁️"],
  cloudy: ["☁️", "Cloudy"],
  overcast: ["☁️", "Overcast"],
  drizzle: ["🌦️", "Drizzle", "🌧️"],
  lightRain: ["🌦️", "Light rain", "🌧️"],
  rain: ["🌧️", "Rain"],
  heavyRain: ["🌧️", "Heavy rain"],
  sunShower: ["🌦️", "Showers", "🌧️"],
  thunderstorm: ["⛈️", "Thunder"],
  snow: ["🌨️", "Snow"],
  sleet: ["🌨️", "Sleet"],
  hail: ["🌨️", "Hail"],
  fog: ["🌫️", "Fog"],
  haze: ["🌫️", "Hazy"],
  windy: ["💨", "Windy"],
  hot: ["🥵", "Hot"],
  cold: ["🥶", "Cold"],
  freezing: ["🥶", "Freezing"],
  tornado: ["🌪️", "Tornado"],
};

// Lines about the sun make no sense after dark.
const DAYTIME_SKY = /\b(sun|suns|fireball|sunglasses|daylight|sunshine|sunny|blue overhead|blue skies|hot enough)\b/i;

function timeOfDay(hour: number, isDay: boolean) {
  if (!isDay) return "night";
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}

function season(month: number) {
  return month <= 1 || month === 11 ? "winter" : month <= 4 ? "spring" : month <= 7 ? "summer" : "autumn";
}

/** One line for this weather, the same one all hour (so it doesn't flicker between visits). */
function pickLine(condition: WeatherCondition, temp: number, rain: number, isDay: boolean, now: Date) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/London" }).format(now));
  const tod = timeOfDay(hour, isDay);
  const fits = (conditions: WeatherCondition[]) =>
    WEATHER_LINES.filter(([, conds, text, , extra]) => {
      if (!conds.some((c) => conditions.includes(c))) return false;
      if (extra?.minTemp != null && temp < extra.minTemp) return false;
      if (extra?.maxTemp != null && temp > extra.maxTemp) return false;
      if (extra?.minPrecip != null && rain < extra.minPrecip) return false;
      if (extra?.timeOfDay && !extra.timeOfDay.includes(tod)) return false;
      if (extra?.season && !extra.season.includes(season(now.getUTCMonth()))) return false;
      if (extra?.country && extra.country !== "GB") return false;
      return isDay || !DAYTIME_SKY.test(text);
    });
  const alsoTemp: WeatherCondition[] = temp <= 3 ? ["freezing", "cold"] : temp <= 8 ? ["cold"] : temp >= 26 ? ["hot"] : [];
  let options = fits([condition]);
  if (options.length < 3) options = [...options, ...fits(alsoTemp)];
  if (!options.length) options = fits(["cloudy", "overcast"]);
  const seed = `${now.toISOString().slice(0, 10)}-${hour}-${condition}`;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [, , text, highlight] = options[h % options.length] ?? [, , "The weather is doing something. Look outside."];
  return { line: text, highlight };
}

let kept: { at: number; value: Promise<ExeterWeather | null> } | null = null;

/** Right now in Exeter, kept for 15 minutes. Null if Open-Meteo doesn't answer. */
export function exeterWeather(): Promise<ExeterWeather | null> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.value;
  const value = fetchExeter().catch(() => null);
  kept = { at: Date.now(), value };
  value.then((v) => {
    if (!v && kept?.value === value) kept = null;
  });
  return value;
}

async function fetchExeter(): Promise<ExeterWeather | null> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(EXETER.latitude));
  url.searchParams.set("longitude", String(EXETER.longitude));
  url.searchParams.set("timezone", "Europe/London");
  url.searchParams.set("forecast_days", "1");
  url.searchParams.set("current", "temperature_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m");
  url.searchParams.set("daily", "temperature_2m_max,temperature_2m_min,precipitation_probability_max");
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(4000) });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    current?: { temperature_2m: number; apparent_temperature: number; is_day: number; precipitation: number; weather_code: number; wind_speed_10m: number };
    daily?: { temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: number[] };
  };
  const c = data.current;
  if (!c) return null;
  const temp = Math.round(c.temperature_2m);
  const isDay = c.is_day === 1;
  const condition = conditionFor(c.weather_code, c.temperature_2m, c.wind_speed_10m);
  const [dayEmoji, label, nightEmoji] = LOOK[condition];
  const rainChance = Math.round(data.daily?.precipitation_probability_max?.[0] ?? 0);
  return {
    temp,
    feelsLike: Math.round(c.apparent_temperature),
    high: Math.round(data.daily?.temperature_2m_max?.[0] ?? temp),
    low: Math.round(data.daily?.temperature_2m_min?.[0] ?? temp),
    rainChance,
    condition,
    emoji: !isDay && nightEmoji ? nightEmoji : dayEmoji,
    label,
    ...pickLine(condition, c.temperature_2m, c.precipitation, isDay, new Date()),
  };
}
