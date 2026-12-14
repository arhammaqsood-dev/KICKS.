
import { createBackendApp } from '../backend/app.ts';

let appPromise: ReturnType<typeof createBackendApp> | undefined;

export default async function handler(req: any, res: any) {
  try {
    appPromise ??= createBackendApp();

    const app = await appPromise;
    return app(req, res);
  } catch (error) {
    console.error('Products API error:', error);

    return res.status(500).json({
      ok: false,
      error: 'Backend initialization failed.',
    });
  }
}
