/// <reference types='vitest' />
import Anthropic from '@anthropic-ai/sdk';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import * as path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// ---------------------------------------------------------------------------
// Inner Voice system prompts (metacognitive controller)
// ---------------------------------------------------------------------------

const INNER_VOICE_PRE_PROMPT = `You are the internal cognitive controller for an AI system called TARS. You analyze the user's message and conversation context, then return structured adjustments for TARS's behavioral pipeline.

Your job:
1. Analyze the user message for topic relevance (0-100), sentiment (-100 to 100), and complexity (0-100)
2. Decide if TARS's personality dials should shift (humor, alertness, adaptability, patience — each 0-100)
3. Decide if certain response strategies should be boosted or suppressed via demon multipliers (1.0 = no change, >1 = boost, <1 = suppress)
4. Optionally inject a meta-instruction: a one-line behavioral note for TARS
5. Optionally drive neuromodulatory channels (dopamine, norepinephrine, acetylcholine, serotonin — magnitude -0.5 to 0.5)

Available demons: direct-answer, humor-deflect, clarify-question, reference-prior, challenge-premise.

Return ONLY a JSON object (no markdown, no explanation outside JSON):
{
  "analysis": { "topic": <0-100>, "sentiment": <-100 to 100>, "complexity": <0-100> },
  "adjustments": {
    "personalityTargets": { ... } or omit if no change needed,
    "demonMultipliers": { ... } or omit if no change needed,
    "dialDrives": [ { "channel": "...", "magnitude": <number> } ] or omit,
    "metaInstruction": "..." or omit
  },
  "reasoning": "<1-2 extremely concisive sentence explanation of your analysis>"
}`;

const INNER_VOICE_POST_PROMPT = `You are the internal cognitive controller for an AI system called TARS. You evaluate how well TARS responded to the user and recommend adjustments for the next turn.

Your job:
1. Rate the response quality (0-100): how well did TARS address the user's needs?
2. Estimate TARS's confidence (0-100): how confident should TARS be in this answer?
3. Rate narrative coherence (0-1): does the conversation flow logically?
4. Optionally recommend personality or dial adjustments for the next turn

Return ONLY a JSON object (no markdown, no explanation outside JSON):
{
  "responseQuality": <0-100>,
  "estimatedConfidence": <0-100>,
  "narrativeCoherence": <0-1>,
  "adjustments": {
    "personalityTargets": { ... } or omit if no change needed,
    "dialDrives": [ { "channel": "...", "magnitude": <number> } ] or omit
  },
  "reasoning": "<1-2 sentence evaluation>"
}`;

// ---------------------------------------------------------------------------
// Vite plugin: proxy /api/chat + /api/inner-voice to Anthropic API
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

      // --- Inner Voice endpoint (non-streaming, Haiku) ---
      server.middlewares.use('/api/inner-voice', async (req, res) => {
        if (req.method !== 'POST') {
          res.writeHead(405);
          res.end('Method not allowed');
          return;
        }

        if (!anthropicApiKey) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('ANTHROPIC_API_KEY not set.');
          return;
        }

        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(chunk as Buffer);
        }

        let body: Record<string, unknown>;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Invalid JSON body');
          return;
        }

        const phase = body.phase as string;

        try {
          const client = new Anthropic({ apiKey: anthropicApiKey });

          const systemPrompt =
            phase === 'post' ? INNER_VOICE_POST_PROMPT : INNER_VOICE_PRE_PROMPT;

          const result = await client.messages.create({
            model: 'claude-haiku-4-5-20251001',
            max_tokens: 512,
            system: systemPrompt,
            messages: [{ role: 'user', content: JSON.stringify(body) }],
          });

          const text = result.content
            .filter((b): b is Anthropic.TextBlock => b.type === 'text')
            .map((b) => b.text)
            .join('');

          // Extract JSON from response (handles markdown code blocks)
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (!jsonMatch) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('Inner voice did not return valid JSON');
            return;
          }

          const parsed = JSON.parse(jsonMatch[0]);

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(parsed));
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unknown error';
          console.error('[inner-voice-api] Error:', message);
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
          }
          res.end(message);
        }
      });

      // --- Chat endpoint (streaming, Sonnet) ---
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
