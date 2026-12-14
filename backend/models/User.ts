import mongoose, { Schema } from 'mongoose';

export interface UserDoc {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  isVerified: boolean;
  verificationCodeHash: string | null;
  verificationCodeExpiresAt: Date | null;
  avatarUrl: string;
  bio: string;
  phone: string;
  defaultAddress: string;
  city: string;
  postalCode: string;
  preferredSize: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true },
    isVerified: { type: Boolean, default: false, required: true },
    verificationCodeHash: { type: String, default: null },
    verificationCodeExpiresAt: { type: Date, default: null },
    avatarUrl: { type: String, default: '' },
    bio: { type: String, default: '' },
    phone: { type: String, default: '' },
    defaultAddress: { type: String, default: '' },
    city: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    preferredSize: { type: String, default: 'PK 9' },
  },
  { timestamps: true, versionKey: false },
);

export const User =
  (mongoose.models.User as mongoose.Model<UserDoc>) || mongoose.model<UserDoc>('User', userSchema);
