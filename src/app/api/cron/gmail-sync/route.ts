import { NextResponse } from "next/server";
import { syncMailboxes } from "@/lib/admin/sync";
import { refreshSocialPosts } from "@/lib/admin/socials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Early-morning catch-up so the check-in list is right before anyone opens the
// admin. Opening /team-access/ also syncs any inbox not synced in 15 minutes.
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET || process.env.AUTH_SECRET;
  const header = request.headers.get("authorization") || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  return Boolean(secret) && bearer === secret;
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const results = await syncMailboxes(0);
  // Clients' Facebook and Instagram posts for Team HQ's Socials card.
  const socials = await refreshSocialPosts().catch((e) => ({ error: e instanceof Error ? e.message : "failed" }));
  return NextResponse.json({ ok: true, results, socials });
}
