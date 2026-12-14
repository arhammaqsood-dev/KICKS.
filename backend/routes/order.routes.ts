import { Router } from 'express';
import { type AuthenticatedRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { CartItem } from '../models/CartItem.ts';
import { getNextSequence } from '../models/Counter.ts';
import { Order, type OrderDoc } from '../models/Order.ts';
import { Product } from '../models/Product.ts';
import mongoose from 'mongoose';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUSES = ['Confirmed', 'Preparing Shipment', 'In Transit', 'Delivered', 'Cancelled'] as const;

function serializeOrder(order: OrderDoc) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    shippingAddress: order.shippingAddress,
    city: order.city,
    postalCode: order.postalCode,
    paymentMethod: order.paymentMethod,
    promoCode: order.promoCode,
    discountAmount: order.discountAmount,
    shippingAmount: order.shippingAmount,
    subtotalAmount: order.subtotalAmount,
    totalAmount: order.totalAmount,
    status: order.status,
    createdAt: new Date(order.createdAt).toISOString(),
    items: (order.items ?? []).map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productImage: item.productImage,
      size: item.size,
      colorway: item.colorway,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    })),
  };
}

router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const {
    items,
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress,
    city,
    postalCode,
    paymentMethod,
    promoCode,
  } = req.body ?? {};

  if (typeof customerName !== 'string' || customerName.trim().length < 2) {
    res.status(400).json({ error: 'Please provide your full name.' });
    return;
  }
  if (typeof customerEmail !== 'string' || !EMAIL_RE.test(customerEmail.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (typeof customerPhone !== 'string' || customerPhone.trim().length < 6) {
    res.status(400).json({ error: 'Please provide a valid contact phone number.' });
    return;
  }
  if (typeof shippingAddress !== 'string' || shippingAddress.trim().length < 5) {
    res.status(400).json({ error: 'Please enter a full shipping street address.' });
    return;
  }
  if (typeof city !== 'string' || city.trim().length < 2) {
    res.status(400).json({ error: 'Please enter your city.' });
    return;
  }
  if (typeof postalCode !== 'string' || postalCode.trim().length < 3) {
    res.status(400).json({ error: 'Please enter a valid postal code.' });
    return;
  }
  if (paymentMethod !== 'cod' && paymentMethod !== 'card') {
    res.status(400).json({ error: 'Unsupported payment method.' });
    return;
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
    res.status(400).json({ error: 'Your shopping bag is empty.' });
    return;
  }

  const decrementedItems: Array<{ productId: number; quantity: number }> = [];

  try {
    let subtotal = 0;
    const verifiedItems: Array<{
      id: number;
      productId: number;
      productName: string;
      productImage: string;
      size: string;
      colorway: string;
      unitPrice: number;
      quantity: number;
    }> = [];

    for (let idx = 0; idx < items.length; idx++) {
      const rawItem = items[idx];
      const pid = Number(rawItem?.productId);
      const qty = Number(rawItem?.quantity);
      const size = typeof rawItem?.size === 'string' ? rawItem.size.trim() : '';
      const colorway =
        typeof rawItem?.colorway === 'string' && rawItem.colorway.trim() ? rawItem.colorway.trim() : 'Default';

      if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(qty) || qty < 1 || qty > 10 || !size) {
        throw new Error('INVALID_ITEM');
      }

   const product = await Product.findOneAndUpdate(
  {
    id: pid,
    stock: mongoose.trusted({ $gte: qty }),
  },
  { $inc: { stock: -qty } },
  { returnDocument: 'after' },
).lean();

      if (!product) {
        const existing = await Product.findOne({ id: pid }).select('name').lean();
        if (!existing) {
          throw new Error('PRODUCT_NOT_FOUND');
        }
        throw new Error(`OUT_OF_STOCK:${existing.name}`);
      }

      decrementedItems.push({ productId: pid, quantity: qty });
      subtotal += product.price * qty;
      verifiedItems.push({
        id: idx + 1,
        productId: product.id,
        productName: product.name,
        productImage: product.imageUrl?.replace(
  /^\/assets\/images\//,
  '/src/assets/images/'
) || '',
        size,
        colorway,
        unitPrice: product.price,
        quantity: qty,
      });
    }

    subtotal = Math.round(subtotal);
    const cleanPromo = typeof promoCode === 'string' ? promoCode.trim().toUpperCase() : '';
    const discountAmount = cleanPromo === 'KICKS10' ? Math.round(subtotal * 0.1) : 0;
    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const shippingAmount = discountedSubtotal >= 15000 ? 0 : 350;
    const totalAmount = Math.round(discountedSubtotal + shippingAmount);

    const orderId = await getNextSequence('orders');
    const orderNumber = `KICKS-${1041 + orderId}`;
    const userId = req.user && req.user.userId > 0 ? req.user.userId : null;

    const created = await Order.create({
      id: orderId,
      orderNumber,
      userId,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim().toLowerCase(),
      customerPhone: customerPhone.trim(),
      shippingAddress: shippingAddress.trim(),
      city: city.trim(),
      postalCode: postalCode.trim(),
      paymentMethod,
      promoCode: discountAmount > 0 ? 'KICKS10' : null,
      discountAmount,
      shippingAmount,
      subtotalAmount: subtotal,
      totalAmount,
      status: 'Confirmed',
      items: verifiedItems,
    });

    if (userId !== null) {
      await CartItem.deleteMany({ userId });
    }

    res.status(201).json({ order: serializeOrder(created) });
  } catch (err) {
    // Compensate stock if order creation failed partway through
    console.error('[ORDER CREATE ERROR]', err);
    for (const dec of decrementedItems) {
      await Product.updateOne({ id: dec.productId }, { $inc: { stock: dec.quantity } }).catch(() => {});
    }

    const msg = err instanceof Error ? err.message : '';
    if (msg === 'INVALID_ITEM') {
      res.status(400).json({ error: 'Invalid item in checkout payload.' });
      return;
    }
    if (msg === 'PRODUCT_NOT_FOUND') {
      res.status(404).json({ error: 'One or more sneakers in your bag are no longer available.' });
      return;
    }
    if (msg.startsWith('OUT_OF_STOCK:')) {
      const productName = msg.slice('OUT_OF_STOCK:'.length);
      res.status(409).json({ error: `Insufficient stock for ${productName}.` });
      return;
    }
    res.status(500).json({ error: 'Failed to process order. Please try again.' });
  }
});

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;
  if (userId === 0) {
    res.json({ orders: [] });
    return;
  }
  if (!req.user!.isVerified) {
    res.status(403).json({
      error: 'Please verify your account first to view your orders.',
      code: 'ACCOUNT_NOT_VERIFIED',
    });
    return;
  }

  try {
    const rows = await Order.find({ userId }).sort({ createdAt: -1, id: -1 }).lean();
    res.json({ orders: rows.map(serializeOrder) });
  } catch {
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

router.get('/track/:orderNumber', async (req, res) => {
  const orderNumber = String(req.params.orderNumber ?? '').trim().toUpperCase();
  if (!orderNumber) {
    res.status(400).json({ error: 'Order number is required.' });
    return;
  }

  try {
    const row = await Order.findOne({ orderNumber }).lean();
    if (!row) {
      res.status(404).json({ error: `Order ${orderNumber} not found.` });
      return;
    }

    const serialized = serializeOrder(row);
    res.json({
      order: {
        orderNumber: serialized.orderNumber,
        status: serialized.status,
        city: serialized.city,
        paymentMethod: serialized.paymentMethod,
        subtotalAmount: serialized.subtotalAmount,
        discountAmount: serialized.discountAmount,
        shippingAmount: serialized.shippingAmount,
        totalAmount: serialized.totalAmount,
        createdAt: serialized.createdAt,
        items: serialized.items,
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to track order.' });
  }
});

router.get('/admin/all', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await Order.find().sort({ createdAt: -1, id: -1 }).lean();
    const orders = rows.map(serializeOrder);
    const totalRevenue = Number(
      orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + o.totalAmount, 0)
        .toFixed(2),
    );
    res.json({ orders, totalRevenue });
  } catch {
    res.status(500).json({ error: 'Failed to load store orders.' });
  }
});

router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid order ID.' });
    return;
  }
  if (typeof status !== 'string' || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  try {
    const updated = await Order.findOneAndUpdate({ id }, { $set: { status } }, { new: true }).lean();
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: serializeOrder(updated) });
  } catch {
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

export default router;
