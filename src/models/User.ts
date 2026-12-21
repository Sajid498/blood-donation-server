
import { Document, Schema, Types, model } from "mongoose";

export type UserBloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-";

export type UserRole = "donor" | "volunteer" | "admin";

export type UserStatus = "active" | "blocked";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  avatar?: string;
  bloodGroup: UserBloodGroup;
  district: string;
  upazila: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

const bloodGroups: UserBloodGroup[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

const userRoles: UserRole[] = ["donor", "volunteer", "admin"];

const userStatuses: UserStatus[] = ["active", "blocked"];

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 90,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address.",
      ],
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    avatar: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2048,
      validate: {
        validator: (value: string) =>
          !value || /^https?:\/\/\S+$/i.test(value),
        message: "Avatar must be a valid HTTP or HTTPS URL.",
      },
    },

    bloodGroup: {
      type: String,
      required: true,
      enum: bloodGroups,
    },

    district: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    upazila: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    role: {
      type: String,
      enum: userRoles,
      default: "donor",
      required: true,
    },

    status: {
      type: String,
      enum: userStatuses,
      default: "active",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Supports donor searches by blood group and location.
// Only active users should be returned by the search endpoint.
userSchema.index({
  bloodGroup: 1,
  district: 1,
  upazila: 1,
  status: 1,
});

export const User = model<IUser>("User", userSchema);
