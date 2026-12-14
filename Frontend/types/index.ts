export interface Colorway {
  name: string;
  hex: string;
  accent: string;
  imageUrl?: string;
  filter?: string;
}

export interface Product {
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
  colorways: Colorway[];
  sizes: string[];
  stock: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isLimitedEdition: boolean;
  rating: number;
  reviewsCount: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  isVerified?: boolean;
  avatarUrl?: string;
  bio?: string;
  phone?: string;
  defaultAddress?: string;
  city?: string;
  postalCode?: string;
  preferredSize?: string;
  createdAt?: string;
}

export interface CartItem {
  id: number | string;
  productId: number;
  slug: string;
  name: string;
  brand: string;
  price: number;
  imageUrl: string;
  size: string;
  colorway: string;
  quantity: number;
  stock: number;
}

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  productImage: string;
  size: string;
  colorway: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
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
  createdAt: string;
  items: OrderItem[];
}
