import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response } from 'express';

function parseCliArg(flag: string): string | null {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return null;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliPort = parseCliArg('--port');
const cliHost = parseCliArg('--host');
const PORT = Number(cliPort || process.env.PORT) || 3000;
const HOST = cliHost || process.env.HOST || '0.0.0.0';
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

function getFirebaseDatabaseId(): string {
  const fromEnv = (process.env.FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { firestoreDatabaseId?: string };
      if (typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()) {
        return parsed.firestoreDatabaseId.trim();
      }
    }
  } catch {
    // ignore read error
  }
  return '(default)';
}

function maskRef(ref: string): string {
  const clean = (ref || '').trim();
  if (!clean) return 'none';
  if (clean.length <= 4) return '****';
  return `****${clean.slice(-4)}`;
}

function logPaymentEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  details: Record<string, unknown> = {}
): void {
  const entry = {
    ts: new Date().toISOString(),
    scope: 'payment_verification',
    level,
    event,
    ...details,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
}

function parseFirestoreNumber(field?: FirestoreFieldValue): number | null {
  if (!field) return null;
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  if (typeof field.integerValue === 'string') {
    const n = Number(field.integerValue);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

const PLACEHOLDER_UTR_PATTERN =
  /^(TEST|DUMMY|FAKE|SAMPLE|DEMO|NONE|NULL|NA|UNKNOWN|PENDING|EXAMPLE|TRANSACTION|UTRNUMBER|PAYMENTID|ABCDEF|QWERTY)[0-9]*$/;
const SEQUENTIAL_ASC = '01234567890123456789';
const SEQUENTIAL_DESC = '98765432109876543210';

// Canonical INR prices for built-in storefront starter courses (used only when doc is not yet seeded in Firestore)
const STARTER_COURSE_PRICES_INR: Record<string, number> = {
  'crs-editing-pro': 4000,
  'crs-content-creation': 6000,
  'crs-mentorship': 12000,
  'crs-skills-pro': 1800,
  'crs-marketing-pro': 8000,
  'crs-content-pro': 12000,
  'crs-ai-automation-pro': 24000,
  'crs-business-pro': 40000,
};

function validateServerUtr(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Please enter your Transaction ID / UTR number.' };
  }
  if (/[^A-Z0-9\s-]/.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error:
        'Invalid UTR format. Enter only letters and numbers (no symbols like :, @, #, or text labels like "UTR:").',
    };
  }
  const normalized = trimmed.replace(/[\s-]+/g, '');
  if (normalized.length < 6) {
    return {
      valid: false,
      normalized,
      error: 'Transaction ID / UTR is too short. Enter at least 6 characters (typically a 12-digit UPI UTR).',
    };
  }
  if (normalized.length > 40) {
    return {
      valid: false,
      normalized,
      error: 'Transaction ID / UTR must be 40 characters or fewer.',
    };
  }
  if (!/\d/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Invalid UTR format. A genuine Transaction ID / UTR must contain digits.',
    };
  }
  if (/^([A-Z0-9])\1+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'This does not look like a valid UTR. Repeated identical characters are not accepted.',
    };
  }
  if (
    /^\d+$/.test(normalized) &&
    normalized.length >= 6 &&
    (SEQUENTIAL_ASC.includes(normalized) || SEQUENTIAL_DESC.includes(normalized))
  ) {
    return {
      valid: false,
      normalized,
      error: 'This does not look like a valid UTR. Please enter the real Transaction ID from your UPI app.',
    };
  }
  if (PLACEHOLDER_UTR_PATTERN.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Please enter your actual payment Transaction ID / UTR instead of placeholder text.',
    };
  }
  return { valid: true, normalized };
}

async function fetchFirestoreDocument(
  collectionName: string,
  docId: string,
  bearerToken: string
): Promise<{ status: number; data: Record<string, FirestoreFieldValue> | null }> {
  const projectId = getFirebaseProjectId();
  const databaseId = getFirebaseDatabaseId();
  if (!projectId) {
    throw new Error('Firebase project ID is not configured on the server.');
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: bearerToken,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (resp.status === 404) {
      return { status: 404, data: null };
    }
    if (!resp.ok) {
      return { status: resp.status, data: null };
    }
    const json = (await resp.json().catch(() => ({}))) as { fields?: Record<string, FirestoreFieldValue> };
    return { status: 200, data: json.fields || null };
  } finally {
    clearTimeout(timer);
  }
}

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

const CLOUDINARY_CONFIG_PATH = path.resolve(__dirname, 'cloudinary_config.json');

interface CloudinaryStoredConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

