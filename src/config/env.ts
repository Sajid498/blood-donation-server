import dotenv from "dotenv";
dotenv.config();
const required = ["MONGODB_URI","JWT_SECRET"] as const;
for (const key of required) if (!process.env[key]) throw new Error(`${key} is required in environment variables`);
if ((process.env.JWT_SECRET || "").length < 32) throw new Error("JWT_SECRET must be at least 32 characters.");
export const env = {
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  mongoUri: process.env.MONGODB_URI!,
  jwtSecret: process.env.JWT_SECRET!,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  cookieSameSite: (process.env.COOKIE_SAME_SITE || "lax") as "lax"|"none"|"strict",
  cookieSecure: process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production",
  nodeEnv: process.env.NODE_ENV || "development"
};
