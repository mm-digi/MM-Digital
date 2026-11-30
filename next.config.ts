import { withBotId } from "botid/next/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "mm-digi.co.uk" },
    ],
  },

  async redirects() {
    return [
      // Old WordPress sitemap addresses, which crawlers and SEO tools still look for.
      { source: "/sitemap_index.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/wp-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/page-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/post-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      {
        source: "/6135-2/",
        destination: "/why-most-businesses-waste-their-ad-spend-and-what-to-do-instead/",
        permanent: true,
      },
      {
        source: "/packages",
        destination: "/pricing/",
        permanent: true,
      },
      {
        source: "/packages/",
        destination: "/pricing/",
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      // Basic security headers on every response: no MIME-type guessing, only
      // the origin sent to other sites as referrer, and no framing of our
      // pages by other sites (the login page frames itself, so same-origin
      // stays allowed).
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: "/email-signature/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default withBotId(nextConfig);
