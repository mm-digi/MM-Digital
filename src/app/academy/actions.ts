"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAcademyClient, getStudent } from "@/lib/academy/supabase";
import { bundlePriceFor, getBundle, getCourse, membershipEnabled, membershipPricePence } from "@/lib/academy/courses";
import { canOpenCourse, getStudentAccess } from "@/lib/academy/access";
import { getOrCreateCustomer, getStripe, stripeConfigured } from "@/lib/academy/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import bcrypt from "bcryptjs";
import { findUser } from "@/lib/users";
import { TEAM_BY_EMAIL } from "@/lib/academy/proof";

export type FormState = { error?: string; message?: string };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "mm-digi.co.uk";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// Under the Consumer Contracts Regulations, buyers of digital content can
// cancel within 14 days unless they ask for immediate access and acknowledge
// losing that right before they get it. The tick-box on the site captures
// that; it's stored on the Stripe payment as the record. Bump the version
// whenever the terms page changes meaningfully.
const TERMS_VERSION = "2026-11-23";
const CHECKOUT_NOTE =
  "By paying you agree to the MM Academy terms and ask for immediate access, so your 14-day right to cancel ends once access begins.";

function waiverRecord(form: FormData) {
  if (form.get("waiver") !== "on") return null;
  return { waiver_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION };
}

/** Only allow redirects back into the academy, never to another site. */
function safeNext(value: FormDataEntryValue | null) {
  const next = String(value || "");
  return next.startsWith("/academy/") && !next.startsWith("//") ? next : "/academy/account/";
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");
  const next = safeNext(form.get("next"));
  if (password.length < 8) return { error: "Please use a password of at least 8 characters." };

  // Remember where to send them after they click the confirmation email. The
  // email link itself carries no extra query text, so Supabase's redirect
  // allow-list always matches it.
  (await cookies()).set("academy_next", next, { path: "/", maxAge: 60 * 60 * 24, sameSite: "lax", httpOnly: true });

  const supabase = await createAcademyClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name },
      emailRedirectTo: `${await origin()}/academy/auth/confirm/`,
    },
  });
  if (error) return { error: error.message };
  // Supabase answers a sign-up for an existing email with a user that has no
  // identities (and sends nothing), so say so rather than promising an email.
  if (data.user && data.user.identities?.length === 0) {
    return { error: "That email already has an account. Please sign in, or reset your password if you've forgotten it." };
  }
  // With email confirmation switched on in Supabase there's no session yet.
  if (!data.session) {
    return { message: "Nearly there! We've emailed you a link to confirm your account." };
  }
  redirect(next);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");
  const supabase = await createAcademyClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error && !(await signInWithTeamLogin(email, password))) {
    return { error: "That email and password don't match an account." };
  }
  redirect(safeNext(form.get("next")));
}

/**
 * MM Digital team members can use their client-portal login for the academy.
 * If the email and password match a staff login, make sure they have an academy
 * account (created on first use, with their academy password left untouched if
 * they already have one) and sign them in with a one-time link that's never
 * emailed.
 */
async function signInWithTeamLogin(email: string, password: string) {
  const staff = findUser(email);
  if (!staff || staff.role !== "staff" || !(await bcrypt.compare(password, staff.passwordHash))) return false;

  const db = createAdminClient();
  const address = staff.username.toLowerCase();
  const person = TEAM_BY_EMAIL[address];
  const created = await db.auth.admin.createUser({
    email: address,
    email_confirm: true,
    user_metadata: person ? { full_name: person.name, avatar_url: person.photo } : {},
  });
  // "Already registered" is fine: they have an academy account already.
  if (created.error && created.error.status !== 422 && !/already/i.test(created.error.message)) return false;

  const link = await db.auth.admin.generateLink({ type: "magiclink", email: address });
  const tokenHash = link.data?.properties?.hashed_token;
  if (link.error || !tokenHash) return false;
  const supabase = await createAcademyClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  return !error;
}

export async function signOut() {
  const supabase = await createAcademyClient();
  await supabase.auth.signOut();
  redirect("/academy/");
}