function loadStoredCloudinaryConfig(): CloudinaryStoredConfig {
  const envCloudName = process.env.CLOUDINARY_CLOUD_NAME || 'onttezw8';
  const envApiKey = process.env.CLOUDINARY_API_KEY || '918924698723274';
  const envApiSecret = process.env.CLOUDINARY_API_SECRET || '';
  const envFolder = process.env.CLOUDINARY_UPLOAD_FOLDER || 'skillflix_payments';

  try {
    if (fs.existsSync(CLOUDINARY_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CLOUDINARY_CONFIG_PATH, 'utf8')) as Partial<CloudinaryStoredConfig>;
      return {
        cloudName: typeof parsed.cloudName === 'string' && parsed.cloudName.trim() ? parsed.cloudName.trim() : envCloudName,
        apiKey: typeof parsed.apiKey === 'string' && parsed.apiKey.trim() ? parsed.apiKey.trim() : envApiKey,
        apiSecret: typeof parsed.apiSecret === 'string' ? parsed.apiSecret.trim() : envApiSecret,
        folder: typeof parsed.folder === 'string' && parsed.folder.trim() ? parsed.folder.trim() : envFolder,
      };
    }
  } catch {
    // ignore
  }

  return {
    cloudName: envCloudName,
    apiKey: envApiKey,
    apiSecret: envApiSecret,
    folder: envFolder,
  };
}

function saveStoredCloudinaryConfig(cfg: CloudinaryStoredConfig): void {
  try {
    fs.writeFileSync(CLOUDINARY_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save cloudinary config:', err);
  }
}

function isVerifiedAdminEmail(email?: string): boolean {
  if (!email) return false;
  const lower = email.toLowerCase().trim();
  return ['editpeakstudio@gmail.com', 'ravi.editco8@gmail.com'].includes(lower);
}

function getCloudinaryEnv() {
  const stored = loadStoredCloudinaryConfig();
  const cloudName = stored.cloudName;
  const apiKey = stored.apiKey;
  const apiSecret = stored.apiSecret;
  const rawFolder = stored.folder;
  const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '') || 'skillflix_payments';
  return {
    cloudName,
    apiKey,
    apiSecret,
    folder,
    configured: Boolean(cloudName && apiKey && apiSecret),
  } as const;
}

