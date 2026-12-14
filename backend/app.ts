import express from 'express';
import { connectDatabase, getDatabaseStatus } from './config/db.ts';
import { requireDatabase } from './middleware/auth.ts';
import authRoutes from './routes/auth.routes.ts';
import cartRoutes from './routes/cart.routes.ts';
import newsletterRoutes from './routes/newsletter.routes.ts';
import orderRoutes from './routes/order.routes.ts';
import productRoutes from './routes/product.routes.ts';
import wishlistRoutes from './routes/wishlist.routes.ts';

export async function createBackendApp() {
  await connectDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const dbStatus = getDatabaseStatus();
    res.json({
      ok: true,
      service: 'kicks-mern-api',
      stack: 'MERN (MongoDB, Express, React, Node.js)',
      database: dbStatus,
    });
  });

  app.use('/api/auth', requireDatabase, authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', requireDatabase, cartRoutes);
  app.use('/api/wishlist', requireDatabase, wishlistRoutes);
  app.use('/api/orders', requireDatabase, orderRoutes);
  app.use('/api/newsletter', requireDatabase, newsletterRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  return app;
}
