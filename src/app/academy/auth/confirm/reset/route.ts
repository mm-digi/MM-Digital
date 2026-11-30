import type { NextRequest } from "next/server";
import { handleConfirm } from "@/lib/academy/confirm";

// Where the links in Supabase's password-reset emails land.
export async function GET(request: NextRequest) {
  return handleConfirm(request, "recovery");
}
