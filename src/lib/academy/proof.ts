// Real people, clients and Google reviews used on the academy sales pages.
// Reviews are about MM Digital's agency work and are labelled that way on the
// page. Swap in course reviews once students start leaving them.

// Always shown in this order.
export const TEAM = [
  { name: "Maximilian Madl", role: "Founder & Director", photo: "/team/max.png" },
  { name: "Tash Card", role: "Senior Web Specialist", photo: "/team/tash-card.jpg" },
  { name: "Mariette James", role: "Marketing Executive", photo: "/team/mariette.png" },
  { name: "Natasha Heasman-Langley", role: "Campaigns Manager", photo: "/team/natasha-heasman.jpg" },
];

/** Team members by their login email, used to set up their academy profile. */
export const TEAM_BY_EMAIL: Record<string, { name: string; photo: string }> = {
  "maximilian@mm-digi.co.uk": TEAM[0],
  "tash@mm-digi.co.uk": TEAM[1],
  "mariette@mm-digi.co.uk": TEAM[2],
  "natasha@mm-digi.co.uk": TEAM[3],
};

export const CLIENT_LOGOS = [
  { name: "Waldron’s Patisserie", src: "/logos/marquee/waldrons.webp" },
  { name: "Auric Performance", src: "/logos/marquee/auric-performance.webp" },
  { name: "Oriels", src: "/logos/marquee/oriels.webp" },
  { name: "Vaala", src: "/logos/marquee/vaala.webp" },
  { name: "Evolution Padel", src: "/logos/marquee/evolution-padel.webp" },
  { name: "Aspects of Oak", src: "/logos/marquee/aspects-of-oak.webp" },
];

export const GOOGLE_RATING = { stars: 5, count: 28 };

export const REVIEWS = [
  {
    name: "Rob Waldron",
    text: "MMDigital have been fantastic to work with – proactive, creative and highly supportive. The content they produce for our social media is outstanding and has truly elevated our online presence.",
  },
  {
    name: "Yvonne Coomber",
    text: "I simply cannot recommend Max and his team enough. Max gives consistent support, has a meticulous eye for all the details of my business and I value his experienced overview. A true professional.",
  },
  {
    name: "Stuart Rayment",
    text: "First class and easy to deal with, having someone onboard who is driven and as passionate about your business as you are always helps! Would highly recommend.",
  },
];
