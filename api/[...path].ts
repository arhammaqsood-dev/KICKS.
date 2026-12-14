
import { createBackendApp } from '../backend/app.ts';

let appPromise: ReturnType<typeof createBackendApp> | undefined;

export default async function handler(req: any, res: any) {
  try {
    appPromise ??= createBackendApp();

    const app = await appPromise;
    return app(req, res);
  } catch (error) {
    console.error('API startup error:', error);

    return res.status(500).json({
      error: 'Backend initialization failed.',
    });
  }
}
