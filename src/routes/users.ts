
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import { User } from "../models/User";
import { requireAuth, allowRoles } from "../middleware/auth";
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

const searchSchema = z.object({
  bloodGroup: z.enum(bloodGroups),
  district: z.string().trim().min(2).max(100),
  upazila: z.string().trim().min(2).max(100),
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(90),
  avatar: z
    .string()
    .trim()
    .url()
    .refine((value) => value.startsWith("https://"), {
      message: "Avatar must use a secure HTTPS URL.",
    })
    .optional()
    .or(z.literal("")),
  bloodGroup: z.enum(bloodGroups),
  district: z.string().trim().min(2).max(100),
  upazila: z.string().trim().min(2).max(100),
});

const userUpdateSchema = z
  .object({
    status: z.enum(["active", "blocked"]).optional(),
    role: z.enum(["donor", "volunteer", "admin"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one update field is required.",
  });

const validateUserId = (id: string | string[]): Types.ObjectId => {
  if (typeof id !== "string" || !Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid user ID.");
  }

  return new Types.ObjectId(id);
};

// Public search returns active donors only.
router.get(
  "/search",
  asyncHandler(async (req, res) => {
    const parsed = searchSchema.safeParse(req.query);

    if (!parsed.success) {
      throw new AppError(
        400,
        "Provide a valid blood group, district and upazila."
      );
    }

    const { bloodGroup, district, upazila } = parsed.data;

    const donors = await User.find({
      role: "donor",
      status: "active",
      bloodGroup,
      district,
      upazila,
    })
      .select("name avatar bloodGroup district upazila")
      .limit(100)
      .lean();

    res.json({ donors });
  })
);

// Only admins can view all users.
router.get(
  "/",
  requireAuth,
  allowRoles("admin"),
  asyncHandler(async (_req, res) => {
    const users = await User.find()
      .select("-passwordHash")
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    res.json({ users });
  })
);

// Authenticated users can update their own profile.
router.patch(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = profileSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0].message);
    }

    const user = await User.findByIdAndUpdate(
      req.user!._id,
      { $set: parsed.data },
      {
        new: true,
        runValidators: true,
      }
    ).select("-passwordHash");

    if (!user) {
      throw new AppError(404, "User not found.");
    }

    res.json({ user });
  })
);

// Only admins can change another user's role or account status.
router.patch(
  "/:id",
  requireAuth,
  allowRoles("admin"),
  asyncHandler(async (req, res) => {
    const userId = validateUserId(req.params.id);

    const parsed = userUpdateSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(400, "Provide a valid role or status.");
    }

    if (userId.equals(req.user!._id)) {
      throw new AppError(
        400,
        "You cannot change your own role or status."
      );
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: parsed.data },
      {
        new: true,
        runValidators: true,
      }
    ).select("-passwordHash");

    if (!user) {
      throw new AppError(404, "User not found.");
    }

    res.json({ user });
  })
);

export default router;
