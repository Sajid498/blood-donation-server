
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
import fundingRoutes from "./routes/funding";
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

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());

if (env.nodeEnv !== "test") {
  app.use(morgan("dev"));
}

// Health check remains available for deployment monitoring.
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "lifeline-api",
  });
});

// General API protection.
app.use("/api", apiLimiter);

// Authentication.
app.use("/api/auth", authLimiter, authRoutes);

// Application routes.
app.use("/api/users", userRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/funding", fundingRoutes);

// Additional protection for resource-intensive/public endpoints.
app.use("/api/funding", fundingRoutes);
app.use("/api/chatbot", chatbotLimiter, chatbotRoutes);
app.use("/api/contact", contactLimiter, contactRoutes);

// 404 and centralized error handling.
app.use(notFound);
app.use(errorHandler);

export default app;
