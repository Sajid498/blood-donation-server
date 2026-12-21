
import { Router } from "express";
import { z } from "zod";
import { Donation } from "../models/Donation";
import { requireAuth, allowRoles } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/errors";

const router = Router();

const groups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

const createSchema = z.object({
  recipientName: z.string().min(2).max(100),
  recipientDistrict: z.string().min(2),
  recipientUpazila: z.string().min(2),
  hospitalName: z.string().min(2),
  fullAddress: z.string().min(4),
  bloodGroup: z.enum(groups),
  donationDate: z.string().min(8),
  donationTime: z.string().min(3),
  requestMessage: z.string().min(5).max(1500),
});

// Public users can see pending requests only.
router.get(
  "/public",
  asyncHandler(async (_req, res) => {
    const requests = await Donation.find({ status: "pending" })
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ requests });
  })
);

// Retrieve the authenticated user's own requests.
router.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 0, 100);

    let query = Donation.find({ requester: req.user!._id }).sort({
      createdAt: -1,
    });

    if (limit > 0) {
      query = query.limit(limit);
    }

    res.json({ requests: await query });
  })
);

// Admin and volunteer can view all donation requests.
router.get(
  "/",
  requireAuth,
  allowRoles("admin", "volunteer"),
  asyncHandler(async (_req, res) => {
    const requests = await Donation.find()
      .sort({ createdAt: -1 })
      .limit(500);

    res.json({ requests });
  })
);

// Donors can create donation requests.
router.post(
  "/",
  requireAuth,
  allowRoles("donor"),
  asyncHandler(async (req, res) => {
    const parsed = createSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0].message);
    }

    const request = await Donation.create({
      ...parsed.data,
      donationDate: new Date(parsed.data.donationDate),
      requester: req.user!._id,
      requesterName: req.user!.name,
      requesterEmail: req.user!.email,
      status: "pending",
    });

    res.status(201).json({ request });
  })
);

// Authenticated users can view permitted request details.
router.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await Donation.findById(req.params.id);

    if (!request) {
      throw new AppError(404, "Donation request not found.");
    }

    if (
      req.user!.role === "donor" &&
      String(request.requester) !== String(req.user!._id) &&
      request.status !== "pending"
    ) {
      throw new AppError(403, "You cannot view this request.");
    }

    res.json({ request });
  })
);

// Only donors can claim another donor's pending request.
router.post(
  "/:id/claim",
  requireAuth,
  allowRoles("donor"),
  asyncHandler(async (req, res) => {
    const request = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: "pending",
        requester: { $ne: req.user!._id },
      },
      {
        status: "inprogress",
        donor: req.user!._id,
        donorName: req.user!.name,
        donorEmail: req.user!.email,
      },
      { new: true }
    );

    if (!request) {
      throw new AppError(
        409,
        "This request is no longer available or you created it."
      );
    }

    res.json({ request });
  })
);

// Request owners and admins can edit pending requests.
router.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = createSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0].message);
    }

    const request = await Donation.findById(req.params.id);

    if (!request) {
      throw new AppError(404, "Donation request not found.");
    }

    const canManage =
      req.user!.role === "admin" ||
      String(request.requester) === String(req.user!._id);

    if (!canManage || req.user!.role === "volunteer") {
      throw new AppError(403, "You cannot edit this request.");
    }

    if (request.status !== "pending") {
      throw new AppError(400, "Only pending requests can be edited.");
    }

    Object.assign(request, parsed.data, {
      donationDate: new Date(parsed.data.donationDate),
    });

    await request.save();

    res.json({ request });
  })
);

// Owners, admins, and volunteers can update in-progress requests.
router.patch(
  "/:id/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const statusSchema = z.object({
      status: z.enum(["done", "canceled"]),
    });

    const parsed = statusSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(400, "Only done or canceled status is allowed.");
    }

    const request = await Donation.findById(req.params.id);

    if (!request) {
      throw new AppError(404, "Donation request not found.");
    }

    const isOwner =
      String(request.requester) === String(req.user!._id);

    const isStaff = ["admin", "volunteer"].includes(req.user!.role);

    if (!isOwner && !isStaff) {
      throw new AppError(403, "You cannot update this request.");
    }

    if (request.status !== "inprogress") {
      throw new AppError(
        400,
        "Only in-progress requests can be completed or canceled."
      );
    }

    request.status = parsed.data.status;

    await request.save();

    res.json({ request });
  })
);

// Owners and admins can delete pending requests.
router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await Donation.findById(req.params.id);

    if (!request) {
      throw new AppError(404, "Donation request not found.");
    }

    if (
      req.user!.role !== "admin" &&
      String(request.requester) !== String(req.user!._id)
    ) {
      throw new AppError(403, "You cannot delete this request.");
    }

    if (req.user!.role === "volunteer") {
      throw new AppError(403, "Volunteers cannot delete requests.");
    }

    if (request.status !== "pending") {
      throw new AppError(400, "Only pending requests can be deleted.");
    }

    await request.deleteOne();

    res.json({ message: "Request deleted." });
  })
);

export default router;
