import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";

let client: Stripe | null = null;

export function stripeConfigured() {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

/** The student's Stripe customer, created on their first checkout. */
export async function getOrCreateCustomer(userId: string, email: string | undefined) {
  const db = createAdminClient();
  const { data } = await db
    .from("academy_customers")
    .select("stripe_customer_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (data?.stripe_customer_id) return data.stripe_customer_id as string;

  const customer = await getStripe().customers.create({
    email,
    metadata: { academy_user_id: userId },
  });
  await db.from("academy_customers").insert({ user_id: userId, stripe_customer_id: customer.id });
  return customer.id;
}

async function userIdForCustomer(customerId: string) {
  const { data } = await createAdminClient()
    .from("academy_customers")
    .select("user_id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return (data?.user_id as string | undefined) || null;
}

/** Copies a Stripe subscription's state into academy_subscriptions. */
export async function saveSubscription(subscription: Stripe.Subscription) {
  const customerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const userId = subscription.metadata?.academy_user_id || (await userIdForCustomer(customerId));
  if (!userId) return;

  // The billing period lives on the subscription items in current API versions.
  const periodEnd = subscription.items.data[0]?.current_period_end;
  await createAdminClient()
    .from("academy_subscriptions")
    .upsert({
      stripe_subscription_id: subscription.id,
      user_id: userId,
      stripe_customer_id: customerId,
      status: subscription.status,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: subscription.cancel_at_period_end,
      updated_at: new Date().toISOString(),
    });
}

/**
 * Records what a completed checkout paid for. Called by the Stripe webhook and
 * again from the success page, so it has to be safe to run twice.
 */
export async function fulfilCheckout(session: Stripe.Checkout.Session) {
  const userId = session.metadata?.academy_user_id;
  if (!userId) return;

  if (session.mode === "payment" && session.payment_status === "paid") {
    const courseSlug = session.metadata?.course_slug;
    // A bundle lists its courses (the ones the student didn't already own) in metadata.
    const bundleCourses = (session.metadata?.bundle_courses || "").split(",").filter(Boolean);
    const slugs = courseSlug ? [courseSlug] : bundleCourses;
    if (!slugs.length) return;
    const share = session.amount_total != null ? Math.round(session.amount_total / slugs.length) : null;
    await createAdminClient()
      .from("academy_purchases")
      .upsert(
        slugs.map((slug) => ({
          user_id: userId,
          course_slug: slug,
          // The session id is unique per row, so bundle rows add the course to it.
          stripe_checkout_session_id: courseSlug ? session.id : `${session.id}:${slug}`,
          amount_pence: courseSlug ? session.amount_total : share,
          currency: session.currency || "gbp",
        })),
        { onConflict: "user_id,course_slug", ignoreDuplicates: true },
      );
  }

  if (session.mode === "subscription" && session.subscription) {
    const subscription =
      typeof session.subscription === "string"
        ? await getStripe().subscriptions.retrieve(session.subscription)
        : session.subscription;
    await saveSubscription(subscription);
  }
}
