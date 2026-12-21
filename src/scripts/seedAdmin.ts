
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import { connectDB } from "../config/db";
import { User } from "../models/User";

async function main(): Promise<void> {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const name = (process.env.ADMIN_NAME || "Project Administrator").trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please configure a valid ADMIN_EMAIL.");
  }

  if (password.length < 12) {
    throw new Error(
      "ADMIN_PASSWORD must contain at least 12 characters."
    );
  }

  if (name.length < 2 || name.length > 80) {
    throw new Error("ADMIN_NAME must contain 2–80 characters.");
  }

  await connectDB();

  const existingUser = await User.findOne({ email }).select("+passwordHash");

  if (existingUser) {
    if (existingUser.role === "admin") {
      console.log(
        "An administrator with this email already exists. No changes made."
      );
      return;
    }

    throw new Error(
      "This email already belongs to a non-admin account. " +
      "No account, role, or password was changed. " +
      "Use a different ADMIN_EMAIL or handle promotion through a controlled process."
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await User.create({
    name,
    email,
    passwordHash,
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhamrai",
    role: "admin",
    status: "active",
  });

  console.log("Administrator account created successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Admin seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch((error: unknown) => {
      console.error("MongoDB disconnection failed:", error);
      process.exitCode = 1;
    });
  });
