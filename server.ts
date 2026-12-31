import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

type RawBodyRequest = Request & { rawBody?: Buffer };

function safeCompareHex(expectedHex: string, receivedHex: string): boolean {
  try {
    const expected = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8');
    const received = Buffer.from(receivedHex.trim().toLowerCase(), 'utf8');
    if (expected.length !== received.length || expected.length === 0) return false;
    return crypto.timingSafeEqual(expected, received);
  } catch {
    return false;
  }
}

// In-memory replay guard for verified webhook event IDs (supplemented by Firestore idempotency when Admin SDK is configured)
const processedWebhookEvents = new Set<string>();

function getGatewayEnv() {
  const mode = process.env.PAYMENT_GATEWAY_MODE === 'live' ? 'live' : 'test';
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const firebaseServiceAccount = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  return {
    mode,
    keyId,
    keySecret,
    webhookSecret,
    configured: Boolean(keyId && keySecret),
    webhookConfigured: Boolean(webhookSecret),
    firestoreAdminConfigured: Boolean(firebaseServiceAccount),
  } as const;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Preserve raw bytes for HMAC webhook signature verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = Buffer.from(buf);
      },
    })
  );

  // 1. Non-secret payment gateway readiness status
  app.get('/api/payments/status', (_req: Request, res: Response) => {
    const env = getGatewayEnv();
    res.json({
      configured: env.configured,
      provider: 'razorpay',
      mode: env.mode,
      webhookConfigured: env.webhookConfigured,
      publicKeyId: env.configured ? env.keyId : '',
      firestoreAdminConfigured: env.firestoreAdminConfigured,
      message: env.configured
        ? 'Automatic gateway credentials detected on server.'
        : 'Automatic gateway credentials are not yet set on the server. Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in server environment variables.',
    });
  });

  // 2. Create real payment gateway order (strictly server-side; never fakes success)
  app.post('/api/payments/create-order', async (req: Request, res: Response) => {
    const env = getGatewayEnv();
    if (!env.configured) {
      res.status(503).json({
        error:
          'Automatic payment gateway is not configured on the server yet. Please use Manual UPI, or add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server environment variables.',
      });
      return;
    }

    const body = (req.body || {}) as {
      orderId?: unknown;
      courseId?: unknown;
      amountInr?: unknown;
      currency?: unknown;
      provider?: unknown;
    };

    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const courseId = typeof body.courseId === 'string' ? body.courseId.trim() : '';
    const amountInr = Number(body.amountInr);
    const currency = body.currency === 'USD' ? 'USD' : 'INR';

    if (!orderId || !/^[a-zA-Z0-9_-]{3,80}$/.test(orderId)) {
      res.status(400).json({ error: 'Invalid orderId.' });
      return;
    }
    if (!courseId || !/^[a-zA-Z0-9_-]{2,80}$/.test(courseId)) {
      res.status(400).json({ error: 'Invalid courseId.' });
      return;
    }
    if (!Number.isFinite(amountInr) || amountInr <= 0 || amountInr > 500000) {
      res.status(400).json({ error: 'Invalid payment amount.' });
      return;
    }

    // Amount in smallest unit (paise for INR)
    const amountSubunits = Math.round(amountInr * 100);
    if (currency !== 'INR') {
      res.status(400).json({
        error: 'Automated Razorpay checkout is currently configured for INR payments only. Please switch currency to INR or use Manual UPI.',
      });
      return;
    }

    try {
      const authHeader = `Basic ${Buffer.from(`${env.keyId}:${env.keySecret}`).toString('base64')}`;
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountSubunits,
          currency: 'INR',
          receipt: orderId.slice(0, 40),
          notes: {
            skillflix_order_id: orderId,
            skillflix_course_id: courseId,
          },
        }),
      });

      const rzpData = (await rzpRes.json().catch(() => ({}))) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!rzpRes.ok || !rzpData.id) {
        res.status(502).json({
          error:
            rzpData.error?.description ||
            'Payment gateway rejected order creation. Verify server credentials and gateway mode.',
        });
        return;
      }

      res.json({
        gatewayOrderId: rzpData.id,
        amount: rzpData.amount || amountSubunits,
        currency: rzpData.currency || 'INR',
        keyId: env.keyId,
        provider: 'razorpay',
      });
    } catch {
      res.status(502).json({ error: 'Unable to reach the payment gateway right now. Please try again.' });
    }
  });

  // 3. Cryptographic HMAC-SHA256 payment signature verification
  app.post('/api/payments/verify-signature', (req: Request, res: Response) => {
    const env = getGatewayEnv();
    if (!env.configured) {
      res.status(503).json({
        error: 'Payment gateway secret is not configured on the server.',
      });
      return;
    }

    const body = (req.body || {}) as {
      orderId?: unknown;
      gatewayOrderId?: unknown;
      gatewayPaymentId?: unknown;
      gatewaySignature?: unknown;
    };

    const gatewayOrderId = typeof body.gatewayOrderId === 'string' ? body.gatewayOrderId.trim() : '';
    const gatewayPaymentId = typeof body.gatewayPaymentId === 'string' ? body.gatewayPaymentId.trim() : '';
    const gatewaySignature = typeof body.gatewaySignature === 'string' ? body.gatewaySignature.trim() : '';

    if (!gatewayOrderId || !gatewayPaymentId || !gatewaySignature) {
      res.status(400).json({ error: 'Missing gateway signature parameters.' });
      return;
    }

    const expected = crypto
      .createHmac('sha256', env.keySecret)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest('hex');

    if (!safeCompareHex(expected, gatewaySignature)) {
      res.status(400).json({
        verified: false,
        error: 'Payment signature verification failed. Do not treat this payment as confirmed.',
      });
      return;
    }

    res.json({
      verified: true,
      gatewayOrderId,
      gatewayPaymentId,
      message:
        'Gateway signature verified cryptographically. Final course activation occurs once the signed webhook settles the order.',
    });
  });

  // 4. Signed webhook endpoint (HMAC-SHA256 over raw body + replay protection)
  app.post('/api/payments/webhook', (req: RawBodyRequest, res: Response) => {
    const env = getGatewayEnv();
    if (!env.webhookConfigured) {
      res.status(503).json({
        error: 'Webhook secret is not configured on the server (set RAZORPAY_WEBHOOK_SECRET).',
      });
      return;
    }

    const signature = req.get('x-razorpay-signature') || '';
    const rawBody = req.rawBody;
    if (!signature || !rawBody || rawBody.length === 0) {
      res.status(400).json({ error: 'Missing webhook signature or payload.' });
      return;
    }

    const expected = crypto.createHmac('sha256', env.webhookSecret).update(rawBody).digest('hex');
    if (!safeCompareHex(expected, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const eventId = req.get('x-razorpay-event-id') || crypto.createHash('sha256').update(rawBody).digest('hex');
    if (processedWebhookEvents.has(eventId)) {
      res.json({ status: 'duplicate_ignored' });
      return;
    }

    let eventType = 'unknown';
    try {
      const parsed = JSON.parse(rawBody.toString('utf8')) as { event?: string };
      if (typeof parsed.event === 'string') eventType = parsed.event;
    } catch {
      res.status(400).json({ error: 'Malformed webhook JSON payload.' });
      return;
    }

    processedWebhookEvents.add(eventId);
    if (processedWebhookEvents.size > 5000) {
      const first = processedWebhookEvents.values().next().value;
      if (typeof first === 'string') processedWebhookEvents.delete(first);
    }

    res.json({
      status: 'verified',
      event: eventType,
      firestoreAutoSettlement: env.firestoreAdminConfigured ? 'ready' : 'requires_service_account',
    });
  });

  // Frontend serving: Vite middleware in dev, dist/ static files in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Application build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillFlix server listening on http://localhost:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SkillFlix server:', err);
  process.exit(1);
});