export async function sendPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") || "").trim();
  const supabase = await createAcademyClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/academy/auth/confirm/reset/`,
  });
  // Supabase allows one reset email a minute per account (and caps emails per hour).
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) {
    return { error: "Too many requests. Please wait a minute and try again." };
  }
  // Same reply either way, so the form can't be used to check who has an account.
  return { message: "If that email has an account, a reset link is on its way." };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") || "");
  if (password.length < 8) return { error: "Please use a password of at least 8 characters." };
  const supabase = await createAcademyClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "That reset link has expired. Please request a new one." };
  redirect("/academy/account/");
}

export async function buyCourse(form: FormData) {
  const course = getCourse(String(form.get("course") || ""));
  if (!course) redirect("/academy/");
  const student = await getStudent();
  if (!student) redirect(`/academy/login/?mode=signup&next=/academy/${course.slug}/`);
  if (!stripeConfigured()) redirect(`/academy/${course.slug}/?checkout=unavailable`);

  const access = await getStudentAccess(student);
  if (course.pricePence === 0 || canOpenCourse(access, course)) redirect(`/academy/${course.slug}/`);
  const waiver = waiverRecord(form);
  if (!waiver) redirect(`/academy/${course.slug}/?consent=required#buy`);

  const site = await origin();
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer: await getOrCreateCustomer(student.id, student.email),
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "gbp",
          unit_amount: course.pricePence,
          product_data: { name: `MM Academy: ${course.title}` },
        },
      },
    ],
    metadata: { academy_user_id: student.id, course_slug: course.slug, ...waiver },
    payment_intent_data: { metadata: { academy_user_id: student.id, course_slug: course.slug, ...waiver } },
    custom_text: { submit: { message: CHECKOUT_NOTE } },
    success_url: `${site}/academy/success/?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/academy/${course.slug}/`,
  });
  redirect(session.url!);
}

export async function buyBundle(form: FormData) {
  const bundle = getBundle(String(form.get("bundle") || ""));
  const back = safeNext(form.get("next"));
  if (!bundle) redirect("/academy/");
  const student = await getStudent();
  if (!student) redirect(`/academy/login/?mode=signup&next=${encodeURIComponent(back)}`);
  if (!stripeConfigured()) redirect(`${back}${back.includes("?") ? "&" : "?"}checkout=unavailable`);

  const access = await getStudentAccess(student);
  const { price, remaining, offer } = bundlePriceFor(bundle, access.owned);
  if (!offer || access.supercharged || access.member) redirect(back);
  const waiver = waiverRecord(form);
  if (!waiver) redirect(`${back}${back.includes("?") ? "&" : "?"}consent=required#bundle`);

  const site = await origin();
  const courses = remaining.map((c) => c.slug).join(",");
  const metadata = { academy_user_id: student.id, bundle_slug: bundle.slug, bundle_courses: courses, ...waiver };
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer: await getOrCreateCustomer(student.id, student.email),
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "gbp",
          unit_amount: price,
          product_data: {
            name: `MM Academy: ${bundle.title}`,
            description: remaining.map((c) => c.title).join(", "),
          },
        },
      },
    ],
    metadata,
    payment_intent_data: { metadata },
    custom_text: { submit: { message: CHECKOUT_NOTE } },
    success_url: `${site}/academy/success/?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}${back}`,
  });
  redirect(session.url!);
}

