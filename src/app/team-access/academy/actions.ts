"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type GrantState = { error?: string; message?: string };

async function requireStaff() {
  const session = await getSession();
  if (!session || session.role !== "staff") redirect("/login/?redirect=/team-access/academy/");
  return session;
}

/** Gives a client free access to every academy course. */
export async function grantAccess(_: GrantState, form: FormData): Promise<GrantState> {
  const staff = await requireStaff();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const note = String(form.get("note") || "").trim().slice(0, 120) || null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };

  const { error } = await createAdminClient()
    .from("academy_grants")
    .insert({ email, note, granted_by: staff.username });
  if (error) {
    if (error.code === "23505") return { error: `${email} already has access.` };
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { error: "The access table isn't set up yet. Run supabase/migrations/004_academy_grants.sql in Supabase first." };
    }
    return { error: "Access couldn't be added. Please try again." };
  }
  revalidatePath("/team-access/academy/");
  return { message: `${email} now has every course.` };
}

/** Removes a client's free access (courses they bought themselves stay theirs). */
export async function revokeAccess(form: FormData) {
  const staff = await requireStaff();
  const id = String(form.get("id") || "");
  if (!id) return;
  await createAdminClient()
    .from("academy_grants")
    .update({ revoked_at: new Date().toISOString(), revoked_by: staff.username })
    .eq("id", id)
    .is("revoked_at", null);
  revalidatePath("/team-access/academy/");
}
