import type Stripe from "stripe";
import { fulfilCheckout, getStripe, saveSubscription } from "@/lib/academy/stripe";

// Stripe calls this after a payment and whenever a membership changes
// (renewed, cancelled, card failed). Add the endpoint in Stripe under
// Developers > Webhooks: https://mm-digi.co.uk/api/academy/stripe-webhook/
// with the events checkout.session.completed and customer.subscription.*,
// then put its signing secret in STRIPE_WEBHOOK_SECRET.
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Webhook not configured", { status: 400 });

  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfilCheckout(event.data.object);
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await saveSubscription(event.data.object);
      break;
  }
  return Response.json({ received: true });
}