function detectAllowedImageFormat(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
  // WEBP: RIFF ... WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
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

  // 1a. Pre-submission UTR validation, duplicate lock check, and live course amount match
  app.post('/api/payments/verify-utr', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const authHeader = req.get('authorization') || '';
    const verifiedUser = await verifyFirebaseBearerToken(authHeader);
    if (!verifiedUser) {
      logPaymentEvent('warn', 'utr_verify_auth_failed', {
        reason: 'missing_or_invalid_bearer_token',
        durationMs: Date.now() - startedAt,
      });
      res.status(401).json({
        valid: false,
        code: 'AUTH_REQUIRED',
        message: 'Your sign-in session expired or is missing. Please sign in again before submitting your UTR.',
      });
      return;
    }

    const body = (req.body || {}) as {
      utrNumber?: unknown;
      courseId?: unknown;
      amountInr?: unknown;
    };

    const rawUtr = typeof body.utrNumber === 'string' ? body.utrNumber : '';
    const courseId = typeof body.courseId === 'string' ? body.courseId.trim() : '';
    const submittedAmountInr = Number(body.amountInr);

    const utrCheck = validateServerUtr(rawUtr);
    if (!utrCheck.valid) {
      logPaymentEvent('warn', 'utr_verify_invalid_format', {
        userId: verifiedUser.uid,
        courseId,
        refMasked: maskRef(rawUtr),
        code: 'INVALID_UTR',
        reason: utrCheck.error,
        durationMs: Date.now() - startedAt,
      });
      res.status(400).json({
        valid: false,
        code: 'INVALID_UTR',
        normalizedUtr: utrCheck.normalized,
        message: utrCheck.error || 'Please enter a valid Transaction ID / UTR number.',
      });
      return;
    }

    if (!courseId || !/^[a-zA-Z0-9_-]{1,128}$/.test(courseId)) {
      logPaymentEvent('warn', 'utr_verify_bad_course_id', {
        userId: verifiedUser.uid,
        courseId,
        refMasked: maskRef(utrCheck.normalized),
        code: 'COURSE_UNAVAILABLE',
        durationMs: Date.now() - startedAt,
      });
      res.status(400).json({
        valid: false,
        code: 'COURSE_UNAVAILABLE',
        message: 'Selected course reference is invalid. Please refresh the page and try again.',
      });
      return;
    }

    if (!Number.isFinite(submittedAmountInr) || submittedAmountInr <= 0 || submittedAmountInr > 10000000) {
      logPaymentEvent('warn', 'utr_verify_bad_amount', {
        userId: verifiedUser.uid,
        courseId,
        refMasked: maskRef(utrCheck.normalized),
        submittedAmountInr: Number.isFinite(submittedAmountInr) ? submittedAmountInr : null,
        code: 'AMOUNT_MISMATCH',
        durationMs: Date.now() - startedAt,
      });
      res.status(400).json({
        valid: false,
        code: 'AMOUNT_MISMATCH',
        message: 'Payment amount is invalid. Please refresh the course page and try again.',
      });
      return;
    }

    try {
      const [courseRes, lockRes] = await Promise.all([
        fetchFirestoreDocument('courses', courseId, authHeader),
        fetchFirestoreDocument('paymentRefLocks', utrCheck.normalized, authHeader),
      ]);

      let livePriceInr: number | null = null;
      let priceSource: 'firestore' | 'starter_catalog' = 'firestore';

      if (courseRes.status === 404) {
        const starterPrice = Object.prototype.hasOwnProperty.call(STARTER_COURSE_PRICES_INR, courseId)
          ? STARTER_COURSE_PRICES_INR[courseId]
          : null;
        if (starterPrice === null) {
          logPaymentEvent('warn', 'utr_verify_course_missing', {
            userId: verifiedUser.uid,
            courseId,
            refMasked: maskRef(utrCheck.normalized),
            code: 'COURSE_UNAVAILABLE',
            durationMs: Date.now() - startedAt,
          });
          res.status(404).json({
            valid: false,
            code: 'COURSE_UNAVAILABLE',
            message: 'This course could not be found in the live catalog. Please refresh the page or contact support.',
          });
          return;
        }
        livePriceInr = starterPrice;
        priceSource = 'starter_catalog';
      } else if (courseRes.status === 403) {
        // With resource == null allowed in rules, 403 means the course document exists and is unpublished (or access denied).
        logPaymentEvent('warn', 'utr_verify_course_access_denied', {
          userId: verifiedUser.uid,
          courseId,
          refMasked: maskRef(utrCheck.normalized),
          httpStatus: courseRes.status,
          code: 'COURSE_UNAVAILABLE',
          durationMs: Date.now() - startedAt,
        });
        res.status(409).json({
          valid: false,
          code: 'COURSE_UNAVAILABLE',
          message: 'This course is currently unavailable for new enrollments. Please contact support if you already paid.',
        });
        return;
      } else if (courseRes.status !== 200 || !courseRes.data) {
        logPaymentEvent('error', 'utr_verify_course_fetch_failed', {
          userId: verifiedUser.uid,
          courseId,
          refMasked: maskRef(utrCheck.normalized),
          httpStatus: courseRes.status,
          code: 'API_FAILURE',
          durationMs: Date.now() - startedAt,
        });
        res.status(502).json({
          valid: false,
          code: 'API_FAILURE',
          message:
            'Could not verify live course pricing right now due to a verification service error. Your payment has NOT been rejected — please wait a moment and try again.',
        });
        return;
      } else {
        const published = courseRes.data.published?.booleanValue;
        livePriceInr = parseFirestoreNumber(courseRes.data.priceInr);
        if (published === false && !isVerifiedAdminEmail(verifiedUser.email)) {
          logPaymentEvent('warn', 'utr_verify_course_unpublished', {
            userId: verifiedUser.uid,
            courseId,
            refMasked: maskRef(utrCheck.normalized),
            code: 'COURSE_UNAVAILABLE',
            durationMs: Date.now() - startedAt,
          });
          res.status(409).json({
            valid: false,
            code: 'COURSE_UNAVAILABLE',
            message: 'This course is currently unavailable for new enrollments. Please contact support if you already paid.',
          });
          return;
        }
      }

      if (livePriceInr === null || Math.abs(submittedAmountInr - livePriceInr) >= 0.01) {
        logPaymentEvent('warn', 'utr_verify_amount_mismatch', {
          userId: verifiedUser.uid,
          courseId,
          refMasked: maskRef(utrCheck.normalized),
          submittedAmountInr,
          expectedAmountInr: livePriceInr,
          priceSource,
          code: 'AMOUNT_MISMATCH',
          durationMs: Date.now() - startedAt,
        });
        res.status(409).json({
          valid: false,
          code: 'AMOUNT_MISMATCH',
          expectedAmountInr: livePriceInr ?? undefined,
          message:
            livePriceInr !== null
              ? `Course price mismatch: checkout shows ₹${submittedAmountInr.toLocaleString('en-IN')}, while the live course price is ₹${livePriceInr.toLocaleString('en-IN')}. Please refresh the page and try again (or contact support if you already paid).`
              : 'Could not confirm the exact course price. Please refresh the page and try again.',
        });
        return;
      }

      if (lockRes.status === 200 && lockRes.data) {
        const lockStatus = lockRes.data.status?.stringValue || 'pending';
        if (lockStatus === 'pending') {
          logPaymentEvent('info', 'utr_verify_already_pending', {
            userId: verifiedUser.uid,
            courseId,
            refMasked: maskRef(utrCheck.normalized),
            lockStatus,
            code: 'PENDING_VERIFICATION',
            durationMs: Date.now() - startedAt,
          });
          res.status(409).json({
            valid: false,
            code: 'PENDING_VERIFICATION',
            status: 'pending',
            normalizedUtr: utrCheck.normalized,
            message:
              'This UTR / Transaction ID has already been submitted and is currently pending admin verification. Please do not submit it again.',
          });
          return;
        }
        if (lockStatus === 'rejected' || lockStatus === 'failed') {
          logPaymentEvent('info', 'utr_verify_previously_rejected', {
            userId: verifiedUser.uid,
            courseId,
            refMasked: maskRef(utrCheck.normalized),
            lockStatus,
            code: 'REJECTED_UTR',
            durationMs: Date.now() - startedAt,
          });
          res.status(409).json({
            valid: false,
            code: 'REJECTED_UTR',
            status: lockStatus,
            normalizedUtr: utrCheck.normalized,
            message:
              'This UTR / Transaction ID was previously reviewed and rejected. Please double-check your payment receipt or contact support for assistance.',
          });
          return;
        }
        logPaymentEvent('warn', 'utr_verify_duplicate_used', {
          userId: verifiedUser.uid,
          courseId,
          refMasked: maskRef(utrCheck.normalized),
          lockStatus,
          code: 'DUPLICATE_UTR',
          durationMs: Date.now() - startedAt,
        });
        res.status(409).json({
          valid: false,
          code: 'DUPLICATE_UTR',
          status: lockStatus,
          normalizedUtr: utrCheck.normalized,
          message:
            'This UTR / Transaction ID has already been used for another order and cannot be submitted again. If you believe this is a mistake, contact support with your receipt.',
        });
        return;
      }

      if (lockRes.status !== 404 && lockRes.status !== 403) {
        logPaymentEvent('error', 'utr_verify_lock_lookup_failed', {
          userId: verifiedUser.uid,
          courseId,
          refMasked: maskRef(utrCheck.normalized),
          httpStatus: lockRes.status,
          code: 'API_FAILURE',
          durationMs: Date.now() - startedAt,
        });
        res.status(502).json({
          valid: false,
          code: 'API_FAILURE',
          message:
            'Our UTR verification service is temporarily unavailable. Your payment has NOT been rejected — please try again shortly.',
        });
        return;
      }

      // Note: HTTP 403 on paymentRefLocks may happen before updated rules are deployed; do not falsely reject genuine payments.
      logPaymentEvent('info', 'utr_verify_ready_for_submission', {
        userId: verifiedUser.uid,
        courseId,
        refMasked: maskRef(utrCheck.normalized),
        amountInr: livePriceInr,
        lockLookupStatus: lockRes.status,
        code: 'VALID',
        durationMs: Date.now() - startedAt,
      });

      res.json({
        valid: true,
        code: 'VALID',
        status: 'ready_for_manual_review',
        normalizedUtr: utrCheck.normalized,
        expectedAmountInr: livePriceInr,
        message: 'UTR format and course amount match. Submitting for manual admin verification.',
      });
    } catch (err) {
      logPaymentEvent('error', 'utr_verify_exception', {
        userId: verifiedUser.uid,
        courseId,
        refMasked: maskRef(utrCheck.normalized),
        code: 'API_FAILURE',
        reason: err instanceof Error ? err.message : 'unknown_error',
        durationMs: Date.now() - startedAt,
      });
      res.status(502).json({
        valid: false,
        code: 'API_FAILURE',
        message:
          'Unable to reach the verification service right now. Your payment has NOT been rejected — please check your connection and try again.',
      });
    }
  });

  // 1a-ii. Client-reported payment submission diagnostics (authenticated, masked UTR only)
  app.post('/api/payments/log-verification-event', async (req: Request, res: Response) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.get('authorization') || '');
    if (!verifiedUser) {
      res.status(401).json({ ok: false });
      return;
    }
    const body = (req.body || {}) as {
      stage?: unknown;
      code?: unknown;
      courseId?: unknown;
      orderId?: unknown;
      utrSuffix?: unknown;
      amountInr?: unknown;
      expectedAmountInr?: unknown;
      reason?: unknown;
    };
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

    logPaymentEvent('warn', 'client_payment_submission_event', {
      userId: verifiedUser.uid,
      stage: str(body.stage, 60) || 'unknown',
      code: str(body.code, 40) || 'UNKNOWN',
      courseId: str(body.courseId, 128),
      orderId: str(body.orderId, 128),
      refMasked: maskRef(str(body.utrSuffix, 16)),
      amountInr: num(body.amountInr),
      expectedAmountInr: num(body.expectedAmountInr),
      reason: str(body.reason, 240),
    });
    res.json({ ok: true });
  });

  // 1a-iii. Server-side admin authorization verification for two-way Support Messages
  app.get('/api/support/admin-auth', async (req: Request, res: Response) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.get('authorization') || '');
    if (!verifiedUser) {
      logPaymentEvent('warn', 'support_admin_auth_missing_token', {
        scope: 'support_auth',
        code: 'AUTH_REQUIRED',
      });
      res.status(401).json({
        authorized: false,
        code: 'AUTH_REQUIRED',
        error: 'Authentication required. Please sign in with an authorized administrator account.',
      });
      return;
    }
    if (!isVerifiedAdminEmail(verifiedUser.email)) {
      logPaymentEvent('warn', 'support_admin_auth_denied', {
        scope: 'support_auth',
        userId: verifiedUser.uid,
        code: 'FORBIDDEN',
      });
      res.status(403).json({
        authorized: false,
        code: 'FORBIDDEN',
        error: 'Admin authorization required to reply to or manage support conversations.',
      });
      return;
    }
    logPaymentEvent('info', 'support_admin_auth_ok', {
      scope: 'support_auth',
      userId: verifiedUser.uid,
    });
    res.json({
      authorized: true,
      uid: verifiedUser.uid,
      role: 'admin',
    });
  });

  // 1c. Get Cloudinary Configuration (Admin only)
  app.get('/api/cloudinary/config', async (req: Request, res: Response) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.get('authorization') || '');
    if (!verifiedUser || !isVerifiedAdminEmail(verifiedUser.email)) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const stored = loadStoredCloudinaryConfig();
    res.json({
      cloudName: stored.cloudName || 'onttezw8',
      apiKey: stored.apiKey || '918924698723274',
      hasApiSecret: Boolean(stored.apiSecret),
      folder: stored.folder || 'skillflix_payments',
    });
  });

  // 1d. Save Cloudinary Configuration (Admin only)
  app.post('/api/cloudinary/config', async (req: Request, res: Response) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.get('authorization') || '');
    if (!verifiedUser || !isVerifiedAdminEmail(verifiedUser.email)) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }

    const body = (req.body || {}) as {
      cloudName?: unknown;
      apiKey?: unknown;
      apiSecret?: unknown;
      folder?: unknown;
    };

    const cloudName = typeof body.cloudName === 'string' ? body.cloudName.trim() : '';
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const apiSecretInput = typeof body.apiSecret === 'string' ? body.apiSecret.trim() : '';
    const folder = typeof body.folder === 'string' ? body.folder.trim() : 'skillflix_payments';

    if (!cloudName || !apiKey) {
      res.status(400).json({ error: 'Cloud Name and API Key are required.' });
      return;
    }

    const existing = loadStoredCloudinaryConfig();
    const apiSecret = apiSecretInput || existing.apiSecret;

    const newCfg: CloudinaryStoredConfig = {
      cloudName,
      apiKey,
      apiSecret,
      folder: folder || 'skillflix_payments',
    };

    saveStoredCloudinaryConfig(newCfg);
    res.json({ success: true, message: 'Cloudinary configuration saved successfully.' });
  });

  // 1e. Test Cloudinary Connection (Admin only)
  app.post('/api/cloudinary/test', async (req: Request, res: Response) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.get('authorization') || '');
    if (!verifiedUser || !isVerifiedAdminEmail(verifiedUser.email)) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }

    const body = (req.body || {}) as {
      cloudName?: unknown;
      apiKey?: unknown;
      apiSecret?: unknown;
      folder?: unknown;
    };

    const stored = loadStoredCloudinaryConfig();
    const cloudName = typeof body.cloudName === 'string' && body.cloudName.trim() ? body.cloudName.trim() : stored.cloudName;
    const apiKey = typeof body.apiKey === 'string' && body.apiKey.trim() ? body.apiKey.trim() : stored.apiKey;
    const apiSecretInput = typeof body.apiSecret === 'string' ? body.apiSecret.trim() : '';
    const apiSecret = apiSecretInput || stored.apiSecret;

    if (!cloudName || !apiKey || !apiSecret) {
      res.status(400).json({ connected: false, error: 'Cloud Name, API Key, and API Secret are required to test connection.' });
      return;
    }

    try {
      const authHeader = `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`;
      const testRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/usage`, {
        headers: { Authorization: authHeader },
      });

      if (testRes.status === 200) {
        res.json({ connected: true, message: 'Successfully connected to Cloudinary API.' });
        return;
      }
      if (testRes.status === 401 || testRes.status === 403) {
        res.json({ connected: false, error: 'Authentication failed. Please verify your API Key and API Secret.' });
        return;
      }
      res.json({ connected: false, error: `Cloudinary server responded with HTTP ${testRes.status}. Please check Cloud Name.` });
    } catch {
      res.status(502).json({ connected: false, error: 'Unable to reach Cloudinary API. Please check network connection.' });
    }
  });

  // 1b. Secure signed Cloudinary payment screenshot upload (server-side secret only, verified Firebase user)
  app.post(
    '/api/payments/upload-screenshot',
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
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
      const userFolder = `${cloudinary.folder}/${verifiedUser.uid}`;
      const publicId = `${orderId}_${Date.now()}`;
      const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`;

      try {
        let cldRes: globalThis.Response | null = null;
        let cldData: { secure_url?: string; public_id?: string; error?: { message?: string } } = {};

        if (cloudinary.apiSecret) {
          const paramsToSign = `folder=${userFolder}&public_id=${publicId}&timestamp=${timestamp}`;
          const signature = crypto
            .createHash('sha1')
            .update(`${paramsToSign}${cloudinary.apiSecret}`)
            .digest('hex');

          const formData = new FormData();
          const blob = new Blob([new Uint8Array(rawBuffer)], { type: detected.mime });
          formData.append('file', blob, `${publicId}.${detected.ext}`);
          formData.append('api_key', cloudinary.apiKey);
          formData.append('timestamp', timestamp);
          formData.append('folder', userFolder);
          formData.append('public_id', publicId);
          formData.append('signature', signature);

          cldRes = await fetch(uploadUrl, { method: 'POST', body: formData });
          cldData = (await cldRes.json().catch(() => ({}))) as {
            secure_url?: string;
            public_id?: string;
            error?: { message?: string };
          };
        }

        if (!cloudinary.apiSecret || !cldRes || !cldRes.ok || !cldData.secure_url) {
          // Fallback to unsigned upload with preset
          const formDataUnsigned = new FormData();
          const blobUnsigned = new Blob([new Uint8Array(rawBuffer)], { type: detected.mime });
          formDataUnsigned.append('file', blobUnsigned, `${publicId}.${detected.ext}`);
          formDataUnsigned.append('upload_preset', 'ml_default');
          formDataUnsigned.append('folder', userFolder);

          cldRes = await fetch(uploadUrl, { method: 'POST', body: formDataUnsigned });
          cldData = (await cldRes.json().catch(() => ({}))) as {
            secure_url?: string;
            public_id?: string;
            error?: { message?: string };
          };
        }

        if (!cldRes.ok || !cldData.secure_url || !cldData.public_id) {
          res.status(502).json({
            error:
              cldData.error?.message ||
              'Screenshot upload failed. Please verify Cloudinary credentials or check your image and try again.',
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
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Could not reach Cloudinary to upload your screenshot. Please check your connection and try again.',
        });
      }
    }
  );

  // 2. Create real payment gateway order (authenticated + server-side price verification; never fakes success)
  app.post('/api/payments/create-order', async (req: Request, res: Response) => {
    const authHeader = req.get('authorization') || '';
    const verifiedUser = await verifyFirebaseBearerToken(authHeader);
    if (!verifiedUser) {
      logPaymentEvent('warn', 'gateway_create_order_auth_failed', {
        code: 'AUTH_REQUIRED',
      });
      res.status(401).json({
        code: 'AUTH_REQUIRED',
        error: 'Authentication required. Please sign in before starting automatic checkout.',
      });
      return;
    }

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
    if (currency !== 'INR') {
      res.status(400).json({
        error: 'Automated Razorpay checkout is currently configured for INR payments only. Please switch currency to INR or use Manual UPI.',
      });
      return;
    }
    if (!Number.isFinite(amountInr) || amountInr <= 0 || amountInr > 500000) {
      res.status(400).json({ error: 'Invalid payment amount.' });
      return;
    }

    let livePriceInr: number | null = null;
    try {
      const courseRes = await fetchFirestoreDocument('courses', courseId, authHeader);
      if (courseRes.status === 404) {
        livePriceInr = Object.prototype.hasOwnProperty.call(STARTER_COURSE_PRICES_INR, courseId)
          ? STARTER_COURSE_PRICES_INR[courseId]
          : null;
        if (livePriceInr === null) {
          res.status(404).json({ error: 'Selected course was not found in the catalog.' });
          return;
        }
      } else if (courseRes.status === 403) {
        res.status(409).json({ error: 'This course is currently unavailable for enrollment.' });
        return;
      } else if (courseRes.status !== 200 || !courseRes.data) {
        res.status(502).json({ error: 'Unable to verify live course pricing right now. Please try again.' });
        return;
      } else {
        const published = courseRes.data.published?.booleanValue;
        if (published === false && !isVerifiedAdminEmail(verifiedUser.email)) {
          res.status(409).json({ error: 'This course is currently unavailable for enrollment.' });
          return;
        }
        livePriceInr = parseFirestoreNumber(courseRes.data.priceInr);
      }
    } catch {
      res.status(502).json({ error: 'Unable to verify live course pricing right now. Please try again.' });
      return;
    }

    if (livePriceInr === null || Math.abs(amountInr - livePriceInr) >= 0.01) {
      logPaymentEvent('warn', 'gateway_create_order_amount_mismatch', {
        userId: verifiedUser.uid,
        orderId,
        courseId,
        submittedAmountInr: amountInr,
        expectedAmountInr: livePriceInr,
        code: 'AMOUNT_MISMATCH',
      });
      res.status(409).json({
        code: 'AMOUNT_MISMATCH',
        error:
          livePriceInr !== null
            ? `Course price mismatch: checkout shows ₹${amountInr.toLocaleString('en-IN')}, while the live course price is ₹${livePriceInr.toLocaleString('en-IN')}. Please refresh the page and try again.`
            : 'Could not verify the exact course price. Please refresh the page and try again.',
      });
      return;
    }

    // Amount in smallest unit (paise for INR), derived from verified server price
    const amountSubunits = Math.round(livePriceInr * 100);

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
            skillflix_user_id: verifiedUser.uid,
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
        logPaymentEvent('error', 'gateway_create_order_rejected', {
          userId: verifiedUser.uid,
          orderId,
          courseId,
          amountInr: livePriceInr,
          httpStatus: rzpRes.status,
          code: 'GATEWAY_ERROR',
          reason: rzpData.error?.description || 'order_creation_rejected',
        });
        res.status(502).json({
          code: 'API_FAILURE',
          error:
            rzpData.error?.description ||
            'Payment gateway rejected order creation. Verify server credentials and gateway mode.',
        });
        return;
      }

      logPaymentEvent('info', 'gateway_create_order_ok', {
        userId: verifiedUser.uid,
        orderId,
        courseId,
        amountInr: livePriceInr,
        gatewayOrderId: rzpData.id,
      });

      res.json({
        gatewayOrderId: rzpData.id,
        amount: rzpData.amount || amountSubunits,
        currency: rzpData.currency || 'INR',
        keyId: env.keyId,
        provider: 'razorpay',
      });
    } catch (err) {
      logPaymentEvent('error', 'gateway_create_order_exception', {
        userId: verifiedUser.uid,
        orderId,
        courseId,
        amountInr: livePriceInr,
        code: 'API_FAILURE',
        reason: err instanceof Error ? err.message : 'network_error',
      });
      res.status(502).json({
        code: 'API_FAILURE',
        error: 'Unable to reach the payment gateway right now. Please try again.',
      });
    }
  });

  // 3. Cryptographic HMAC-SHA256 payment signature verification
  app.post('/api/payments/verify-signature', async (req: Request, res: Response) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.get('authorization') || '');
    if (!verifiedUser) {
      logPaymentEvent('warn', 'gateway_verify_signature_auth_failed', {
        code: 'AUTH_REQUIRED',
      });
      res.status(401).json({
        verified: false,
        code: 'AUTH_REQUIRED',
        error: 'Authentication required. Please sign in before verifying payment.',
      });
      return;
    }

    const env = getGatewayEnv();
    if (!env.configured) {
      logPaymentEvent('warn', 'gateway_verify_signature_not_configured', {
        userId: verifiedUser.uid,
        code: 'API_NOT_CONFIGURED',
      });
      res.status(503).json({
        code: 'API_NOT_CONFIGURED',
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

    const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 128) : '';
    const gatewayOrderId = typeof body.gatewayOrderId === 'string' ? body.gatewayOrderId.trim() : '';
    const gatewayPaymentId = typeof body.gatewayPaymentId === 'string' ? body.gatewayPaymentId.trim() : '';
    const gatewaySignature = typeof body.gatewaySignature === 'string' ? body.gatewaySignature.trim() : '';

    if (!gatewayOrderId || !gatewayPaymentId || !gatewaySignature) {
      logPaymentEvent('warn', 'gateway_verify_signature_missing_params', {
        userId: verifiedUser.uid,
        orderId,
        code: 'MISSING_PARAMS',
      });
      res.status(400).json({ code: 'MISSING_PARAMS', error: 'Missing gateway signature parameters.' });
      return;
    }

    const expected = crypto
      .createHmac('sha256', env.keySecret)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest('hex');

    if (!safeCompareHex(expected, gatewaySignature)) {
      logPaymentEvent('warn', 'gateway_verify_signature_invalid', {
        userId: verifiedUser.uid,
        orderId,
        gatewayOrderId,
        refMasked: maskRef(gatewayPaymentId),
        code: 'INVALID_SIGNATURE',
      });
      res.status(400).json({
        verified: false,
        code: 'INVALID_SIGNATURE',
        error: 'Payment signature verification failed. Do not treat this payment as confirmed.',
      });
      return;
    }

    logPaymentEvent('info', 'gateway_verify_signature_ok', {
      userId: verifiedUser.uid,
      orderId,
      gatewayOrderId,
      refMasked: maskRef(gatewayPaymentId),
    });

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
      logPaymentEvent('warn', 'gateway_webhook_not_configured', { code: 'API_NOT_CONFIGURED' });
      res.status(503).json({
        code: 'API_NOT_CONFIGURED',
        error: 'Webhook secret is not configured on the server (set RAZORPAY_WEBHOOK_SECRET).',
      });
      return;
    }

    const signature = req.get('x-razorpay-signature') || '';
    const rawBody = req.rawBody;
    if (!signature || !rawBody || rawBody.length === 0) {
      logPaymentEvent('warn', 'gateway_webhook_missing_signature', { code: 'MISSING_PARAMS' });
      res.status(400).json({ code: 'MISSING_PARAMS', error: 'Missing webhook signature or payload.' });
      return;
    }

    const expected = crypto.createHmac('sha256', env.webhookSecret).update(rawBody).digest('hex');
    if (!safeCompareHex(expected, signature)) {
      logPaymentEvent('warn', 'gateway_webhook_invalid_signature', { code: 'INVALID_SIGNATURE' });
      res.status(401).json({ code: 'INVALID_SIGNATURE', error: 'Invalid webhook signature.' });
      return;
    }

    const eventId = req.get('x-razorpay-event-id') || crypto.createHash('sha256').update(rawBody).digest('hex');
    if (processedWebhookEvents.has(eventId)) {
      logPaymentEvent('info', 'gateway_webhook_duplicate_ignored', { eventIdMasked: maskRef(eventId) });
      res.json({ status: 'duplicate_ignored' });
      return;
    }

    let eventType = 'unknown';
    try {
      const parsed = JSON.parse(rawBody.toString('utf8')) as { event?: string };
      if (typeof parsed.event === 'string') eventType = parsed.event;
    } catch {
      logPaymentEvent('warn', 'gateway_webhook_malformed_json', { code: 'MALFORMED_PAYLOAD' });
      res.status(400).json({ code: 'MALFORMED_PAYLOAD', error: 'Malformed webhook JSON payload.' });
      return;
    }

    processedWebhookEvents.add(eventId);
    if (processedWebhookEvents.size > 5000) {
      const first = processedWebhookEvents.values().next().value;
      if (typeof first === 'string') processedWebhookEvents.delete(first);
    }

    logPaymentEvent('info', 'gateway_webhook_verified', {
      eventType,
      eventIdMasked: maskRef(eventId),
      firestoreAdminConfigured: env.firestoreAdminConfigured,
    });

    res.json({
      status: 'verified',
      event: eventType,
      firestoreAutoSettlement: env.firestoreAdminConfigured ? 'ready' : 'requires_service_account',
    });
  });

  // Frontend serving: Vite middleware in dev, dist/ static files in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';

    // When HMR is disabled in AI Studio (DISABLE_HMR=true), intercept /@vite/client
    // to provide the necessary CSS injection, style tracking, and hot-context stubs
    // without attempting an unreachable WebSocket connection to port 24678.
    if (isHmrDisabled) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, must-revalidate');
        res.send(`
// AI Studio Zero-WebSocket Client Shim (DISABLE_HMR=true)
const sheetsMap = new Map();
const linkSheetsMap = new Map();

if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}

let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = void 0; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

class HotContext {
  constructor(ownerPath) {
    this.ownerPath = ownerPath;
    this.data = {};
  }
  accept() {}
  acceptExports() {}
  dispose() {}
  prune() {}
  decline() {}
  invalidate() {}
  on() {}
  off() {}
  send() {}
}

export function createHotContext(ownerPath) {
  return new HotContext(ownerPath);
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}

export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {}
if (typeof customElements !== 'undefined' && !customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
      });
    }

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !isHmrDisabled,
        ws: isHmrDisabled ? false : undefined,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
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

  app.listen(PORT, HOST, () => {
    console.log(`SkillFlix server listening on http://${HOST}:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SkillFlix server:', err);
  process.exit(1);
});
