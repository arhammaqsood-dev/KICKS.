import mongoose, { Schema } from 'mongoose';

export interface PasswordResetTokenDoc {
  userId: number;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const passwordResetTokenSchema = new Schema<PasswordResetTokenDoc>(
  {
    userId: { type: Number, required: true, index: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

passwordResetTokenSchema.index({ userId: 1, usedAt: 1 });

export const PasswordResetToken =
  (mongoose.models.PasswordResetToken as mongoose.Model<PasswordResetTokenDoc>) ||
  mongoose.model<PasswordResetTokenDoc>('PasswordResetToken', passwordResetTokenSchema);
