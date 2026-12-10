import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { createServerClient } from "@supabase/ssr";
import { DASHBOARD_SLUGS, isDemoSlug } from "./lib/clients";
import { AUTH_SECRET_VALUE, SESSION_COOKIE } from "./lib/auth";

function secretKey() {
  return new TextEncoder().encode(AUTH_SECRET_VALUE);
}

// MM Academy isn't launched yet. To open it to the public, revert the commit
// that added this (it also hides the menu links, sitemap entries and privacy
// policy section until launch).
const ACADEMY_TEAM_ONLY = true;

async function isStaff(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return payload.role === "staff";
  } catch {
    return false;
  }
}

async function refreshAcademySession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser().catch(() => null);
  return response;
}

export async function proxy(request: NextRequest) {
  // www.mm-digi.co.uk and mm-digi.co.uk are both aliased to this project on
  // Vercel, but nothing redirects between them - so search engines see two
  // copies of every page. Canonicalize to the apex domain with a permanent
  // redirect, preserving path and query string.
  if (request.nextUrl.hostname === "www.mm-digi.co.uk") {
    const canonical = new URL(request.nextUrl);
    canonical.hostname = "mm-digi.co.uk";
    return NextResponse.redirect(canonical, 301);
  }

  // Academy pages use Supabase Auth for students; refresh their session here.
  if (request.nextUrl.pathname === "/academy" || request.nextUrl.pathname.startsWith("/academy/")) {
    // Until launch, only the MM Digital team (staff client-portal logins) can
    // see the academy. Everyone else is sent to the login page.
    if (ACADEMY_TEAM_ONLY && !(await isStaff(request))) {
      const login = new URL("/login/", request.url);
      login.searchParams.set("redirect", request.nextUrl.pathname + request.nextUrl.search);
      return NextResponse.redirect(login);
    }
    return refreshAcademySession(request);
  }

  const slug = request.nextUrl.pathname.replace(/^\/+|\/+$/g, "");
  const staffOnly = slug === "team-access" || slug === "pixel" || slug.startsWith("pixel/");
  if (!staffOnly && !DASHBOARD_SLUGS.has(slug) && !isDemoSlug(slug)) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const key = secretKey();
  if (!token) {
    const login = new URL("/login/", request.url);
    login.searchParams.set("redirect", `/${slug}/`);
    return NextResponse.redirect(login);
  }

  try {
    const { payload } = await jwtVerify(token, key);
    const staff = payload.role === "staff";
    // The App Store reviewer's staff login may open Team HQ (which shows it
    // demo data) and the demo dashboards, nothing else.
    const reviewer = payload.role === "reviewer";
    if (reviewer && (slug === "team-access" || isDemoSlug(slug))) return NextResponse.next();
    if (staffOnly && !staff) {
      const login = new URL("/login/", request.url);
      login.searchParams.set("error", "forbidden");
      return NextResponse.redirect(login);
    }
    if (!staff && String(payload.slug) !== slug) {
      const login = new URL("/login/", request.url);
      login.searchParams.set("error", "forbidden");
      return NextResponse.redirect(login);
    }
    return NextResponse.next();
  } catch {
    const login = new URL("/login/", request.url);
    login.searchParams.set("redirect", `/${slug}/`);
    return NextResponse.redirect(login);
  }
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|logos|brands|icons|team|media|.*\\..*).*)",
  ],
};
