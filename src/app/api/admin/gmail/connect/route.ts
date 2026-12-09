import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { gmailAuthorisationUrl, gmailRedirectUri, oauthSecret } from "@/lib/admin/gmail";
import { STAFF, staffSlugForEmail } from "@/lib/admin/staff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OAUTH_COOKIE = "mm_gmail_oauth";

// Starts read-only Gmail access for the signed-in staff member's own inbox.
export async function GET(request: Request) {
  const session = await getSession();
  const url = new URL(request.url);
  if (!session || session.role !== "staff") {
    return NextResponse.redirect(new URL("/login/?redirect=/team-access/", url));
  }
  const slug = staffSlugForEmail(session.username);
  if (!slug) return NextResponse.redirect(new URL("/team-access/?gmail=unknown-staff", url));

  const state = oauthSecret();
  const verifier = oauthSecret();
  let target: string;
  try {
    target = gmailAuthorisationUrl(gmailRedirectUri(url.origin), state, verifier, STAFF.find((s) => s.slug === slug)?.email);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google is not set up.";
    return NextResponse.redirect(new URL(`/team-access/?gmail=error&reason=${encodeURIComponent(message)}`, url));
  }
  const response = NextResponse.redirect(target);
  response.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, slug }), {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/api/admin/gmail/",
    maxAge: 600,
  });
  return response;
}