export async function startMembership(form: FormData) {
  const back = safeNext(form.get("next"));
  const student = await getStudent();
  if (!student) redirect(`/academy/login/?mode=signup&next=${encodeURIComponent(back)}`);
  if (!membershipEnabled()) redirect("/academy/");
  if (!stripeConfigured()) redirect("/academy/?checkout=unavailable");

  const access = await getStudentAccess(student);
  if (access.member) redirect("/academy/account/");
  const waiver = waiverRecord(form);
  if (!waiver) redirect(`${back}${back.includes("?") ? "&" : "?"}consent=required#membership`);

  const site = await origin();
  const priceId = process.env.STRIPE_MEMBERSHIP_PRICE_ID;
  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    customer: await getOrCreateCustomer(student.id, student.email),
    line_items: [
      priceId
        ? { price: priceId, quantity: 1 }
        : {
            quantity: 1,
            price_data: {
              currency: "gbp",
              unit_amount: membershipPricePence(),
              recurring: { interval: "month" },
              product_data: { name: "MM Academy membership" },
            },
          },
    ],
    metadata: { academy_user_id: student.id, ...waiver },
    subscription_data: { metadata: { academy_user_id: student.id, ...waiver } },
    custom_text: { submit: { message: CHECKOUT_NOTE } },
    success_url: `${site}/academy/success/?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}${back}`,
  });
  redirect(session.url!);
}

export async function openBillingPortal() {
  const student = await getStudent();
  if (!student) redirect("/academy/login/?next=/academy/account/");
  const portal = await getStripe().billingPortal.sessions.create({
    customer: await getOrCreateCustomer(student.id, student.email),
    return_url: `${await origin()}/academy/account/`,
  });
  redirect(portal.url);
}

export async function setLessonComplete(form: FormData) {
  const course = getCourse(String(form.get("course") || ""));
  const lessonSlug = String(form.get("lesson") || "");
  const done = form.get("done") === "1";
  const student = await getStudent();
  if (!course || !student || !course.lessons.some((l) => l.slug === lessonSlug)) return;
  if (!canOpenCourse(await getStudentAccess(student), course)) return;

  const db = createAdminClient();
  if (done) {
    await db
      .from("academy_progress")
      .upsert({ user_id: student.id, course_slug: course.slug, lesson_slug: lessonSlug });
  } else {
    await db
      .from("academy_progress")
      .delete()
      .match({ user_id: student.id, course_slug: course.slug, lesson_slug: lessonSlug });
  }
  revalidatePath(`/academy/${course.slug}/`, "layout");
}

const AVATAR_BUCKET = "academy-avatars";

/**
 * Saves the student's display name and, if they picked one, a new profile
 * picture. The browser resizes the picture to a small square JPEG first and
 * sends it as a data URL, which keeps uploads well under the size limit.
 */
export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const student = await getStudent();
  if (!student) redirect("/academy/login/?next=/academy/profile/");

  const name = String(form.get("name") || "").trim().slice(0, 80);
  if (!name) return { error: "Please enter your name." };

  const metadata: Record<string, unknown> = { ...student.user_metadata, full_name: name };
  const db = createAdminClient();

  const avatar = String(form.get("avatar") || "");
  if (avatar) {
    const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(avatar);
    const bytes = match ? Buffer.from(match[1], "base64") : null;
    if (!bytes || bytes.length > 512 * 1024) return { error: "That picture couldn't be used. Please try a different one." };

    const folder = student.id;
    const path = `${folder}/${Date.now()}.jpg`;
    const { error } = await db.storage.from(AVATAR_BUCKET).upload(path, bytes, { contentType: "image/jpeg" });
    if (error) return { error: "Your picture couldn't be uploaded. Please try again." };

    // Tidy up older pictures so only the current one is kept.
    const { data: old } = await db.storage.from(AVATAR_BUCKET).list(folder);
    const stale = (old || []).map((file) => `${folder}/${file.name}`).filter((p) => p !== path);
    if (stale.length) await db.storage.from(AVATAR_BUCKET).remove(stale);

    metadata.avatar_url = db.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  if (form.get("removeAvatar") === "1" && !avatar) {
    const { data: old } = await db.storage.from(AVATAR_BUCKET).list(student.id);
    if (old?.length) await db.storage.from(AVATAR_BUCKET).remove(old.map((file) => `${student.id}/${file.name}`));
    metadata.avatar_url = null;
  }

  const { error } = await db.auth.admin.updateUserById(student.id, { user_metadata: metadata });
  if (error) return { error: "Your profile couldn't be saved. Please try again." };
  revalidatePath("/academy/", "layout");
  return { message: "Profile saved." };
}
