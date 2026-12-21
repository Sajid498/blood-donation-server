
import dotenv from "dotenv";

dotenv.config();

const required = ["MONGODB_URI", "JWT_SECRET"] as const;

for (const key of required) {
  if (!process.env[key]?.trim()) {
    throw new Error(`${key} is required in environment variables.`);
  }
}

const jwtSecret = process.env.JWT_SECRET!;

if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters.");
}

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

    if (
      nodeEnv === "production" &&
      parsed.protocol !== "https:"
    ) {
      throw new Error("Production client origins must use HTTPS.");
    }

    return parsed.origin;
  } catch {
    throw new Error(`Invalid CLIENT_URL origin: ${trimmed}`);
  }
});

export const env = {
  port,
  clientUrl: clientOrigins.join(","),
  mongoUri: process.env.MONGODB_URI!,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  cookieSameSite: cookieSameSite as "lax" | "none" | "strict",
  cookieSecure,
  nodeEnv,
};
