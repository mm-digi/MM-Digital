import { NextResponse, after, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { exchangeGmailCode, GmailClient, gmailRedirectUri, stateMatches } from "@/lib/admin/gmail";
import { seal } from "@/lib/admin/secret";
import { staffSlugForEmail } from "@/lib/admin/staff";
import { syncMailboxes } from "@/lib/admin/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const OAUTH_COOKIE = "mm_gmail_oauth";

function back(request: NextRequest, status: string, reason?: string) {
  const target = new URL("/team-access/", request.url);
  target.searchParams.set("gmail", status);
  if (reason) target.searchParams.set("reason", reason.slice(0, 200));
  const response = NextResponse.redirect(target);
  response.cookies.set(OAUTH_COOKIE, "", { path: "/api/admin/gmail/", maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const session = await getSession();
  if (!session || session.role !== "staff") return back(request, "error", "Please sign in again.");
  const slug = staffSlugForEmail(session.username);

  let saved: { state?: string; verifier?: string; slug?: string } = {};
  try {
    saved = JSON.parse(request.cookies.get(OAUTH_COOKIE)?.value || "{}");
  } catch {}
  if (url.searchParams.get("error")) return back(request, "error", "Google access was not given.");
  const code = url.searchParams.get("code");
  if (!code || !saved.verifier || !stateMatches(saved.state, url.searchParams.get("state")) || saved.slug !== slug || !slug) {
    return back(request, "error", "That sign-in link expired. Try connecting again.");
  }

  try {
    const { refreshToken } = await exchangeGmailCode(code, saved.verifier, gmailRedirectUri(url.origin));
    const { emailAddress } = await new GmailClient(refreshToken).profile();
    const { error } = await createAdminClient()
      .from("admin_mailboxes")
      .upsert(
        {
          staff_slug: slug,
          email: emailAddress.toLowerCase(),
          refresh_token_enc: seal(refreshToken),
          connected_at: new Date().toISOString(),
          synced_through: null,
          last_synced_at: null,
          last_error: null,
        },
        { onConflict: "staff_slug" },
      );
    if (error) throw new Error(error.message);
    // The first look back over 60 days can take a minute, so it runs after the redirect.
    after(() => syncMailboxes(0, slug));
    return back(request, "connected");
  } catch (error) {
    return back(request, "error", error instanceof Error ? error.message : "Gmail could not be connected.");
  }
}
