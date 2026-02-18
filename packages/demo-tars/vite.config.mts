/// <reference types='vitest' />
import Anthropic from '@anthropic-ai/sdk';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import * as path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// ---------------------------------------------------------------------------
// Vite plugin: proxy /api/chat to Anthropic API (server-side only)
// ---------------------------------------------------------------------------

function tarsApiPlugin(): Plugin {
  let anthropicApiKey: string | undefined;

  return {
    name: 'tars-api',
    configureServer(server) {
      // Load .env from repo root (Vite only auto-loads VITE_* for client)
      const env = loadEnv(
        'development',
        path.resolve(import.meta.dirname, '../..'),
        '',
      );
      anthropicApiKey =
        env['ANTHROPIC_API_KEY'] || process.env['ANTHROPIC_API_KEY'];

      server.middlewares.use('/api/chat', async (req, res) => {
        if (req.method !== 'POST') {
          res.writeHead(405);
          res.end('Method not allowed');
          return;
        }

        if (!anthropicApiKey) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(
            'ANTHROPIC_API_KEY not set. Add it to .env in the repo root.',
          );
          return;
        }

        // Read request body
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(chunk as Buffer);
        }

        let body: {
          system?: string;
          messages?: Array<{ role: string; content: string }>;
        };
        try {
          body = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Invalid JSON body');
          return;
        }

        try {
          const client = new Anthropic({ apiKey: anthropicApiKey });

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          });

          const stream = client.messages.stream({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 1024,
            system: body.system || '',
            messages: (body.messages || []) as Anthropic.MessageParam[],
          });

          // Use the event-based 'text' callback
          stream.on('text', (text: string) => {
            res.write(
              `data: ${JSON.stringify({ type: 'content_block_delta', delta: { text } })}\n\n`,
            );
          });

          // Wait for stream completion
          await stream.finalMessage();

          res.write('data: [DONE]\n\n');
          res.end();
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unknown error';
          console.error('[tars-api] Error:', message);
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
          }
          res.end(message);
        }
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Vite config
// ---------------------------------------------------------------------------

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/packages/demo-tars',
  resolve: {
    alias: {
      '@neuro-patterns/neuro-patterns': path.resolve(
        import.meta.dirname,
        '../neuro-patterns/src/index.ts',
      ),
    },
  },
  server: {
    port: 4200,
    host: 'localhost',
  },
  preview: {
    port: 4200,
    host: 'localhost',
  },
  plugins: [react(), tailwindcss(), tarsApiPlugin()],
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
  test: {
    name: '@neuro-patterns/demo-tars',
    watch: false,
    globals: true,
    environment: 'jsdom',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
