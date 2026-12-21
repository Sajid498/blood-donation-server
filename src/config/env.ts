
import dotenv from "dotenv";

dotenv.config();

const required = [
  "MONGODB_URI",
  "JWT_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
] as const;

for (const key of required) {
  if (!process.env[key]?.trim()) {
    throw new Error(`${key} is required in environment variables.`);
  }
}

const jwtSecret = process.env.JWT_SECRET!;

if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters.");
}

const stripeSecretKey = process.env.STRIPE_SECRET_KEY!.trim();
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET!.trim();

if (!stripeSecretKey.startsWith("sk_test_")) {
  throw new Error("STRIPE_SECRET_KEY must be a Stripe Test Mode secret key.");
}

if (!stripeWebhookSecret.startsWith("whsec_")) {
  throw new Error("STRIPE_WEBHOOK_SECRET is invalid.");
}

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || undefined;
const geminiModel =
  process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid port number.");
}

const nodeEnv = process.env.NODE_ENV || "development";

if (!["development", "production", "test"].includes(nodeEnv)) {
  throw new Error("NODE_ENV must be development, production, or test.");
}

const cookieSameSite = process.env.COOKIE_SAME_SITE || "lax";

if (!["lax", "none", "strict"].includes(cookieSameSite)) {
  throw new Error("COOKIE_SAME_SITE must be lax, none, or strict.");
}

const cookieSecure =
  process.env.COOKIE_SECURE === "true" || nodeEnv === "production";

if (nodeEnv === "production" && cookieSameSite === "none" && !cookieSecure) {
  throw new Error("SameSite=None cookies require secure cookies.");
}

const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

const clientOrigins = clientUrl.split(",").map((origin) => {
  const trimmed = origin.trim();

  try {
    const parsed = new URL(trimmed);

    if (nodeEnv === "production" && parsed.protocol !== "https:") {
      throw new Error("Production client origins must use HTTPS.");
    }

    return parsed.origin;
  } catch {
    throw new Error(`Invalid CLIENT_URL origin: ${trimmed}`);
  }
});

const frontendUrl = (
  process.env.FRONTEND_URL || clientOrigins[0]
).replace(/\/+$/, "");

try {
  const parsedFrontendUrl = new URL(frontendUrl);

  if (
    nodeEnv === "production" &&
    parsedFrontendUrl.protocol !== "https:"
  ) {
    throw new Error("Production FRONTEND_URL must use HTTPS.");
  }
} catch {
  throw new Error("FRONTEND_URL must be a valid URL.");
}

export const env = {
  port,
  clientUrl: clientOrigins.join(","),
  frontendUrl,
  mongoUri: process.env.MONGODB_URI!,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  cookieSameSite: cookieSameSite as "lax" | "none" | "strict",
  cookieSecure,
  nodeEnv,
  stripeSecretKey,
  stripeWebhookSecret,
  geminiApiKey,
  geminiModel,
};
