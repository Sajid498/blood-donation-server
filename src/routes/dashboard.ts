
import { Router } from "express";

import { requireAuth, allowRoles } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { User } from "../models/User";
import { Donation } from "../models/Donation";
import { Fund } from "../models/Fund";

const router = Router();

router.get(
  "/stats",
  requireAuth,
  allowRoles("admin", "volunteer"),
  asyncHandler(async (_req, res) => {
    const sevenDaysAgo = new Date(
      Date.now() - 6 * 24 * 60 * 60 * 1000
    );

    const [
      totalUsers,
      totalRequests,
      funds,
      daily,
    ] = await Promise.all([
      User.countDocuments({ role: "donor" }),

      Donation.countDocuments(),

      Fund.aggregate([
        {
          $match: {
            paymentStatus: "paid",
          },
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: "$amount",
            },
          },
        },
      ]),

      Donation.aggregate([
        {
          $match: {
            createdAt: {
              $gte: sevenDaysAgo,
            },
          },
        },
        {
          $group: {
            _id: {
              $dayOfWeek: "$createdAt",
            },
            count: {
              $sum: 1,
            },
          },
        },
      ]),
    ]);

    // MongoDB dayOfWeek: Sunday = 1, Monday = 2, ..., Saturday = 7.
    // Convert to Monday-first order for the dashboard.
    const dailyRequests = Array<number>(7).fill(0);

    for (const item of daily) {
      const index = (item._id + 5) % 7;
      dailyRequests[index] = item.count;
    }

    res.json({
      totalUsers,
      totalRequests,
      totalFunding: funds[0]?.total ?? 0,
      dailyRequests,
    });
  })
);

export default router;
