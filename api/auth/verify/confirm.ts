
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createBackendApp } from '../../../../backend/app.ts';

let appPromise: ReturnType<typeof createBackendApp> | undefined;

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  try {
    appPromise ??= createBackendApp();
    const app = await appPromise;
    return app(req, res);
  } catch (error) {
    console.error('Verification confirm API error:', error);
    return res.status(500).json({
      error: 'Backend initialization failed.',
    });
  }
}
