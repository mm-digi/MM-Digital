import { getMobileContent } from "@/lib/mobile-content";
import { corsJson, corsPreflight } from "@/lib/mobile-cors";

export async function OPTIONS() {
  return corsPreflight();
}

// Public: the app's "Explore MM Digital" pages (services, our work, blogs,
// contact). No sign-in needed; it's the same content as the public website.
export async function GET() {
  return corsJson(getMobileContent(), { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}
