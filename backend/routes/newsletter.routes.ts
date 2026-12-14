import { Router } from 'express';
import { NewsletterSubscriber } from '../models/NewsletterSubscriber.ts';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
  const { email, agreedMarketing } = req.body ?? {};

  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (agreedMarketing !== true) {
    res.status(400).json({ error: 'Please agree to receive marketing emails.' });
    return;
  }

  const normalized = email.trim().toLowerCase();

  try {
    await NewsletterSubscriber.updateOne(
      { email: normalized },
      { $setOnInsert: { email: normalized, agreedMarketing: true } },
      { upsert: true },
    );

    res.status(201).json({
      message: 'Welcome to KICKS. Use code KICKS10 at checkout for 10% off your first order.',
      promoCode: 'KICKS10',
    });
  } catch {
    res.status(500).json({ error: 'Could not complete subscription.' });
  }
});

export default router;
