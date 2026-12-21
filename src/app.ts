
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import { env } from "./config/env";

import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import donationRoutes from "./routes/donations";
import dashboardRoutes from "./routes/dashboard";
import fundingRoutes, { stripeWebhookHandler } from "./routes/funding";
import chatbotRoutes from "./routes/chatbot";
import contactRoutes from "./routes/contact";

import { notFound, errorHandler } from "./middleware/error";

const app = express();

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many requests. Please try again later.",
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again later.",
  },
});

const chatbotLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many chatbot requests. Please try again shortly.",
  },
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many messages submitted. Please try again later.",
  },
});

app.set("trust proxy", 1);

app.use(helmet());
app.use(compression());

app.use(
  cors({
    origin: env.clientUrl.split(",").map((origin) => origin.trim()),
    credentials: true,
  })
);

// Stripe needs the untouched request body for signature verification.
// This route MUST remain before express.json().
app.post(
  "/api/funding/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookHandler
);

// Normal API request parsers.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());

if (env.nodeEnv !== "test") {
  app.use(morgan("dev"));
}

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "lifeline-api",
  });
});

app.use("/api", apiLimiter);

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/funding", fundingRoutes);
app.use("/api/chatbot", chatbotLimiter, chatbotRoutes);
app.use("/api/contact", contactLimiter, contactRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
