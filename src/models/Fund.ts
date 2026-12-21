
import mongoose, { Schema, Document, Types } from "mongoose";

export type PaymentStatus =
  | "paid"
  | "pending"
  | "failed"
  | "cancelled";

export interface IFund extends Document {
  user: Types.ObjectId;
  name: string;
  amount: number;
  currency: "BDT";
  tranId: string;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  paymentStatus: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const fundSchema = new Schema<IFund>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },

    amount: {
      type: Number,
      required: true,
      min: 100,
      max: 100000,
      validate: {
        validator: (value: number) => Number.isFinite(value),
        message: "Funding amount must be a valid number.",
      },
    },

    currency: {
      type: String,
      enum: ["BDT"],
      default: "BDT",
      required: true,
    },

    tranId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 5,
      maxlength: 100,
    },

    stripeSessionId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },

    stripePaymentIntentId: {
      type: String,
      trim: true,
    },

    paymentStatus: {
      type: String,
      enum: ["paid", "pending", "failed", "cancelled"],
      default: "pending",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

fundSchema.index({ user: 1, createdAt: -1 });

export const Fund = mongoose.model<IFund>("Fund", fundSchema);
