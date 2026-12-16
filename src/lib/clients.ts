export type ClientDashboard = {
  slug: string;
  name: string;
  heading: string;
  reportTitle: string;
  embedUrl: string;
  // Live visitors from the client’s own site (Pebble Brook’s booking system
  // counts them without cookies). Fetched server side with the key named here.
  liveVisitors?: { url: string; keyEnv: string };
  // Live search report (visitors, top pages, Google search clicks and queries)
  // read straight from Google with GOOGLE_SEARCH_REFRESH_TOKEN. The Google
  // account behind that login needs Viewer on the Analytics property and access
  // to the Search Console property.
  searchReport?: { ga4PropertyId?: string; searchConsoleSite?: string };
};

export const CLIENT_DASHBOARDS: ClientDashboard[] = [
  {
    slug: "auric-performance-dashboard",
    name: "Auric Performance",
    heading: "Auric Performance's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/9009e637-d4d1-44c9-9c70-ae77e69807df/page/p_3eaicec33d",
  },
  {
    slug: "aspects-of-oak-dashboard",
    name: "Aspects of Oak",
    heading: "Aspects Of Oak's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/d51e4190-3b3e-45e3-bb83-32a9a644a784/page/CpuzF",
  },
  {
    slug: "bfb-carpentry-dashboard",
    name: "BFB Carpentry",
    heading: "BFB Carpentry's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/a42ede62-ab9d-4eae-a4b1-200da72a9b54/page/14dzF",
  },
  {
    slug: "lost-in-hound-dashboard",
    name: "Lost In Hound",
    heading: "Lost In Hound's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/c2fd8df7-ccd7-4720-a145-dfd8cec6e8a2/page/P6bzF",
  },
  {
    slug: "mtd-complete-dashboard",
    name: "MTD Complete",
    heading: "MTD Complete's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/02f4a332-dc09-4666-bf14-3880fcca52da/page/p_trcm2ri73d",
  },
  {
    slug: "oriels-exeter-dashboard",
    name: "Oriels Exeter",
    heading: "Oriels Exeter Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram, LinkedIn & Facebook Ad Analytics",
    embedUrl:
      "https://lookerstudio.google.com/embed/reporting/a28b9dac-4128-4119-b5c4-11d83cc49162/page/l9ntF",
  },
  {
    slug: "palace-nightclub-dashboard",
    name: "Palace Nightclub",
    heading: "Palace Nightclub's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/e061bfd2-7bb8-4333-b600-1a396c3da307/page/p_byu14jh73d",
  },
  {
    slug: "richard-n-philip-dashboard",
    name: "Richard N Philip",
    heading: "Richard N Philip's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/0b5be3df-6089-4286-9085-6926b9b8949c/page/kaPzF",
  },
  {
    slug: "sdr-the-car-buying-service-dashboard",
    name: "SDR The Car Buying Service",
    heading: "SDR's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/43093732-31a9-4004-a50a-fa97f0883364/page/qriyF",
  },
  {
    slug: "yvonne-coomber-art-dashboard",
    name: "Yvonne Coomber Art",
    heading: "Yvonne Coomber's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/eecd0e00-9887-4a83-978c-05ca5087fb68/page/p_z4c63q923d",
  },
  {
    slug: "captrad-dashboard",
    name: "Captrad",
    heading: "Captrad's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/85af36d3-428b-40fc-91e3-6e7ee91f6d89/page/VduzF",
  },
  {
    slug: "vaala-dashboard",
    name: "Vaala",
    heading: "Vaala's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/57bea2f1-ec99-48f6-8f22-55ddb07be9ea/page/6TuzF",
  },
  {
    slug: "waldrons-patisserie-dashboard",
    name: "Waldron's Patisserie",
    heading: "Waldron's Patisserie Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/4d0850a6-5816-4703-8b06-6418a199fa67/page/p_yeysb0b33d",
  },
  {
    slug: "evolution-padel-2",
    name: "Evolution Padel",
    heading: "Evolution Padel's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/7996cfb5-990a-4595-afbd-4f084bf5f6d7/page/p_konhpgb33d",
  },
  {
    slug: "new-reflexions-dashboard",
    name: "New Reflexions",
    heading: "New Reflexion's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/962836c6-6dc8-42aa-8dfe-abe79ab782af/page/p_sfwtt5i73d",
  },
  {
    slug: "search-mortgage-solutions-dashboard",
    name: "Search Mortgage Solutions",
    heading: "Search Mortgage Solution's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/ea09bea5-4a96-4edb-a411-5cfed887c349/page/jmuzF",
  },
  {
    slug: "the-loft-hair-studio-dashboard",
    name: "The Loft Hair Studio",
    heading: "The Loft Hair Studio's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/400d9a11-7e39-4a26-a802-4f55c7bcfde8/page/KPuzF",
  },
  {
    slug: "tors-vodka-dashboard",
    name: "Tors Vodka",
    heading: "Tors Vodka's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/a8d61488-28b6-4a0d-b3a7-bee1c8eae38c/page/OVuzF",
    // Only the MM Digi property (G-PGE12TVB8Q). The site's two older tags
    // belong to other people's Google accounts and are left alone.
    searchReport: { ga4PropertyId: "570296534", searchConsoleSite: "https://www.torsvodka.co.uk/" },
  },
  {
    slug: "bastion-dashboard",
    name: "Bastion",
    heading: "Bastion's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & LinkedIn Analytics",
    embedUrl:
      "https://datastudio.google.com/embed/reporting/516b054a-a5aa-4121-9d5b-7b60ae27d17e/page/rma8F",
  },
  // No Looker Studio report: the page in content/pages and the live snapshot
  // are the whole dashboard.
  {
    slug: "intentional-dating-dashboard",
    // Formerly Intentional Dating; the URL and login stay the same.
    name: "Forth",
    heading: "Forth's Analytics Dashboard",
    reportTitle: "Website, Facebook & LinkedIn Analytics",
    embedUrl: "",
  },
  {
    slug: "my-prop-pilot-dashboard",
    name: "My Prop Pilot",
    heading: "My Prop Pilot's Analytics Dashboard",
    reportTitle: "Website, Facebook & LinkedIn Analytics",
    embedUrl: "",
  },
  {
    slug: "pebble-brook-clinic-dashboard",
    name: "Pebble Brook Clinic",
    heading: "Pebble Brook Clinic's Analytics Dashboard",
    reportTitle: "Website, Facebook & Instagram Analytics",
    embedUrl: "",
    // The booking app's own address, not the website's: one Vercel request instead of two,
    // and server-to-server calls aren't caught by the website's bot protection.
    liveVisitors: { url: "https://pebble-brook-bookings-4yxc.vercel.app/book/api/visitors", keyEnv: "PEBBLE_BROOK_VISITORS_KEY" },
  },
  // Ready ahead of website and social access; figures show once connected.
  {
    slug: "my-private-gp-dashboard",
    name: "My Private GP",
    heading: "My Private GP's Analytics Dashboard",
    reportTitle: "Website & Social Media Analytics",
    embedUrl: "",
  },
];

