import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createAcademyClient } from "@/lib/academy/supabase";

// Handles the links in Supabase's sign-up and password-reset emails.
// Password resets return to /academy/auth/confirm/reset/ so they always end on
// the new-password page, whichever link style the email template uses.
//
// The Supabase email templates link here with ?token_hash=...&type=..., which
// works in any browser (people often open the email on their phone). The
// older ?code=... style is still handled, but only works in the browser that
// asked for the email.
function isAcademyPath(value: string | undefined | null): value is string {
  return !!value && value.startsWith("/academy/") && !value.startsWith("//");
}

export async function handleConfirm(request: NextRequest, purpose?: "recovery") {
  const params = request.nextUrl.searchParams;
  const supabase = await createAcademyClient();

  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const { error } = tokenHash && type
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    : code
      ? await supabase.auth.exchangeCodeForSession(code)
      : { error: new Error("missing token") };

  if (error) {
    const page = type === "recovery" || purpose === "recovery" ? "/academy/forgot-password/" : "/academy/login/";
    const target = new URL(page, request.url);
    if (page === "/academy/login/") {
      target.searchParams.set("error", "That link has expired or was already used. Please sign in or try again.");
    }
    return NextResponse.redirect(target);
  }

  const remembered = request.cookies.get("academy_next")?.value;
  const next =
    type === "recovery" || purpose === "recovery"
      ? "/academy/reset-password/"
      : isAcademyPath(params.get("next"))
        ? params.get("next")!
        : isAcademyPath(remembered)
          ? remembered
          : "/academy/account/";

  const response = NextResponse.redirect(new URL(next, request.url));
  response.cookies.delete("academy_next");
  return response;
}
