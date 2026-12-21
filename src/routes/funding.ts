
import { randomUUID } from "crypto";
import { Router, Request, Response } from "express";

import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { Fund } from "../models/Fund";
import { AppError } from "../utils/errors";

const router = Router();

type SSLValidationResponse = {
  status?: string;
  tran_id?: string;
  amount?: string | number;
  currency?: string;
  currency_type?: string;
};

type SSLSessionResponse = {
  status?: string;
  GatewayPageURL?: string;
  failedreason?: string;
};

type CallbackStatus = "success" | "fail" | "cancel" | "ipn";

function gateway(): string {
  return process.env.SSL_IS_LIVE === "true"
    ? "https://securepay.sslcommerz.com"
    : "https://sandbox.sslcommerz.com";
}

function getString(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function getCallbackValue(
  req: Request,
  key: string
): string {
  const body =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : {};

  const queryValue = req.query[key];

  return getString(body[key] ?? queryValue);
}

async function validateTransaction(
  valId: string,
  tranId: string,
  expectedAmount: number
): Promise<void> {
  const storeId = process.env.SSL_STORE_ID;
  const storePassword = process.env.SSL_STORE_PASSWORD;

  if (!storeId || !storePassword) {
    throw new AppError(503, "SSLCommerz is not configured.");
  }

  const url = new URL(
    "/validator/api/validationserverAPI.php",
    gateway()
  );

  url.searchParams.set("val_id", valId);
  url.searchParams.set("store_id", storeId);
  url.searchParams.set("store_passwd", storePassword);
  url.searchParams.set("format", "json");

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new AppError(
      502,
      "Could not validate payment with SSLCommerz."
    );
  }

  const data = (await response.json()) as SSLValidationResponse;

  if (data.status !== "VALID" && data.status !== "VALIDATED") {
    throw new AppError(400, "Payment has not been validated.");
  }

  const receivedAmount = Number(data.amount);

  if (
    data.tran_id !== tranId ||
    !Number.isFinite(receivedAmount) ||
    Math.abs(receivedAmount - expectedAmount) > 0.01 ||
   data.currency !== "BDT" ||
data.currency_type !== "BDT"
  ) {
    throw new AppError(
      400,
      "Payment validation details do not match."
    );
  }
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

// Start an SSLCommerz checkout session.
router.post(
  "/checkout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const amount = Number(req.body?.amount);
    const phone = String(req.body?.phone || "").trim();

    if (
      !Number.isFinite(amount) ||
      amount < 100 ||
      amount > 100000 ||
      Math.round(amount * 100) !== amount * 100
    ) {
      throw new AppError(
        400,
        "Funding amount must be between BDT 100 and BDT 100,000, with up to two decimal places."
      );
    }

    if (!/^01[3-9]\d{8}$/.test(phone)) {
      throw new AppError(
        400,
        "Enter a valid 11-digit Bangladesh mobile number."
      );
    }

    const storeId = process.env.SSL_STORE_ID;
    const storePassword = process.env.SSL_STORE_PASSWORD;

    if (!storeId || !storePassword) {
      throw new AppError(
        503,
        "SSLCommerz is not configured. Add your sandbox credentials to the server environment."
      );
    }

    const tranId = `LIFE-${randomUUID()}`;

    const apiBase = (
      process.env.PUBLIC_API_URL ||
      `http://localhost:${process.env.PORT || 5000}`
    ).replace(/\/+$/, "");

    const front = (
      process.env.FRONTEND_URL ||
      "http://localhost:3000"
    ).replace(/\/+$/, "");

    await Fund.create({
      user: req.user!._id,
      name: req.user!.name,
      amount,
      currency: "BDT",
      tranId,
      paymentStatus: "pending",
    });

    const params = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePassword,
      total_amount: amount.toFixed(2),
      currency: "BDT",
      tran_id: tranId,

      success_url: `${apiBase}/api/funding/success`,
      fail_url: `${apiBase}/api/funding/fail`,
      cancel_url: `${apiBase}/api/funding/cancel`,
      ipn_url: `${apiBase}/api/funding/ipn`,

      shipping_method: "NO",
      product_name: "Lifeline community contribution",
      product_category: "Donation",
      product_profile: "non-physical-goods",

      cus_name: req.user!.name,
      cus_email: req.user!.email,
      cus_add1: `${req.user!.upazila}, ${req.user!.district}`,
      cus_city: req.user!.district,
      cus_state: req.user!.district,
      cus_country: "Bangladesh",
      cus_phone: phone,

      value_a: String(req.user!._id),
      value_b: front,
    });

    try {
      const response = await fetch(
        `${gateway()}/gwprocess/v4/api.php`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params,
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!response.ok) {
        throw new Error("SSLCommerz session request failed.");
      }

      const data = (await response.json()) as SSLSessionResponse;

      if (
        data.status !== "SUCCESS" ||
        !data.GatewayPageURL ||
        !data.GatewayPageURL.startsWith("https://")
      ) {
        throw new Error(
          data.failedreason ||
            "SSLCommerz could not start the payment session."
        );
      }

      res.json({ url: data.GatewayPageURL });
    } catch (error) {
      await Fund.findOneAndUpdate(
        {
          tranId,
          paymentStatus: "pending",
        },
        {
          $set: {
            paymentStatus: "failed",
          },
        }
      );

      console.error("SSLCommerz checkout error:", error);

      throw new AppError(
        502,
        "Unable to start the payment session. Please try again."
      );
    }
  })
);

