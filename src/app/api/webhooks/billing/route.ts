import { NextResponse } from "next/server";
import Stripe from "stripe";
import { PLANS, type PlanId } from "@/lib/billing/plans";
import { getRepository } from "@/lib/db/repository";

function mapPriceIdToPlan(priceId: string | undefined): PlanId {
  if (!priceId) return "free";
  if (priceId === process.env.STRIPE_PRICE_ID_TEAM) return "team";
  if (priceId === process.env.STRIPE_PRICE_ID_INDIE) return "indie";
  return "free";
}

function resolveCustomerId(
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null
): string | null {
  if (!customer) return null;
  return typeof customer === "string" ? customer : customer.id;
}

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!secretKey || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook environment variables are not configured." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  const stripe = new Stripe(secretKey);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Webhook signature verification failed: ${error.message}`
            : "Webhook signature verification failed.",
      },
      { status: 400 }
    );
  }

  const repo = getRepository();

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = resolveCustomerId(subscription.customer);
      if (!customerId) break;

      const isActive =
        subscription.status === "active" || subscription.status === "trialing";
      const priceId = subscription.items.data[0]?.price?.id;
      const nextPlan: PlanId = isActive ? mapPriceIdToPlan(priceId) : "free";

      await repo.syncOrganizationPlanByCustomer({
        billingCustomerId: customerId,
        billingSubscriptionId: subscription.id,
        plan: nextPlan,
        retentionDays: PLANS[nextPlan].retentionDays,
      });
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = resolveCustomerId(subscription.customer);
      if (!customerId) break;

      await repo.syncOrganizationPlanByCustomer({
        billingCustomerId: customerId,
        billingSubscriptionId: null,
        plan: "free",
        retentionDays: PLANS.free.retentionDays,
      });
      break;
    }

    default:
      break;
  }

  return NextResponse.json({ received: true, type: event.type });
}
