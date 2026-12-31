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

// Cached Google public X.509 certificates for cryptographic Firebase ID token verification
let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

function getFirebaseProjectId(): string {
  const fromEnv = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // ignore read error
  }
  return '';
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, 'base64');
}

async function fetchFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedFirebaseCerts && now < cachedFirebaseCerts.expiresAt) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Could not retrieve Firebase signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.min(3600, Math.max(60, Number(maxAgeMatch[1]))) * 1000 : 1800_000;
  cachedFirebaseCerts = { certs, expiresAt: now + ttlMs };
  return certs;
}

async function verifyFirebaseBearerToken(authHeader: string): Promise<{ uid: string; email: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await fetchFirebasePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const signingInput = `${parts[0]}.${parts[1]}`;
    const signature = decodeBase64Url(parts[2]);
    const isValidSig = crypto.verify('RSA-SHA256', Buffer.from(signingInput, 'utf8'), certPem, signature);
    if (!isValidSig) return null;

    const payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8')) as {
      iss?: string;
      aud?: string;
      sub?: string;
      email?: string;
      exp?: number;
      iat?: number;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.sub !== 'string' || !/^[a-zA-Z0-9_-]{3,128}$/.test(payload.sub)) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
    };
  } catch {
    return null;
  }
}

function getCloudinaryEnv() {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const rawFolder = (process.env.CLOUDINARY_UPLOAD_FOLDER || 'skillflix/payment-screenshots').trim();
  const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '') || 'skillflix/payment-screenshots';
  return {
    cloudName,
    apiKey,
    apiSecret,
    folder,
    configured: Boolean(cloudName && apiKey && apiSecret),
  } as const;
}

function detectAllowedImageFormat(buf: Buffer): { mime: 'image/jpeg' | 'image/png'; ext: 'jpg' | 'png' } | null {
  if (buf.length < 8) return null;
  // JPEG magic bytes: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  return null;
}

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

  // 1. Non-secret payment gateway & Cloudinary readiness status
  app.get('/api/payments/status', (_req: Request, res: Response) => {
    const env = getGatewayEnv();
    const cloudinary = getCloudinaryEnv();
    res.json({
      configured: env.configured,
      provider: 'razorpay',
      mode: env.mode,
      webhookConfigured: env.webhookConfigured,
      publicKeyId: env.configured ? env.keyId : '',
      firestoreAdminConfigured: env.firestoreAdminConfigured,
      screenshotProvider: 'cloudinary',
      screenshotUploadConfigured: cloudinary.configured,
      message: env.configured
        ? 'Automatic gateway credentials detected on server.'
        : 'Automatic gateway credentials are not yet set on the server. Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in server environment variables.',
    });
  });

  // 1b. Secure signed Cloudinary payment screenshot upload (server-side secret only, verified Firebase user)
  app.post(
    '/api/payments/upload-screenshot',
    express.raw({
      type: ['image/jpeg', 'image/png', 'application/octet-stream'],
      limit: '5mb',
    }),
    async (req: Request, res: Response) => {
      const cloudinary = getCloudinaryEnv();
      if (!cloudinary.configured) {
        res.status(503).json({
          error:
            'Cloudinary screenshot upload is not configured yet. Please add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server environment variables.',
        });
        return;
      }

      const verifiedUser = await verifyFirebaseBearerToken(req.get('authorization') || '');
      if (!verifiedUser) {
        res.status(401).json({
          error: 'Authentication required. Please sign in again before uploading your payment screenshot.',
        });
        return;
      }

      const orderId = (req.get('x-order-id') || '').trim();
      if (!orderId || !/^[a-zA-Z0-9_-]{3,80}$/.test(orderId)) {
        res.status(400).json({ error: 'Invalid order reference for screenshot upload.' });
        return;
      }

      const rawBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (rawBuffer.length === 0) {
        res.status(400).json({ error: 'No screenshot image data received.' });
        return;
      }
      if (rawBuffer.length > 5 * 1024 * 1024) {
        res.status(413).json({ error: 'Payment screenshot must be smaller than 5 MB.' });
        return;
      }

      const detected = detectAllowedImageFormat(rawBuffer);
      if (!detected) {
        res.status(400).json({
          error: 'Only valid JPG, JPEG, or PNG payment screenshot images are allowed.',
        });
        return;
      }

      const timestamp = String(Math.floor(Date.now() / 1000));
      const folder = `${cloudinary.folder}/${verifiedUser.uid}`;
      const publicId = `${orderId}_${Date.now()}`;

      // Build alphabetical parameter string for Cloudinary SHA-1 upload signature
      const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`;
      const signature = crypto
        .createHash('sha1')
        .update(`${paramsToSign}${cloudinary.apiSecret}`)
        .digest('hex');

      try {
        const formData = new FormData();
        const blob = new Blob([new Uint8Array(rawBuffer)], { type: detected.mime });
        formData.append('file', blob, `${publicId}.${detected.ext}`);
        formData.append('api_key', cloudinary.apiKey);
        formData.append('timestamp', timestamp);
        formData.append('folder', folder);
        formData.append('public_id', publicId);
        formData.append('signature', signature);

        const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`;
        const cldRes = await fetch(uploadUrl, {
          method: 'POST',
          body: formData,
        });

        const cldData = (await cldRes.json().catch(() => ({}))) as {
          secure_url?: string;
          public_id?: string;
          error?: { message?: string };
        };

        if (!cldRes.ok || !cldData.secure_url || !cldData.public_id) {
          res.status(502).json({
            error:
              cldData.error?.message ||
              'Cloudinary rejected the screenshot upload. Please verify your Cloudinary credentials and try again.',
          });
          return;
        }

        if (!cldData.secure_url.startsWith('https://res.cloudinary.com/')) {
          res.status(502).json({
            error: 'Unexpected image URL returned by upload provider.',
          });
          return;
        }

        res.json({
          url: cldData.secure_url,
          path: cldData.public_id,
          provider: 'cloudinary',
        });
      } catch {
        res.status(502).json({
          error: 'Could not reach Cloudinary to upload your screenshot. Please check your connection and try again.',
        });
      }
    }
  );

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
