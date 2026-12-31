import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  isVerifiedGoogleAdminSession,
  OperationType,
  storage,
} from './firebase';
import type {
  Currency,
  PaymentConfig,
  PaymentGatewayProvider,
  PaymentGatewayStatus,
} from '../types';

export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  manualEnabled: true,
  upiId: 'rg570251-1@oksbi',
  payeeName: 'SKILL FLIX',
  requireScreenshot: true,
  manualInstructions:
    'Send the exact course fee to the UPI ID above using PhonePe, Google Pay, Paytm, or any UPI app. Then enter your 12-digit UTR / Transaction ID and upload a clear payment screenshot. Course access unlocks after admin verification.',
  autoEnabled: false,
  gatewayProvider: 'razorpay',
  gatewayMode: 'test',
  publicKeyId: '',
  autoInstructions:
    'Pay securely via UPI, Debit/Credit Card, NetBanking, or Wallet. Access unlocks automatically once payment is confirmed by the verified gateway webhook.',
  supportEmail: 'support@skillflix.in',
  supportWhatsapp: '',
};

const PAYMENT_CONFIG_LOCAL_KEY = 'skillflix_payment_config_v1';

export function normalizeTransactionRef(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validateUtrNumber(raw: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeTransactionRef(raw);
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Please enter your Transaction ID / UTR number.' };
  }
  if (normalized.length < 6) {
    return {
      valid: false,
      normalized,
      error: 'Transaction ID / UTR looks too short. Enter at least 6 alphanumeric characters.',
    };
  }
  if (normalized.length > 40) {
    return {
      valid: false,
      normalized,
      error: 'Transaction ID / UTR must be 40 characters or fewer.',
    };
  }
  return { valid: true, normalized };
}

export function isValidUpiId(upi: string): boolean {
  const trimmed = upi.trim();
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(trimmed);
}

