/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Serves POST /api/analyze during `npm run dev` with the same handler Vercel uses. */
function devApi(): Plugin {
  return {
    name: 'briefready-dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      server.middlewares.use('/api/analyze', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end();
        }
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const { handleAnalyze } = await server.ssrLoadModule('/server/analyzeHandler.ts');
        const { providerFromEnv } = await server.ssrLoadModule('/server/providers.ts');
        const { RateLimiter } = await server.ssrLoadModule('/server/rateLimit.ts');
        const limiter = ((globalThis as Record<string, unknown>).__brLimiter ??= new RateLimiter(30));
        let body: unknown = null;
        try {
          body = JSON.parse(raw);
        } catch {
          /* handled as bad_input */
        }
        const result = await handleAnalyze(body, 'dev', { provider: providerFromEnv(env), fetch, limiter });
        res.statusCode = result.status;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(result.body));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
  build: { chunkSizeWarningLimit: 700 },
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
  },
});
