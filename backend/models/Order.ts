import mongoose, { Schema } from 'mongoose';

export interface OrderItemSubdoc {
  id: number;
  productId: number;
  productName: string;
  productImage: string;
  size: string;
  colorway: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderDoc {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'cod' | 'card';
  promoCode: string | null;
  discountAmount: number;
  shippingAmount: number;
  subtotalAmount: number;
  totalAmount: number;
  status: 'Confirmed' | 'Preparing Shipment' | 'In Transit' | 'Delivered' | 'Cancelled';
  items: OrderItemSubdoc[];
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<OrderItemSubdoc>(
  {
    id: { type: Number, required: true },
    productId: { type: Number, required: true },
    productName: { type: String, required: true },
    productImage: { type: String, required: true },
    size: { type: String, required: true },
    colorway: { type: String, required: true },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true },
  },
  { _id: false },
);

const orderSchema = new Schema<OrderDoc>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Number, default: null, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    customerPhone: { type: String, required: true },
    shippingAddress: { type: String, required: true },
    city: { type: String, required: true },
    postalCode: { type: String, required: true },
    paymentMethod: { type: String, enum: ['cod', 'card'], required: true },
    promoCode: { type: String, default: null },
    discountAmount: { type: Number, default: 0 },
    shippingAmount: { type: Number, default: 0 },
    subtotalAmount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Confirmed', 'Preparing Shipment', 'In Transit', 'Delivered', 'Cancelled'],
      default: 'Confirmed',
    },
    items: { type: [orderItemSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

export const Order =
  (mongoose.models.Order as mongoose.Model<OrderDoc>) ||
  mongoose.model<OrderDoc>('Order', orderSchema);
