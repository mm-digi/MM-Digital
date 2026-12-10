// Clients' Facebook, Instagram and LinkedIn posts for Team HQ, read through Windsor.ai,
// which is already connected to their accounts for the analytics dashboards.
// Fetched once a morning (and on demand), then kept in the Pixel office store
// so opening Team HQ never waits on Windsor.

import { createAdminClient } from "@/lib/supabase/admin";
import { fetchWindsor, type WindsorRow } from "@/lib/metrics/windsor";
import { matchClient, type ClientRow } from "@/lib/metrics/match-client";
import { withPixel } from "@/pixel/lib/db";
import { savedSocialPosts, saveSocialPosts, type SocialPost } from "@/pixel/lib/team-fun";

const IG_FIELDS = [
  "account_name",
  "media_id",
  "timestamp",
  "media_caption",
  "media_permalink",
  "media_type",
  "media_like_count",
  "media_comments_count",
  "media_reach",
];
const FB_FIELDS = ["account_name", "post_id", "post_created_time", "post_message", "permalink_url", "post_impressions"];
const LI_FIELDS = ["account_name", "share_id", "share_created_time", "share_text"];

const str = (row: WindsorRow, key: string) => String(row[key] ?? "").trim();
const num = (row: WindsorRow, key: string) => {
  const n = Number(row[key]);
  return row[key] === null || row[key] === undefined || row[key] === "" || Number.isNaN(n) ? null : n;
};
const iso = (value: string) => {
  const t = Date.parse(value.includes("T") || value.includes(" ") ? value.replace(" ", "T") : value);
  return Number.isNaN(t) ? "" : new Date(t).toISOString();
};

function instagramPost(row: WindsorRow): Omit<SocialPost, "slug"> | null {
  const id = str(row, "media_id");
  const at = iso(str(row, "timestamp"));
  if (!id || !at) return null;
  return {
    id: `ig:${id}`,
    platform: "instagram",
    at,
    text: str(row, "media_caption").slice(0, 160),
    url: str(row, "media_permalink"),
    type: str(row, "media_type").toLowerCase(),
    likes: num(row, "media_like_count"),
    comments: num(row, "media_comments_count"),
    reach: num(row, "media_reach"),
  };
}

function facebookPost(row: WindsorRow): Omit<SocialPost, "slug"> | null {
  const id = str(row, "post_id");
  const at = iso(str(row, "post_created_time"));
  if (!id || !at) return null;
  return {
    id: `fb:${id}`,
    platform: "facebook",
    at,
    text: str(row, "post_message").slice(0, 160),
    url: str(row, "permalink_url"),
    type: "post",
    likes: null,
    comments: null,
    reach: num(row, "post_impressions"),
  };
}

function linkedinPost(row: WindsorRow): Omit<SocialPost, "slug"> | null {
  const id = str(row, "share_id");
  const at = iso(str(row, "share_created_time"));
  if (!id || !at) return null;
  return {
    id: `li:${id}`,
    platform: "linkedin",
    at,
    text: str(row, "share_text").slice(0, 160),
    url: `https://www.linkedin.com/feed/update/urn:li:share:${id}/`,
    type: "post",
    likes: null,
    comments: null,
    reach: null,
  };
}

/** Fetch the last 60 days of posts from Windsor and save them for Team HQ. */
export async function refreshSocialPosts() {
  const { data: clients, error } = await createAdminClient().from("clients").select("id, name, slug, windsor_account_name");
  if (error) throw new Error(error.message);

  const errors: string[] = [];
  const posts = new Map<string, SocialPost>();
  const unmatched = new Set<string>();

  const sources = [
    { connector: "instagram", platform: "instagram", fields: IG_FIELDS, read: instagramPost, preset: "last_60d", timeout: 90_000 },
    // Windsor's Facebook post report is slow, so ask for less and wait longer.
    { connector: "facebook_organic", platform: "facebook", fields: FB_FIELDS, read: facebookPost, preset: "last_30d", timeout: 150_000 },
    { connector: "linkedin_organic", platform: "linkedin", fields: LI_FIELDS, read: linkedinPost, preset: "last_60d", timeout: 120_000 },
  ] as const;
  const failed = new Set<string>();
  await Promise.all(
    sources.map(async ({ connector, platform, fields, read, preset, timeout }) => {
      try {
        const rows = await fetchWindsor(connector, [...fields], preset, timeout);
        let read_ = 0;
        for (const row of rows) {
          const post = read(row);
          if (!post) continue;
          read_ += 1;
          const account = str(row, "account_name");
          const client = matchClient(account, (clients ?? []) as ClientRow[]);
          if (!client) {
            if (account) unmatched.add(`${connector}: ${account}`);
            continue;
          }
          posts.set(post.id, { ...post, slug: client.slug });
        }
        // Windsor quietly falls back to daily totals if it won't give post fields.
        if (rows.length && !read_) {
          errors.push(`${connector}: Windsor didn’t return individual posts`);
          failed.add(platform);
        }
      } catch (e) {
        errors.push(`${connector}: ${e instanceof Error ? e.message : "failed"}`);
        failed.add(platform);
      }
    }),
  );

  let count = 0;
  await withPixel(
    async () => {
      // A platform Windsor failed on keeps the posts we already had for it.
      for (const old of savedSocialPosts().posts) if (failed.has(old.platform) && !posts.has(old.id)) posts.set(old.id, old);
      const list = [...posts.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 1500);
      count = list.length;
      saveSocialPosts({ at: new Date().toISOString(), posts: list, unmatched: [...unmatched], errors });
    },
    { persist: true },
  );
  return { posts: count, unmatched: [...unmatched], errors };
}
