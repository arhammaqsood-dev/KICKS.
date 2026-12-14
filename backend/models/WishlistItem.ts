import mongoose, { Schema } from 'mongoose';

export interface WishlistItemDoc {
  userId: number;
  productId: number;
  createdAt: Date;
  updatedAt: Date;
}

const wishlistItemSchema = new Schema<WishlistItemDoc>(
  {
    userId: { type: Number, required: true, index: true },
    productId: { type: Number, required: true },
  },
  { timestamps: true, versionKey: false },
);

wishlistItemSchema.index({ userId: 1, productId: 1 }, { unique: true });

export const WishlistItem =
  (mongoose.models.WishlistItem as mongoose.Model<WishlistItemDoc>) ||
  mongoose.model<WishlistItemDoc>('WishlistItem', wishlistItemSchema);