export async function fetchPaymentConfig(): Promise<PaymentConfig> {
  if (!isFirebaseConfigured || !db) {
    try {
      const cached = localStorage.getItem(PAYMENT_CONFIG_LOCAL_KEY);
      if (cached) {
        return { ...DEFAULT_PAYMENT_CONFIG, ...(JSON.parse(cached) as Partial<PaymentConfig>) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PAYMENT_CONFIG;
  }

  try {
    const snap = await getDoc(doc(db, 'settings', 'paymentConfig'));
    if (snap.exists()) {
      return { ...DEFAULT_PAYMENT_CONFIG, ...(snap.data() as Partial<PaymentConfig>) };
    }
  } catch {
    // Fall back safely to defaults when doc has not been created yet
  }
  return DEFAULT_PAYMENT_CONFIG;
}

export async function savePaymentConfigRemote(config: PaymentConfig): Promise<PaymentConfig> {
  const cleaned: PaymentConfig = {
    manualEnabled: Boolean(config.manualEnabled),
    upiId: config.upiId.trim().slice(0, 120),
    payeeName: config.payeeName.trim().slice(0, 100) || 'SKILL FLIX',
    requireScreenshot: Boolean(config.requireScreenshot),
    manualInstructions: config.manualInstructions.trim().slice(0, 1000),
    autoEnabled: Boolean(config.autoEnabled),
    gatewayProvider: config.gatewayProvider,
    gatewayMode: config.gatewayMode,
    publicKeyId: config.publicKeyId.trim().slice(0, 140),
    autoInstructions: config.autoInstructions.trim().slice(0, 1000),
    supportEmail: config.supportEmail.trim().slice(0, 160),
    supportWhatsapp: config.supportWhatsapp.trim().slice(0, 32),
    updatedAt: new Date().toISOString(),
    updatedBy: auth?.currentUser?.email || 'admin',
  };

  if (cleaned.manualEnabled && !isValidUpiId(cleaned.upiId)) {
    throw new Error('Please enter a valid UPI ID (for example: name@oksbi).');
  }

  if (!isFirebaseConfigured || !db) {
    try {
      localStorage.setItem(PAYMENT_CONFIG_LOCAL_KEY, JSON.stringify(cleaned));
    } catch {
      // ignore storage errors
    }
    return cleaned;
  }

  if (!isVerifiedGoogleAdminSession(auth?.currentUser)) {
    throw new Error('Only authorized Google administrators can update payment settings.');
  }

  try {
    await setDoc(doc(db, 'settings', 'paymentConfig'), cleaned);
    return cleaned;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/paymentConfig');
  }
}

export async function uploadPaymentScreenshot(
  file: File,
  userId: string,
  orderId: string
): Promise<{ url: string; path: string }> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP screenshot image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Payment screenshot must be smaller than 5 MB.');
  }
  if (!isFirebaseConfigured || !storage) {
    throw new Error('Firebase Storage is not configured. Please try again later.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'receipt.png';
  const path = `paymentScreenshots/${userId}/${orderId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, {
    contentType: file.type,
    customMetadata: {
      orderId,
      userId,
    },
  });
  const url = await getDownloadURL(storageRef);
  return { url, path };
}

export async function fetchGatewayStatus(): Promise<PaymentGatewayStatus> {
  try {
    const res = await fetch('/api/payments/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as PaymentGatewayStatus;
  } catch {
    return {
      configured: false,
      provider: 'razorpay',
      mode: 'test',
      webhookConfigured: false,
      publicKeyId: '',
      firestoreAdminConfigured: false,
      message: 'Payment server status endpoint is currently unavailable.',
    };
  }
}

export interface CreateGatewayOrderResponse {
  gatewayOrderId: string;
  amount: number;
  currency: string;
  keyId: string;
  provider: PaymentGatewayProvider;
}

export async function createGatewayOrder(payload: {
  orderId: string;
  courseId: string;
  amountInr: number;
  currency: Currency;
  provider: PaymentGatewayProvider;
}): Promise<CreateGatewayOrderResponse> {
  const res = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    gatewayOrderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    provider?: PaymentGatewayProvider;
  };
  if (!res.ok || !data.gatewayOrderId || !data.keyId) {
    throw new Error(
      data.error ||
        'Automatic payment gateway is not configured on the server yet. Please use Manual UPI.'
    );
  }
  return {
    gatewayOrderId: data.gatewayOrderId,
    amount: Number(data.amount) || Math.round(payload.amountInr * 100),
    currency: data.currency || 'INR',
    keyId: data.keyId,
    provider: data.provider || payload.provider,
  };
}

export async function verifyGatewaySignature(payload: {
  orderId: string;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  gatewaySignature: string;
}): Promise<{ verified: boolean; message?: string }> {
  const res = await fetch('/api/payments/verify-signature', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    verified?: boolean;
    error?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Could not verify payment signature with the server.');
  }
  return {
    verified: Boolean(data.verified),
    message: data.message,
  };
}

export function buildUpiDeepLink(params: {
  upiId: string;
  payeeName: string;
  amountInr: number;
  orderNumber: string;
}): string {
  const safeUpiId = params.upiId.trim();
  const safePayeeName = params.payeeName.trim() || 'SKILL FLIX';
  const safeAmount = Math.max(1, Number(params.amountInr) || 1).toFixed(2);
  const safeNote = `SkillFlix ${params.orderNumber}`.trim();

  const pairs: Array<[string, string]> = [
    ['pa', safeUpiId],
    ['pn', safePayeeName],
    ['am', safeAmount],
    ['cu', 'INR'],
    ['tn', safeNote],
  ];

  const query = pairs
    .map(([key, value]) => {
      const encoded = encodeURIComponent(value);
      return `${key}=${key === 'pa' ? encoded.replace(/%40/g, '@') : encoded}`;
    })
    .join('&');

  return `upi://pay?${query}`;
}
