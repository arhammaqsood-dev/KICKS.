import mongoose, { Schema } from 'mongoose';

export interface ColorwaySubdoc {
  name: string;
  hex: string;
  accent: string;
  imageUrl?: string;
}

export interface ProductDoc {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  tag: string;
  price: number;
  originalPrice: number | null;
  description: string;
  imageUrl: string;
  colorways: ColorwaySubdoc[];
  sizes: string[];
  stock: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isLimitedEdition: boolean;
  rating: number;
  reviewsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const colorwaySchema = new Schema<ColorwaySubdoc>(
  {
    name: { type: String, required: true },
    hex: { type: String, required: true },
    accent: { type: String, required: true },
    imageUrl: { type: String },
  },
  { _id: false },
);

const productSchema = new Schema<ProductDoc>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    tag: { type: String, default: 'Featured' },
    price: { type: Number, required: true },
    originalPrice: { type: Number, default: null },
    description: { type: String, required: true },
    imageUrl: { type: String, required: true },
    colorways: { type: [colorwaySchema], default: [] },
    sizes: { type: [String], default: [] },
    stock: { type: Number, required: true, default: 25 },
    isFeatured: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    isLimitedEdition: { type: Boolean, default: false },
    rating: { type: Number, default: 4.8 },
    reviewsCount: { type: Number, default: 42 },
  },
  { timestamps: true, versionKey: false },
);

export const Product =
  (mongoose.models.Product as mongoose.Model<ProductDoc>) ||
  mongoose.model<ProductDoc>('Product', productSchema);
