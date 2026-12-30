import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'url';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function mountEmailMiddleware(
  middlewares: {
    use: (
      route: string,
      fn: (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => void
    ) => void;
  },
  mode: string,
  loadHandler: () => Promise<{ default: (req: unknown, res: unknown) => Promise<void> }>
) {
  middlewares.use('/api/email', async (req, res, next) => {
    try {
      // Reload .env / .env.local on request so SMTP changes apply without restarting Vite
      const freshEnv = loadEnv(mode, process.cwd(), '');
      Object.assign(process.env, freshEnv);
      const mod = await loadHandler();
      await mod.default(req, res);
    } catch (err) {
      next(err);
    }
  });
}

function devEmailApiPlugin(): Plugin {
  return {
    name: 'gorod-dev-email-api',
    configureServer(server) {
      mountEmailMiddleware(server.middlewares, server.config.mode, () =>
        server.ssrLoadModule('/api/email.ts') as Promise<{
          default: (req: unknown, res: unknown) => Promise<void>;
        }>
      );
    },
    configurePreviewServer(server) {
      mountEmailMiddleware(
        server.middlewares,
        server.config.mode,
        () => import('./api/email.ts') as unknown as Promise<{
          default: (req: unknown, res: unknown) => Promise<void>;
        }>
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), devEmailApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
