import { Router } from 'express';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { Product } from '../models/Product.ts';
import { WishlistItem } from '../models/WishlistItem.ts';

const router = Router();

async function getUserWishlistIds(userId: number): Promise<number[]> {
  if (userId === 0) return [];
  const rows = await WishlistItem.find({ userId }).sort({ createdAt: -1 }).select('productId').lean();
  return rows.map((r) => r.productId);
}

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const productIds = await getUserWishlistIds(req.user!.userId);
    res.json({ productIds });
  } catch {
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

router.post('/toggle', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;
  if (userId === 0) {
    res.status(400).json({ error: 'Use a customer account to save wishlist items.' });
    return;
  }

  const productId = Number(req.body?.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  try {
    const product = await Product.findOne({ id: productId }).select('id').lean();
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existing = await WishlistItem.findOne({ userId, productId }).select('_id').lean();
    if (existing) {
      await WishlistItem.deleteOne({ userId, productId });
    } else {
      await WishlistItem.create({ userId, productId });
    }

    const productIds = await getUserWishlistIds(userId);
    res.json({ productIds, saved: !existing });
  } catch {
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

export default router;
