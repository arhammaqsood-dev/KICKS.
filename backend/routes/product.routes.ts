import { Router, type Request } from 'express';
import { CATALOG_PRODUCTS, connectDatabase, isDatabaseConnected } from '../config/db.ts';
import { requireAdmin, requireAuth, requireDatabase } from '../middleware/auth.ts';
import { getNextSequence } from '../models/Counter.ts';
import { Order } from '../models/Order.ts';
import { Product, type ProductDoc } from '../models/Product.ts';

const router = Router();

function normalizeImageUrl(url?: string | null): string {
  if (!url) return '';

  const value = url.trim();

  if (value.startsWith('/assets/images/')) {
    return `/src${value}`;
  }

  return value;
}

function serializeProduct(doc: ProductDoc) {
  return {
    id: doc.id,
    slug: doc.slug,
    name: doc.name,
    brand: doc.brand,
    category: doc.category,
    tag: doc.tag,
    price: doc.price,
    originalPrice: doc.originalPrice ?? null,
    description: doc.description,
    imageUrl: normalizeImageUrl(doc.imageUrl),
    colorways: (doc.colorways ?? []).map((colorway) => ({
  ...colorway,
  imageUrl: normalizeImageUrl(colorway.imageUrl),
})),
    sizes: doc.sizes ?? [],
    stock: doc.stock,
    isFeatured: Boolean(doc.isFeatured),
    isBestSeller: Boolean(doc.isBestSeller),
    isNewArrival: Boolean(doc.isNewArrival),
    isLimitedEdition: Boolean(doc.isLimitedEdition),
    rating: doc.rating,
    reviewsCount: doc.reviewsCount,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
  };
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length > 900_000) return false;
  return (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('https://') ||
    SAFE_DATA_IMAGE_RE.test(trimmed)
  );
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', async (req: Request, res) => {
  try {
    if (!isDatabaseConnected() && process.env.MONGODB_URI?.trim()) {
      await connectDatabase();
    }

    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const filter = typeof req.query.filter === 'string' ? req.query.filter.trim() : '';
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'featured';

    if (!isDatabaseConnected()) {
      const qLower = search.toLowerCase();
      const filtered = CATALOG_PRODUCTS.filter((item) => {
        if (category && category !== 'All' && item.category !== category) return false;
        if (filter === 'new-in' && !item.isNewArrival) return false;
        if (filter === 'best-sellers' && !item.isBestSeller) return false;
        if (filter === 'limited-edition' && !item.isLimitedEdition) return false;
        if (filter === 'featured' && !item.isFeatured) return false;
        if (
          qLower &&
          !item.name.toLowerCase().includes(qLower) &&
          !item.brand.toLowerCase().includes(qLower) &&
          !item.category.toLowerCase().includes(qLower)
        ) {
          return false;
        }
        return true;
      });

      const sorted = [...filtered].sort((a, b) => {
        if (sort === 'price-asc') return a.price - b.price || a.id - b.id;
        if (sort === 'price-desc') return b.price - a.price || a.id - b.id;
        if (sort === 'rating') return b.rating - a.rating || b.reviewsCount - a.reviewsCount;
        if (sort === 'newest') return b.id - a.id;
        return Number(b.isFeatured) - Number(a.isFeatured) || a.id - b.id;
      });

      res.json({ products: sorted });
      return;
    }

    const query: Record<string, unknown> = {};

    if (category && category !== 'All') {
      query.category = category;
    }

    if (filter === 'new-in') {
      query.isNewArrival = true;
    } else if (filter === 'best-sellers') {
      query.isBestSeller = true;
    } else if (filter === 'limited-edition') {
      query.isLimitedEdition = true;
    } else if (filter === 'featured') {
      query.isFeatured = true;
    }

    if (search.length > 0) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ name: regex }, { brand: regex }, { category: regex }];
    }

    let sortObj: Record<string, 1 | -1> = { isFeatured: -1, id: 1 };
    if (sort === 'price-asc') {
      sortObj = { price: 1, id: 1 };
    } else if (sort === 'price-desc') {
      sortObj = { price: -1, id: 1 };
    } else if (sort === 'rating') {
      sortObj = { rating: -1, reviewsCount: -1 };
    } else if (sort === 'newest') {
      sortObj = { id: -1 };
    }

    const rows = await Product.find(query).sort(sortObj).lean();
    res.json({ products: rows.map(serializeProduct) });
  } catch {
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

router.get('/:idOrSlug', async (req, res) => {
  try {
    if (!isDatabaseConnected() && process.env.MONGODB_URI?.trim()) {
      await connectDatabase();
    }

    const param = String(req.params.idOrSlug ?? '').trim();
    const numericId = Number(param);

    if (!isDatabaseConnected()) {
      const found =
        Number.isInteger(numericId) && numericId > 0
          ? CATALOG_PRODUCTS.find((p) => p.id === numericId)
          : CATALOG_PRODUCTS.find((p) => p.slug === param);
      if (!found) {
        res.status(404).json({ error: 'Sneaker not found.' });
        return;
      }
      res.json({ product: found });
      return;
    }

    const row =
      Number.isInteger(numericId) && numericId > 0
        ? await Product.findOne({ id: numericId }).lean()
        : await Product.findOne({ slug: param }).lean();

    if (!row) {
      res.status(404).json({ error: 'Sneaker not found.' });
      return;
    }

    res.json({ product: serializeProduct(row) });
  } catch {
    res.status(500).json({ error: 'Failed to load sneaker.' });
  }
});

router.post('/', requireDatabase, requireAuth, requireAdmin, async (req, res) => {
  const {
    name,
    brand,
    category,
    tag,
    price,
    originalPrice,
    description,
    imageUrl,
    colorways,
    stock,
    isFeatured,
    isBestSeller,
    isNewArrival,
    isLimitedEdition,
  } = req.body ?? {};

  if (typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Product name is required.' });
    return;
  }
  if (typeof brand !== 'string' || brand.trim().length < 2) {
    res.status(400).json({ error: 'Brand name is required.' });
    return;
  }
  if (typeof category !== 'string' || category.trim().length < 2) {
    res.status(400).json({ error: 'Category is required.' });
    return;
  }
  const numericPrice = Number(price);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
    res.status(400).json({ error: 'Price must be a positive number.' });
    return;
  }

  try {
    const numericStock = Number.isInteger(Number(stock)) && Number(stock) >= 0 ? Number(stock) : 20;
    const resolvedImage =
      typeof imageUrl === 'string' && isSafeImageUrl(imageUrl)
        ? imageUrl.trim()
        : '/src/assets/images/sneaker_low_court_1796912352224.jpg';

    const baseSlug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${Date.now().toString(36)}`;

    const sanitizedColorways =
      Array.isArray(colorways) && colorways.length > 0
        ? colorways
            .slice(0, 6)
            .filter((cw) => cw && typeof cw.name === 'string' && typeof cw.hex === 'string')
            .map((cw) => ({
              name: String(cw.name).trim().slice(0, 40),
              hex: /^#[0-9a-fA-F]{3,8}$/.test(String(cw.hex)) ? String(cw.hex) : '#18181B',
              accent: '#FFFFFF',
              ...(typeof cw.imageUrl === 'string' && isSafeImageUrl(cw.imageUrl)
                ? { imageUrl: cw.imageUrl.trim() }
                : {}),
            }))
        : [{ name: 'Standard', hex: '#18181B', accent: '#FFFFFF', imageUrl: resolvedImage }];

    const id = await getNextSequence('products');
    const created = await Product.create({
      id,
      slug,
      name: name.trim(),
      brand: brand.trim(),
      category: category.trim(),
      tag: typeof tag === 'string' && tag.trim() ? tag.trim() : 'New In',
      price: Math.round(numericPrice),
      originalPrice: originalPrice && Number(originalPrice) > numericPrice ? Math.round(Number(originalPrice)) : null,
      description:
        typeof description === 'string' && description.trim()
          ? description.trim()
          : 'Precision-crafted sneaker engineered for everyday comfort across Pakistan.',
      imageUrl: resolvedImage,
      colorways: sanitizedColorways,
      sizes: ['PK 6', 'PK 7', 'PK 7.5', 'PK 8', 'PK 8.5', 'PK 9', 'PK 9.5', 'PK 10', 'PK 11'],
      stock: numericStock,
      isFeatured: Boolean(isFeatured),
      isBestSeller: Boolean(isBestSeller),
      isNewArrival: isNewArrival !== false,
      isLimitedEdition: Boolean(isLimitedEdition),
    });

    res.status(201).json({ product: serializeProduct(created) });
  } catch {
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

router.put('/:id', requireDatabase, requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  try {
    const existing = await Product.findOne({ id }).lean();
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const { name, price, stock, tag, isFeatured, isBestSeller, isNewArrival, isLimitedEdition } = req.body ?? {};
    const nextName = typeof name === 'string' && name.trim().length > 1 ? name.trim() : existing.name;
    const nextPrice =
      price !== undefined && Number.isFinite(Number(price)) && Number(price) > 0
        ? Math.round(Number(price))
        : existing.price;
    const nextStock =
      stock !== undefined && Number.isInteger(Number(stock)) && Number(stock) >= 0 ? Number(stock) : existing.stock;
    const nextTag = typeof tag === 'string' && tag.trim().length > 0 ? tag.trim() : existing.tag;

    const updated = await Product.findOneAndUpdate(
      { id },
      {
        $set: {
          name: nextName,
          price: nextPrice,
          stock: nextStock,
          tag: nextTag,
          isFeatured: isFeatured !== undefined ? Boolean(isFeatured) : existing.isFeatured,
          isBestSeller: isBestSeller !== undefined ? Boolean(isBestSeller) : existing.isBestSeller,
          isNewArrival: isNewArrival !== undefined ? Boolean(isNewArrival) : existing.isNewArrival,
          isLimitedEdition: isLimitedEdition !== undefined ? Boolean(isLimitedEdition) : existing.isLimitedEdition,
        },
      },
      { new: true },
    ).lean();

    res.json({ product: serializeProduct(updated!) });
  } catch {
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

router.delete('/:id', requireDatabase, requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  try {
    const referencedOrder = await Order.findOne({ 'items.productId': id }).select('id').lean();
    if (referencedOrder) {
      res.status(409).json({
        error: 'Cannot delete a product that is referenced by existing orders. Set stock to 0 instead.',
      });
      return;
    }

    const deleted = await Product.deleteOne({ id });
    if (deleted.deletedCount === 0) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Could not delete product.' });
  }
});

export default router;
