
import { Router } from "express";
import { z } from "zod";

import { Contact } from "../models/Contact";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/errors";

const router = Router();

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters.")
    .max(80, "Name cannot exceed 80 characters."),

  email: z
    .string()
    .trim()
    .email("Please provide a valid email address.")
    .max(254)
    .transform((email) => email.toLowerCase()),

  message: z
    .string()
    .trim()
    .min(5, "Message must contain at least 5 characters.")
    .max(3000, "Message cannot exceed 3,000 characters."),
});

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = contactSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(
        400,
        "Please provide a valid name, email and message."
      );
    }

    await Contact.create(parsed.data);

    res.status(201).json({
      message: "Your message has been received.",
    });
  })
);

export default router;