// Handle SSLCommerz callbacks safely.
async function callback(
  req: Request,
  res: Response,
  status: CallbackStatus
): Promise<void> {
  const tranId = getCallbackValue(req, "tran_id");

  const front = (
    process.env.FRONTEND_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  if (!tranId) {
    res.redirect(`${front}/funding?payment=not-found`);
    return;
  }

  const fund = await Fund.findOne({ tranId });

  if (!fund) {
    res.redirect(`${front}/funding?payment=not-found`);
    return;
  }

  // Never allow a failed or cancelled callback to overwrite
  // an already paid transaction.
  if (fund.paymentStatus === "paid") {
    if (status === "success" || status === "ipn") {
      if (status === "ipn") {
        res.status(200).send("Payment already validated.");
      } else {
        res.redirect(`${front}/funding?payment=success`);
      }
      return;
    }

    res.redirect(`${front}/funding?payment=success`);
    return;
  }

  if (status === "success" || status === "ipn") {
    try {
      const valId = getCallbackValue(req, "val_id");

      if (!valId) {
        throw new Error("Missing SSLCommerz validation ID.");
      }

      await validateTransaction(
        valId,
        tranId,
        fund.amount
      );

      // Atomic state transition: only pending payments
      // can become paid. Repeated callbacks cannot overwrite
      // the transaction or process it twice.
      const updatedFund = await Fund.findOneAndUpdate(
        {
          _id: fund._id,
          paymentStatus: "pending",
        },
        {
          $set: {
            paymentStatus: "paid",
          },
        },
        {
          new: true,
        }
      );

      if (!updatedFund) {
        const latestFund = await Fund.findById(fund._id);

        if (latestFund?.paymentStatus !== "paid") {
          throw new Error(
            "Payment status could not be updated."
          );
        }
      }

      if (status === "ipn") {
        res.status(200).send("IPN validated.");
        return;
      }

      res.redirect(`${front}/funding?payment=success`);
      return;
    } catch (error) {
      console.error(
        "SSLCommerz payment validation failed:",
        error
      );

      if (status === "ipn") {
        res.status(400).send("Payment validation failed.");
        return;
      }

      res.redirect(`${front}/funding?payment=failed`);
      return;
    }
  }

  // Fail/cancel callbacks only affect pending transactions.
  const finalStatus =
    status === "fail" ? "failed" : "cancelled";

  await Fund.findOneAndUpdate(
    {
      _id: fund._id,
      paymentStatus: "pending",
    },
    {
      $set: {
        paymentStatus: finalStatus,
      },
    }
  );

  res.redirect(
    `${front}/funding?payment=${
      status === "fail" ? "failed" : "cancelled"
    }`
  );
}

// SSLCommerz sends payment callbacks using POST.
router.post(
  "/success",
  asyncHandler(async (req, res) => {
    await callback(req, res, "success");
  })
);

router.post(
  "/fail",
  asyncHandler(async (req, res) => {
    await callback(req, res, "fail");
  })
);

router.post(
  "/cancel",
  asyncHandler(async (req, res) => {
    await callback(req, res, "cancel");
  })
);

router.post(
  "/ipn",
  asyncHandler(async (req, res) => {
    await callback(req, res, "ipn");
  })
);

export default router;
