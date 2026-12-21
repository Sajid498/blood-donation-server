
import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";

import { User } from "../models/User";
import { env } from "../config/env";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/errors";

const router = Router();

const bloodGroups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

const registerSchema = z.object({
  name: z.string().trim().min(2).max(90),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  avatar: z.string().trim().url().optional().or(z.literal("")),
  bloodGroup: z.enum(bloodGroups),
  district: z.string().trim().min(2).max(100),
  upazila: z.string().trim().min(2).max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

function safeUser(user: {
  _id: unknown;
  name: string;
  email: string;
  avatar?: string;
  bloodGroup: string;
  district: string;
  upazila: string;
  role: string;
  status: string;
}) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    bloodGroup: user.bloodGroup,
    district: user.district,
    upazila: user.upazila,
    role: user.role,
    status: user.status,
  };
}

function setCookie(res: Response, userId: string): void {
  const expiresIn = env.jwtExpiresIn as SignOptions["expiresIn"];

  const token = jwt.sign(
    { id: userId },
    env.jwtSecret,
    { expiresIn }
  );

  res.cookie("lifeline_token", token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0].message);
    }

    const data = parsed.data;
    const email = data.email.toLowerCase();

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      throw new AppError(
        409,
        "An account with this email already exists."
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await User.create({
      ...data,
      email,
      passwordHash,
      role: "donor",
      status: "active",
    });

    res.status(201).json({
      message: "Account created.",
      user: safeUser(user),
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(400, "Enter a valid email and password.");
    }

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    const user = await User.findOne({ email }).select("+passwordHash");

    if (
      !user ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      throw new AppError(401, "Invalid email or password.");
    }

    if (user.status === "blocked") {
      throw new AppError(
        403,
        "Your account is blocked. Contact an administrator."
      );
    }

    setCookie(res, String(user._id));

    res.json({
      message: "Logged in.",
      user: safeUser(user),
    });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({
      user: safeUser(req.user!),
    });
  })
);

router.post("/logout", (_req, res) => {
  res.clearCookie("lifeline_token", {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
  });

  res.json({
    message: "Logged out.",
  });
});

export default router;
