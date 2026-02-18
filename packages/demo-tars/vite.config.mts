/// <reference types='vitest' />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import * as path from 'path';
import { defineConfig, type Plugin } from 'vite';

// ---------------------------------------------------------------------------
// Vite plugin: proxy /api/chat to Anthropic API (server-side only)
// ---------------------------------------------------------------------------

function tarsApiPlugin(): Plugin {
  return {
    name: 'tars-api',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res) => {
        if (req.method !== 'POST') {
          res.writeHead(405);
          res.end('Method not allowed');
          return;
        }

        const apiKey = process.env['ANTHROPIC_API_KEY'];
        if (!apiKey) {
          res.writeHead(500);
          res.end('ANTHROPIC_API_KEY not set. Add it to .env in the repo root.');
          return;
        }

        // Read request body
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(chunk as Buffer);
        }
        const body = JSON.parse(Buffer.concat(chunks).toString());

        try {
          // Dynamic import so the SDK doesn't enter the client bundle
          const { default: Anthropic } = await import('@anthropic-ai/sdk');
          const client = new Anthropic({ apiKey });

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          });

          const stream = client.messages.stream({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 1024,
            system: body.system || '',
            messages: body.messages || [],
          });

          for await (const event of stream) {
            if (
              event.type === 'content_block_delta' &&
              event.delta.type === 'text_delta'
            ) {
              res.write(`data: ${JSON.stringify({ type: 'content_block_delta', delta: { text: event.delta.text } })}\n\n`);
            }
          }

          res.write('data: [DONE]\n\n');
          res.end();
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unknown error';
          if (!res.headersSent) {
            res.writeHead(500);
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