export const DASHBOARD_SLUGS = new Set(CLIENT_DASHBOARDS.map((c) => c.slug));

export function getDashboard(slug: string) {
  return CLIENT_DASHBOARDS.find((c) => c.slug === slug) ?? DEMO_DASHBOARDS.find((c) => c.slug === slug);
}

// Made-up businesses for the App Store reviewer logins. They're kept out of
// CLIENT_DASHBOARDS so they never show in the real staff lists, syncs or
// health checks; their figures come from src/lib/demo-metrics.ts, not Supabase.
export const DEMO_DASHBOARDS: ClientDashboard[] = [
  {
    slug: "demo-harbour-lane-bakery",
    name: "Harbour Lane Bakery",
    heading: "Harbour Lane Bakery's Analytics Dashboard",
    reportTitle: "Website, Facebook, Instagram & Facebook Ad Analytics",
    embedUrl: "",
  },
  {
    slug: "demo-northfield-physio",
    name: "Northfield Physio",
    heading: "Northfield Physio's Analytics Dashboard",
    reportTitle: "Website, Facebook & Instagram Analytics",
    embedUrl: "",
  },
  {
    slug: "demo-copperleaf-interiors",
    name: "Copperleaf Interiors",
    heading: "Copperleaf Interiors' Analytics Dashboard",
    reportTitle: "Website, Instagram & LinkedIn Analytics",
    embedUrl: "",
  },
];

export function isDemoSlug(slug: string | null | undefined) {
  return Boolean(slug && DEMO_DASHBOARDS.some((c) => c.slug === slug));
}
