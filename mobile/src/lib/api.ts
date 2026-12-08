// The app talks to the same Next.js backend the website uses, via the
// token-based /api/mobile/* routes (the website itself uses httpOnly
// cookies, which don't work for a native client).
const API_URL = process.env.EXPO_PUBLIC_API_URL || "https://mm-digi.co.uk";

export type LoginResult =
  | { ok: true; token: string; slug: string; name: string }
  | { ok: false; error: string };

export async function login(username: string, password: string): Promise<LoginResult> {
  try {
    const res = await fetch(`${API_URL}/api/mobile/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || "Invalid username or password." };
    }
    return { ok: true, token: data.token, slug: data.slug, name: data.name };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection." };
  }
}

export type MetricTotals = {
  sessions: number;
  spend: number;
  clicks: number;
  impressions: number;
  reach: number;
  engagement: number;
  conversions: number;
};

export type PeriodBlock = {
  label: string;
  from: string;
  to: string;
  totals: MetricTotals;
  previous: MetricTotals;
};

export type CampaignPoint = {
  name: string;
  spend: number;
  clicks: number;
  conversions: number;
};

export type DayPoint = {
  date: string;
  sessions: number;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  conversions: number;
  engagement: number;
  followers: number;
  pageviews: number;
  newUsers: number;
  avgDuration: number;
  views: number;
  likes: number;
  reactions: number;
  pageViews: number;
  sales: number;
  orders: number;
  units: number;
  storeSessions: number;
  storePageViews: number;
};

export type ClientSnapshot = {
  clientName: string;
  updatedAt: string | null;
  week: PeriodBlock;
  month: PeriodBlock;
  bySourceWeek: Record<string, MetricTotals>;
  bySourceMonth: Record<string, MetricTotals>;
  bySourcePrevMonth?: Record<string, MetricTotals>;
  series: DayPoint[];
  seriesBySource: Record<string, DayPoint[]>;
  campaigns: CampaignPoint[];
};

export type MonthTotals = MetricTotals & { followers: number };

export type MonthBlock = {
  month: string;
  label: string;
  short: string;
  from: string;
  to: string;
  partial: "start" | "current" | null;
  totals: MonthTotals;
  previous: MonthTotals | null;
  bySource: Record<string, MonthTotals>;
  bySourcePrevious: Record<string, MonthTotals>;
};

export type Insight = { id: string; question: string; answer: string[] };

export type DashboardInfo = {
  slug: string;
  name: string;
  heading: string;
  logo: string | null;
  liveVisitors: boolean;
};

export type DashboardData = {
  dashboard: DashboardInfo | null;
  snapshot: ClientSnapshot;
  summary: string;
  history: MonthBlock[] | null;
  insights: Insight[];
};

type Failure = { ok: false; error: string; unauthorized?: boolean };

// Logos come back as site paths (/logos/...), so they're made absolute here.
export function absoluteUrl(path: string | null) {
  if (!path) return null;
  return /^https?:/.test(path) ? path : `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

async function getJson<T>(path: string, token: string, fallbackError: string): Promise<({ ok: true } & T) | Failure> {
  try {
    const res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || fallbackError, unauthorized: res.status === 401 };
    }
    return { ok: true, ...(data as T) };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection." };
  }
}

// Staff get every client; a client gets just their own dashboard.
export function fetchClients(token: string) {
  return getJson<{ staff: boolean; clients: DashboardInfo[] }>("/api/mobile/clients/", token, "Could not load your dashboards.");
}

export function fetchDashboard(token: string, slug?: string) {
  const query = slug ? `?slug=${encodeURIComponent(slug)}` : "";
  return getJson<DashboardData>(`/api/mobile/dashboard/${query}`, token, "Could not load this dashboard.");
}

export type LivePage = { path: string; name: string; people: number };
export type LiveVisitors = {
  now: number;
  last30: number;
  today: number;
  yesterday: number;
  pagesNow: LivePage[];
  pagesToday: LivePage[];
  at: string;
};

export async function fetchLiveVisitors(token: string, slug: string) {
  const result = await getJson<LiveVisitors>(
    `/api/mobile/live-visitors/?slug=${encodeURIComponent(slug)}`,
    token,
    "Live visitors aren't available right now."
  );
  return result;
}

// ---- Explore MM Digital (public, no sign-in) ----

export type Service = { title: string; body: string; points: string[]; stat: string | null; icon: string | null; photo: string | null };
export type WorkItem = { title: string; photo: string | null; phone: string | null; website: string | null; caseStudy: string | null };
export type BlogPost = { title: string; excerpt: string; date: string | null; image: string | null; url: string };

export type Review = { quote: string; name: string; role: string | null };
export type TeamMember = { name: string; role: string; bio: string; photo: string | null };
export type About = {
  title: string;
  intro: string;
  story: string[];
  teamPhoto: string | null;
  team: TeamMember[];
  overview: string;
  mission: string;
  values: { title: string; text: string }[];
  process: { title: string; text: string }[];
};
export type Plan = {
  name: string;
  tagline: string;
  price: string;
  from: boolean;
  period: string;
  meta: string;
  badge: string | null;
  includedLabel: string;
  included: string[];
  notIncluded: string[];
  details: string;
};
export type Pricing = { title: string; intro: string; plans: Plan[]; faqs: { question: string; answer: string[] }[] };

export type MobileContent = {
  tagline: string;
  intro: string;
  proof: string[];
  services: Service[];
  work: WorkItem[];
  blogs: BlogPost[];
  // Added after the first app release, so older servers may leave them out.
  reviews?: { rating: string; reviews: Review[] };
  about?: About | null;
  pricing?: Pricing | null;
  contact: { email: string; phone: string; bookCall: string; website: string };
  academy: { comingSoon: boolean; url: string };
};

export async function fetchContent(): Promise<({ ok: true } & MobileContent) | Failure> {
  try {
    const res = await fetch(`${API_URL}/api/mobile/content/`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || "Could not load this page." };
    return { ok: true, ...(data as MobileContent) };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection." };
  }
}

export type Question = { name: string; email: string; phone: string; message: string; _hp: string; _t: number };

export async function sendQuestion(question: Question, token: string | null): Promise<{ ok: true } | Failure> {
  try {
    const res = await fetch(`${API_URL}/api/mobile/question/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(question),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || "Sorry, we couldn't send that." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection." };
  }
}
