import mongoose, { Schema } from 'mongoose';

export interface CartItemDoc {
  id: number;
  userId: number;
  productId: number;
  size: string;
  colorway: string;
  quantity: number;
  createdAt: Date;
  updatedAt: Date;
}

const cartItemSchema = new Schema<CartItemDoc>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    userId: { type: Number, required: true, index: true },
    productId: { type: Number, required: true },
    size: { type: String, required: true },
    colorway: { type: String, required: true },
    quantity: { type: Number, required: true, default: 1 },
  },
  { timestamps: true, versionKey: false },
);

cartItemSchema.index({ userId: 1, productId: 1, size: 1, colorway: 1 }, { unique: true });

export const CartItem =
  (mongoose.models.CartItem as mongoose.Model<CartItemDoc>) ||
  mongoose.model<CartItemDoc>('CartItem', cartItemSchema);
