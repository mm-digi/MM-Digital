import { NextResponse } from "next/server";
import { exchangeCode, googleRedirectUri } from "@/lib/metrics/google-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  if (error) {
    return new NextResponse(`Google returned: ${error}`, { status: 400 });
  }
  if (!code) {
    return new NextResponse(`Missing code. Redirect URI must be exactly:\n${googleRedirectUri()}`, {
      status: 400,
    });
  }

  try {
    const tokens = await exchangeCode(code);
    const refresh = tokens.refresh_token;
    if (!refresh) {
      return new NextResponse(
        "Google did not return a refresh token. Remove MM Digital from your Google account permissions and try again with prompt=consent.",
        { status: 400 }
      );
    }
    const html = `<!doctype html>
<html><body style="font-family:sans-serif;max-width:720px;margin:40px auto;line-height:1.5">
  <h1>Google connected</h1>
  <p>Copy this code into Vercel (Production), then redeploy. Do not put it in GitHub or send it to anyone.</p>
  <textarea style="width:100%;height:120px">${refresh}</textarea>
  <ul>
    <li>For the search reports on client dashboards (Google Analytics and Search Console), save it as <strong>GOOGLE_SEARCH_REFRESH_TOKEN</strong>.</li>
    <li>Only to replace the login used by the morning sync for every client, save it as <strong>GOOGLE_REFRESH_TOKEN</strong>, and only if you signed in with the same Google account as before.</li>
  </ul>
  <p>For the morning sync, each client’s <code>ga4_property_id</code> is set in Supabase.</p>
</body></html>`;
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  } catch (err) {
    return new NextResponse(err instanceof Error ? err.message : "Callback failed", { status: 500 });
  }
}
