
import { randomUUID } from "crypto";
import { Router, Request, Response } from "express";
import Stripe from "stripe";

import { env } from "../config/env";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { Fund } from "../models/Fund";
import { AppError } from "../utils/errors";

const router = Router();

const stripe = new Stripe(env.stripeSecretKey);

const MIN_AMOUNT = 100;
const MAX_AMOUNT = 100000;

function getPaymentIntentId(
  paymentIntent: string | Stripe.PaymentIntent | null
): string | undefined {
  if (!paymentIntent) return undefined;

  return typeof paymentIntent === "string"
    ? paymentIntent
    : paymentIntent.id;
}

// Authenticated funding history.
router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const funds = await Fund.find({
      user: req.user!._id,
      paymentStatus: "paid",
    })
      .sort({ createdAt: -1 })
      .limit(300);

    res.json({ funds });
  })
);

// Start a Stripe Checkout Session.
router.post(
  "/checkout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const amount = Number(req.body?.amount);

    if (
      !Number.isInteger(amount) ||
      amount < MIN_AMOUNT ||
      amount > MAX_AMOUNT
    ) {
      throw new AppError(
        400,
        `Funding amount must be a whole number between BDT ${MIN_AMOUNT} and BDT ${MAX_AMOUNT}.`
      );
    }

    const tranId = `LIFE-${randomUUID()}`;

    const fund = await Fund.create({
      user: req.user!._id,
      name: req.user!.name,
      amount,
      currency: "BDT",
      tranId,
      paymentStatus: "pending",
    });

    try {
      const session = await stripe.checkout.sessions.create(
        {
          mode: "payment",

          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "bdt",
                unit_amount: Math.round(amount * 100),
                product_data: {
                  name: "Lifeline Community Contribution",
                  description: "Support blood donation awareness and coordination.",
                },
              },
            },
          ],

          customer_email: req.user!.email,

          client_reference_id: String(fund._id),

          metadata: {
            fundId: String(fund._id),
            userId: String(req.user!._id),
            tranId,
          },

          payment_intent_data: {
            metadata: {
              fundId: String(fund._id),
              userId: String(req.user!._id),
              tranId,
            },
          },

          success_url:
            `${env.frontendUrl}/funding?payment=success&session_id={CHECKOUT_SESSION_ID}`,

          cancel_url:
            `${env.frontendUrl}/funding?payment=cancelled`,
        },
        {
          idempotencyKey: tranId,
        }
      );

      if (!session.url) {
        throw new Error("Stripe did not return a Checkout URL.");
      }

      await Fund.findByIdAndUpdate(fund._id, {
        $set: {
          stripeSessionId: session.id,
        },
      });

      res.json({ url: session.url });
    } catch (error) {
      await Fund.findOneAndUpdate(
        {
          _id: fund._id,
          paymentStatus: "pending",
        },
        {
          $set: {
            paymentStatus: "failed",
          },
        }
      );

      console.error("Stripe Checkout creation failed:", error);

      throw new AppError(
        502,
        "Unable to start the payment session. Please try again."
      );
    }
  })
);

// Stripe webhook. This handler must receive the original raw request body.
export async function stripeWebhookHandler(
  req: Request,
  res: Response
): Promise<void> {
  const signature = req.headers["stripe-signature"];

  if (typeof signature !== "string") {
    res.status(400).json({ message: "Missing Stripe signature." });
    return;
  }

  if (!Buffer.isBuffer(req.body)) {
    res.status(400).json({ message: "Invalid webhook request body." });
    return;
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      env.stripeWebhookSecret
    );
  } catch (error) {
    console.error(
      "Stripe webhook signature verification failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    res.status(400).json({ message: "Invalid Stripe webhook signature." });
    return;
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;

      if (session.payment_status !== "paid") {
        res.status(200).json({ received: true });
        return;
      }

      const fundId = session.metadata?.fundId;
      const tranId = session.metadata?.tranId;

      if (
        !fundId ||
        !tranId ||
        session.currency !== "bdt" ||
        !Number.isInteger(session.amount_total)
      ) {
        res.status(400).json({ message: "Invalid payment metadata." });
        return;
      }

      const fund = await Fund.findOne({
        _id: fundId,
        tranId,
        stripeSessionId: session.id,
      });

      if (!fund) {
        console.error("Stripe payment has no matching funding record:", session.id);
        res.status(400).json({ message: "Funding record not found." });
        return;
      }

      const expectedAmount = Math.round(fund.amount * 100);

      if (session.amount_total !== expectedAmount) {
        console.error("Stripe payment amount mismatch:", session.id);
        res.status(400).json({ message: "Payment amount mismatch." });
        return;
      }

      if (fund.paymentStatus !== "paid") {
        await Fund.findOneAndUpdate(
          {
            _id: fund._id,
            paymentStatus: "pending",
          },
          {
            $set: {
              paymentStatus: "paid",
              stripePaymentIntentId:
                getPaymentIntentId(session.payment_intent),
            },
          }
        );
      }
    }

    if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;

      await Fund.findOneAndUpdate(
        {
          stripeSessionId: session.id,
          paymentStatus: "pending",
        },
        {
          $set: {
            paymentStatus: "cancelled",
          },
        }
      );
    }

    if (event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;

      await Fund.findOneAndUpdate(
        {
          stripeSessionId: session.id,
          paymentStatus: "pending",
        },
        {
          $set: {
            paymentStatus: "failed",
          },
        }
      );
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing failed:", error);

    // A non-2xx response allows Stripe to retry delivery.
    res.status(500).json({ message: "Webhook processing failed." });
  }
}

export default router;
