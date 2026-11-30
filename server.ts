import express from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { aiStyleProvider, AIProviderError, ChatStyleRequest } from './server/ai/provider.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Maximum allowed uploaded image binary size (5 MB per PRD §6.2)
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

// Simple sliding-window rate limiter per IP for AI endpoints
const rateLimitMap = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 25;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateLimitMap.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(ip, timestamps);
  return true;
}

function isSafeExternalUrl(rawUrl: string): { safe: boolean; parsed?: URL; reason?: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { safe: false, reason: 'Only HTTP and HTTPS destinations are supported.' };
    }
    const host = parsed.hostname.toLowerCase();
    const blockedHosts = new Set(['localhost', '0.0.0.0', '::1', '[::1]']);
    if (
      blockedHosts.has(host) ||
      host.endsWith('.local') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return { safe: false, reason: 'Private or internal network destinations are blocked.' };
    }
    return { safe: true, parsed };
  } catch {
    return { safe: false, reason: 'Malformed destination URL.' };
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '8mb' }));

  // Health & service-status endpoint (no secrets exposed)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiAvailable: aiStyleProvider.isConfigured(),
      provider: aiStyleProvider.name,
      timestamp: new Date().toISOString(),
    });
  });

  // Main conversational styling & multimodal image analysis endpoint
  app.post('/api/chat', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({
        error: 'Too many styling requests. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      });
    }

    const body = req.body as Partial<ChatStyleRequest> | undefined;
    if (!body || typeof body.message !== 'string') {
      return res.status(400).json({ error: 'A message string is required.', code: 'INVALID_INPUT' });
    }

    const message = body.message.trim();
    if (!message || message.length > 4000) {
      return res.status(400).json({
        error: 'Message must be between 1 and 4000 characters.',
        code: 'INVALID_INPUT',
      });
    }

    const region = body.region && typeof body.region.code === 'string'
      ? {
          code: String(body.region.code).slice(0, 10),
          name: String(body.region.name || body.region.code).slice(0, 60),
          currency: String(body.region.currency || 'USD').slice(0, 10),
          symbol: String(body.region.symbol || '$').slice(0, 6),
        }
      : { code: 'US', name: 'United States', currency: 'USD', symbol: '$' };

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is { role: 'user' | 'assistant'; content: string } =>
              Boolean(h) && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string'
          )
          .slice(-12)
          .map((h) => ({ role: h.role, content: h.content.slice(0, 4000) }))
      : [];

    let imageInput: ChatStyleRequest['image'] | undefined;
    if (body.image) {
      if (
        typeof body.image.mimeType !== 'string' ||
        typeof body.image.base64Data !== 'string' ||
        !ALLOWED_IMAGE_MIME_TYPES.has(body.image.mimeType)
      ) {
        return res.status(400).json({
          error: 'Unsupported image format. Please upload JPEG, PNG, WebP, or GIF up to 5 MB.',
          code: 'UNSUPPORTED_IMAGE',
        });
      }
      const approxBytes = Math.ceil((body.image.base64Data.length * 3) / 4);
      if (approxBytes > MAX_IMAGE_BYTES) {
        return res.status(400).json({
          error: 'Image exceeds the 5 MB maximum upload size limit.',
          code: 'IMAGE_TOO_LARGE',
        });
      }
      imageInput = {
        mimeType: body.image.mimeType,
        base64Data: body.image.base64Data,
      };
    }

    try {
      const result = await aiStyleProvider.generateStyleGuidance({
        message,
        history,
        region,
        preferences: body.preferences,
        feedbackContext: body.feedbackContext,
        image: imageInput,
      });

      return res.json(result);
    } catch (err: unknown) {
      if (err instanceof AIProviderError) {
        return res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
      }
      console.error('Unexpected /api/chat error:', err);
      return res.status(503).json({
        error: 'The AI styling service is temporarily unavailable. Please retry shortly.',
        code: 'AI_UNAVAILABLE',
      });
    } finally {
      // PRD §6.2 & §12.2: Immediately discard image payload from server memory after analysis
      if (imageInput) {
        imageInput.base64Data = '';
        imageInput = undefined;
      }
      if (req.body && typeof req.body === 'object' && 'image' in req.body) {
        req.body.image = undefined;
      }
    }
  });

  // Transparent affiliate & retailer redirect mechanism (PRD §10.3)
  app.get('/api/go', (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const product = typeof req.query.product === 'string' ? req.query.product.slice(0, 140) : 'Selected Fashion Item';
    const retailer = typeof req.query.retailer === 'string' ? req.query.retailer.slice(0, 80) : '';
    const isAffiliate = req.query.affiliate === '1' || req.query.affiliate === 'true';

    const validation = isSafeExternalUrl(rawUrl);
    if (!validation.safe || !validation.parsed) {
      return res.status(400).send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invalid Destination — Wearly</title></head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;">
  <div style="max-width:440px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;">
    <h1 style="font-size:18px;margin:0 0 8px;">Destination blocked for your safety</h1>
    <p style="font-size:14px;color:#475569;margin:0 0 18px;">${escapeHtml(validation.reason || 'Invalid URL.')}</p>
    <a href="/" style="display:inline-block;background:#0f172a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:10px;font-size:14px;font-weight:500;">Return to Wearly</a>
  </div>
</body>
</html>`);
    }

    const destinationUrl = validation.parsed.toString();
    const displayHost = validation.parsed.hostname;
    const retailerLabel = retailer || displayHost;

    // Preserves destination & affiliate attribution transparently without obscuring retailer URL
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Leaving Wearly for ${escapeHtml(retailerLabel)}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;">
  <main style="width:100%;max-width:480px;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;padding:28px;box-shadow:0 8px 30px rgba(15,23,42,0.06);">
    <div style="font-size:13px;font-weight:600;color:#2563eb;margin-bottom:8px;">Wearly Transparent Redirect</div>
    <h1 style="font-size:20px;line-height:1.3;margin:0 0 8px;">Continue to ${escapeHtml(retailerLabel)}</h1>
    <p style="font-size:14px;color:#475569;line-height:1.5;margin:0 0 16px;">
      You are opening <strong>${escapeHtml(product)}</strong> on <strong>${escapeHtml(displayHost)}</strong>.
    </p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;font-size:12px;color:#334155;word-break:break-all;margin-bottom:16px;">
      Destination: ${escapeHtml(destinationUrl)}
    </div>
    <p style="font-size:12px;color:#64748b;line-height:1.5;margin:0 0 20px;">
      ${
        isAffiliate
          ? 'Affiliate disclosure: Wearly may earn a commission from qualifying purchases at no extra cost to you. Affiliate status never affects recommendation order.'
          : 'Direct link: Wearly receives no affiliate commission from this retailer. Product prices and stock may change at the destination.'
      }
    </p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;">
      <a href="${escapeHtml(destinationUrl)}" rel="noopener noreferrer sponsored" style="flex:1;text-align:center;background:#0f172a;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:10px;font-size:14px;font-weight:600;">Continue to retailer &rarr;</a>
      <a href="javascript:history.back()" style="text-align:center;background:#f1f5f9;color:#0f172a;text-decoration:none;padding:12px 16px;border-radius:10px;font-size:14px;font-weight:500;">Go back</a>
    </div>
  </main>
</body>
</html>`);
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Wearly server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Wearly server:', err);
  process.exit(1);
});
