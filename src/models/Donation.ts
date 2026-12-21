
import mongoose, { Document, Schema, Types } from "mongoose";

export type BloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-";

export type DonationStatus =
  | "pending"
  | "inprogress"
  | "done"
  | "canceled";

export interface IDonation extends Document {
  requester: Types.ObjectId;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  donationDate: Date;
  donationTime: string;
  requestMessage: string;
  status: DonationStatus;
  donor?: Types.ObjectId;
  donorName?: string;
  donorEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bloodGroups: BloodGroup[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

const donationStatuses: DonationStatus[] = [
  "pending",
  "inprogress",
  "done",
  "canceled",
];

const donationSchema = new Schema<IDonation>(
  {
    requester: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    requesterName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    requesterEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },

    recipientName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    recipientDistrict: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    recipientUpazila: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    hospitalName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },

    fullAddress: {
      type: String,
      required: true,
      trim: true,
      minlength: 4,
      maxlength: 500,
    },

    bloodGroup: {
      type: String,
      required: true,
      enum: bloodGroups,
    },

    donationDate: {
      type: Date,
      required: true,
      validate: {
        validator: (value: Date) =>
          value instanceof Date && !Number.isNaN(value.getTime()),
        message: "A valid donation date is required.",
      },
    },

    donationTime: {
      type: String,
      required: true,
      trim: true,
      match: [
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "Donation time must use HH:mm format.",
      ],
    },

    requestMessage: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 1500,
    },

    status: {
      type: String,
      enum: donationStatuses,
      default: "pending",
    },

    donor: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    donorName: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    donorEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
  },
  {
    timestamps: true,
  }
);

// Supports the public pending-request list.
donationSchema.index({ status: 1, createdAt: -1 });

// Supports a user's own request history.
donationSchema.index({ requester: 1, createdAt: -1 });

export const Donation = mongoose.model<IDonation>(
  "Donation",
  donationSchema
);
