import { Router } from 'express';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { CartItem } from '../models/CartItem.ts';
import { getNextSequence } from '../models/Counter.ts';
import { Product } from '../models/Product.ts';
import mongoose from 'mongoose';

const router = Router();

async function getUserCart(userId: number) {
  if (userId === 0) {
    return { items: [], subtotal: 0 };
  }

  const cartDocs = await CartItem.find({ userId }).sort({ createdAt: -1 }).lean();
  if (cartDocs.length === 0) {
    return { items: [], subtotal: 0 };
  }

  const productIds = [...new Set(cartDocs.map((c) => c.productId))];
const products = await Product.find({
  id: mongoose.trusted({ $in: productIds }),
})
  .select('id name brand price imageUrl stock slug')
  .lean();
  const productMap = new Map(products.map((p) => [p.id, p]));

  const items = cartDocs
    .map((c) => {
      const p = productMap.get(c.productId);
      if (!p) return null;
      return {
        id: c.id,
        productId: c.productId,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        price: p.price,
        imageUrl: p.imageUrl,
        size: c.size,
        colorway: c.colorway,
        quantity: c.quantity,
        stock: p.stock,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const subtotal = Number(items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2));
  return { items, subtotal };
}

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    res.json(await getUserCart(req.user!.userId));
  } catch (error) {
    console.error('[KICKS cart] GET /api/cart failed:', error);
    res.status(500).json({
      error: process.env.NODE_ENV === 'production' ? 'Failed to load shopping bag.' : (error instanceof Error ? error.message : 'Failed to load shopping bag.'),
    });
  }
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;
  if (userId === 0) {
    res.status(400).json({ error: 'Use a customer account to persist cart items.' });
    return;
  }

  const { productId, size, colorway, quantity } = req.body ?? {};
  const pid = Number(productId);
  const qty = quantity !== undefined ? Number(quantity) : 1;

  if (!Number.isInteger(pid) || pid <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
    res.status(400).json({ error: 'Quantity must be between 1 and 10.' });
    return;
  }
  if (typeof size !== 'string' || size.trim().length === 0) {
    res.status(400).json({ error: 'Please select a shoe size.' });
    return;
  }

  try {
    const product = await Product.findOne({ id: pid }).select('id stock').lean();
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (product.stock < qty) {
      res.status(400).json({ error: `Only ${product.stock} pairs available in stock.` });
      return;
    }

    const resolvedColorway = typeof colorway === 'string' && colorway.trim() ? colorway.trim() : 'Default';
    const resolvedSize = size.trim();

    const existing = await CartItem.findOne({
      userId,
      productId: pid,
      size: resolvedSize,
      colorway: resolvedColorway,
    }).lean();

    if (existing) {
      const newQty = Math.min(product.stock, existing.quantity + qty);
      await CartItem.updateOne({ id: existing.id, userId }, { $set: { quantity: newQty } });
    } else {
      const id = await getNextSequence('cart_items');
      await CartItem.create({
        id,
        userId,
        productId: pid,
        size: resolvedSize,
        colorway: resolvedColorway,
        quantity: qty,
      });
    }

    res.status(201).json(await getUserCart(userId));
  } catch (error) {
    console.error('[KICKS cart] POST /api/cart failed:', error);
    res.status(500).json({
      error: process.env.NODE_ENV === 'production' ? 'Could not add item to bag.' : (error instanceof Error ? error.message : 'Could not add item to bag.'),
    });
  }
});

router.post('/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;
  if (userId === 0) {
    res.json(await getUserCart(0));
    return;
  }

  const { items } = req.body ?? {};
  if (!Array.isArray(items)) {
    res.json(await getUserCart(userId));
    return;
  }

  try {
    for (const raw of items.slice(0, 20)) {
      const pid = Number(raw?.productId);
      const qty = Number(raw?.quantity);
      const size = typeof raw?.size === 'string' ? raw.size.trim() : '';
      const colorway = typeof raw?.colorway === 'string' && raw.colorway.trim() ? raw.colorway.trim() : 'Default';

      if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(qty) || qty < 1 || !size) continue;

      const product = await Product.findOne({ id: pid }).select('id stock').lean();
      if (!product || product.stock <= 0) continue;

      const existing = await CartItem.findOne({
        userId,
        productId: pid,
        size,
        colorway,
      }).lean();

      if (existing) {
        const clamped = Math.min(product.stock, existing.quantity + qty);
        await CartItem.updateOne({ id: existing.id, userId }, { $set: { quantity: clamped } });
      } else {
        const id = await getNextSequence('cart_items');
        const clamped = Math.min(product.stock, qty);
        await CartItem.create({
          id,
          userId,
          productId: pid,
          size,
          colorway,
          quantity: clamped,
        });
      }
    }

    res.json(await getUserCart(userId));
  } catch (error) {
    console.error('[KICKS cart] POST /api/cart/sync failed:', error);
    res.status(500).json({
      error: process.env.NODE_ENV === 'production' ? 'Failed to sync shopping bag.' : (error instanceof Error ? error.message : 'Failed to sync shopping bag.'),
    });
  }
});

router.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;
  const itemId = Number(req.params.id);
  const qty = Number(req.body?.quantity);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    res.status(400).json({ error: 'Invalid cart item ID.' });
    return;
  }
  if (!Number.isInteger(qty) || qty < 0 || qty > 20) {
    res.status(400).json({ error: 'Quantity must be between 0 and 20.' });
    return;
  }

  try {
    if (qty === 0) {
      await CartItem.deleteOne({ id: itemId, userId });
      res.json(await getUserCart(userId));
      return;
    }

    const cartItem = await CartItem.findOne({ id: itemId, userId }).lean();
    if (!cartItem) {
      res.status(404).json({ error: 'Cart item not found.' });
      return;
    }

    const product = await Product.findOne({ id: cartItem.productId }).select('stock').lean();
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const clamped = Math.min(product.stock, qty);
    await CartItem.updateOne({ id: itemId, userId }, { $set: { quantity: clamped } });
    res.json(await getUserCart(userId));
  } catch (error) {
    console.error('[KICKS cart] PATCH /api/cart/:id failed:', error);
    res.status(500).json({
      error: process.env.NODE_ENV === 'production' ? 'Failed to update cart item.' : (error instanceof Error ? error.message : 'Failed to update cart item.'),
    });
  }
});

router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;
  const itemId = Number(req.params.id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    res.status(400).json({ error: 'Invalid cart item ID.' });
    return;
  }

  try {
    await CartItem.deleteOne({ id: itemId, userId });
    res.json(await getUserCart(userId));
  } catch (error) {
    console.error('[KICKS cart] DELETE /api/cart/:id failed:', error);
    res.status(500).json({
      error: process.env.NODE_ENV === 'production' ? 'Failed to remove item from bag.' : (error instanceof Error ? error.message : 'Failed to remove item from bag.'),
    });
  }
});

export default router;
