import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ENROLL_AUTH_MESSAGE } from '../lib/authRedirect';
import { copyToClipboard } from '../lib/clipboard';
import { formatMoney, uid } from '../lib/dataService';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import {
  buildUpiDeepLink,
  createGatewayOrder,
  fetchGatewayStatus,
  PaymentVerificationError,
  uploadPaymentScreenshot,
  validateUtrNumber,
  verifyGatewaySignature,
  verifyUtrWithServer,
  type UtrVerificationCode,
} from '../lib/paymentService';
import type { Course, PaymentGatewayStatus, PaymentMethod, PaymentMode } from '../types';

interface CheckoutPaymentModalProps {
  open: boolean;
  course: Course;
  onClose: () => void;
  onSuccess: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const CheckoutPaymentModal: React.FC<CheckoutPaymentModalProps> = ({
  open,
  course,
  onClose,
  onSuccess,
}) => {
  const { currency, currentUser, paymentConfig, createOrder, notify } = useApp();

  const defaultMode: PaymentMode = paymentConfig.manualEnabled
    ? 'manual'
    : paymentConfig.autoEnabled
      ? 'automatic'
      : 'manual';

  const [mode, setMode] = useState<PaymentMode>(defaultMode);
  const [autoMethod, setAutoMethod] = useState<PaymentMethod>('UPI');
  const [utrInput, setUtrInput] = useState('');
  const [note, setNote] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [upiLaunched, setUpiLaunched] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorCode, setErrorCode] = useState<UtrVerificationCode | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [submitStage, setSubmitStage] = useState<'idle' | 'verifying' | 'uploading' | 'saving'>('idle');
  const [statusLoading, setStatusLoading] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<PaymentGatewayStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const displayPrice = formatMoney(course.priceInr, course.priceUsd, currency);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setErrorCode(null);
    setUpiLaunched(false);
    setUploadProgress(0);
    setSubmitStage('idle');
    setMode(
      paymentConfig.manualEnabled
        ? 'manual'
        : paymentConfig.autoEnabled
          ? 'automatic'
          : 'manual'
    );
  }, [open, paymentConfig.manualEnabled, paymentConfig.autoEnabled]);

  useEffect(() => {
    if (!open || mode !== 'automatic') return;
    let active = true;
    setStatusLoading(true);
    fetchGatewayStatus()
      .then((res) => {
        if (active) setGatewayStatus(res);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, mode]);

  useEffect(() => {
    return () => {
      if (screenshotPreview) {
        URL.revokeObjectURL(screenshotPreview);
      }
    };
  }, [screenshotPreview]);

  const upiDeepLink = useMemo(
    () =>
      buildUpiDeepLink({
        upiId: paymentConfig.upiId,
        payeeName: paymentConfig.payeeName,
        amountInr: course.priceInr,
        orderNumber: course.slug.slice(0, 12).toUpperCase(),
      }),
    [paymentConfig.upiId, paymentConfig.payeeName, course.priceInr, course.slug]
  );

  if (!open || !currentUser || !currentUser.uid) return null;

  const bothDisabled = !paymentConfig.manualEnabled && !paymentConfig.autoEnabled;

  const handleCopyUpi = async () => {
    const ok = await copyToClipboard(paymentConfig.upiId);
    if (ok) {
      setCopiedUpi(true);
      notify('UPI ID copied', paymentConfig.upiId);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } else {
      notify('Copy failed', 'Select and copy the UPI ID manually.', 'error');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const validExt = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!allowed.includes((file.type || '').toLowerCase()) && !validExt) {
      setErrorMsg('Please select a valid JPG, JPEG, PNG, or WEBP screenshot image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size === 0) {
      setErrorMsg('The selected image file is empty. Please choose another screenshot.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Screenshot file must be smaller than 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
    setUploadProgress(0);
  };

  const clearScreenshot = () => {
    if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    setScreenshotFile(null);
    setScreenshotPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleManualSubmit = async () => {
    setErrorMsg('');
    setErrorCode(null);
    if (!currentUser || !currentUser.uid || (isFirebaseConfigured && auth?.currentUser?.uid !== currentUser.uid)) {
      setErrorCode('AUTH_REQUIRED');
      setErrorMsg(ENROLL_AUTH_MESSAGE);
      return;
    }
    const utrCheck = validateUtrNumber(utrInput);
    if (!utrCheck.valid) {
      setErrorCode('INVALID_UTR');
      setErrorMsg(utrCheck.error || 'Please enter a valid Transaction ID / UTR.');
      return;
    }
    if (paymentConfig.requireScreenshot && !screenshotFile) {
      setErrorCode(null);
      setErrorMsg('Please upload your payment confirmation screenshot.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    setSubmitStage('verifying');
    try {
      // 1. Validate UTR format, duplicate/pending status, and live course price server-side before uploading screenshot
      const serverCheck = await verifyUtrWithServer({
        utrNumber: utrCheck.normalized,
        courseId: course.id,
        amountInr: course.priceInr,
      });

      if (!serverCheck.valid) {
        setErrorCode(serverCheck.code);
        setErrorMsg(serverCheck.message);
        setSubmitStage('idle');
        setUploadProgress(0);
        return;
      }

      const verifiedUtr = serverCheck.normalizedUtr || utrCheck.normalized;
      const orderId = uid('ord');
      let screenshotUrl = '';
      let screenshotPath = '';

      if (screenshotFile) {
        setSubmitStage('uploading');
        const uploaded = await uploadPaymentScreenshot(
          screenshotFile,
          currentUser.uid,
          orderId,
          (pct) => setUploadProgress(pct)
        );
        screenshotUrl = uploaded.url;
        screenshotPath = uploaded.path;
      }

      setSubmitStage('saving');
      await createOrder(
        course,
        'UPI',
        currency,
        note.trim() || `Manual UPI UTR: ${verifiedUtr}`,
        {
          paymentMode: 'manual',
          utrNumber: verifiedUtr,
          screenshotUrl,
          screenshotPath,
        },
        orderId
      );

      setUtrInput('');
      setNote('');
      setErrorCode(null);
      setUploadProgress(0);
      setSubmitStage('idle');
      clearScreenshot();
      onClose();
      onSuccess();
    } catch (err) {
      if (err instanceof PaymentVerificationError) {
        setErrorCode(err.code);
        setErrorMsg(err.message);
      } else {
        setErrorCode('API_FAILURE');
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to submit payment order right now. Your payment has NOT been rejected — please retry.'
        );
      }
      setSubmitStage('idle');
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAutomaticPayment = async () => {
    setErrorMsg('');
    if (!currentUser || !currentUser.uid || (isFirebaseConfigured && auth?.currentUser?.uid !== currentUser.uid)) {
      setErrorCode('AUTH_REQUIRED');
      setErrorMsg(ENROLL_AUTH_MESSAGE);
      return;
    }
    if (!gatewayStatus?.configured) {
      setErrorMsg(
        'Automatic payment gateway is not configured on the server yet. Please switch to Manual UPI.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const orderId = uid('ord');
      const gwOrder = await createGatewayOrder({
        orderId,
        courseId: course.id,
        amountInr: course.priceInr,
        currency,
        provider: paymentConfig.gatewayProvider,
      });

      const scriptOk = await loadRazorpayScript();
      if (!scriptOk || !window.Razorpay) {
        throw new Error('Could not load the payment gateway checkout window. Please check your connection.');
      }

      const rzp = new window.Razorpay({
        key: gwOrder.keyId,
        amount: gwOrder.amount,
        currency: gwOrder.currency,
        name: paymentConfig.payeeName || 'SKILL FLIX',
        description: course.title,
        order_id: gwOrder.gatewayOrderId,
        prefill: {
          name: currentUser.displayName,
          email: currentUser.email,
          contact: currentUser.phone || undefined,
        },
        theme: { color: '#06b6d4' },
        handler: async (response: {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        }) => {
          try {
            if (
              !response.razorpay_order_id ||
              !response.razorpay_payment_id ||
              !response.razorpay_signature
            ) {
              throw new Error('Incomplete payment confirmation returned by gateway.');
            }
            const verified = await verifyGatewaySignature({
              orderId,
              gatewayOrderId: response.razorpay_order_id,
              gatewayPaymentId: response.razorpay_payment_id,
              gatewaySignature: response.razorpay_signature,
            });
            if (!verified.verified) {
              throw new Error('Payment signature could not be verified.');
            }

            await createOrder(
              course,
              autoMethod,
              currency,
              `Gateway payment ID: ${response.razorpay_payment_id} (awaiting signed webhook settlement)`,
              {
                paymentMode: 'automatic',
                gatewayProvider: paymentConfig.gatewayProvider,
                gatewayOrderId: response.razorpay_order_id,
                gatewayPaymentId: response.razorpay_payment_id,
              },
              orderId
            );

            onClose();
            onSuccess();
          } catch (innerErr) {
            setErrorMsg(
              innerErr instanceof Error ? innerErr.message : 'Payment verification failed.'
            );
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
          },
        },
      });

      rzp.open();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start online payment.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050B]/85 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Complete Course Enrollment"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-cyan-400/25 bg-[#0C1220] p-5 text-slate-100 shadow-2xl animate-fade-slide sm:p-6">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Complete Enrollment</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Verified enrollment · Instant access once confirmed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selected course summary */}
        <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#070B14] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-cyan-300">Selected Package</p>
              <p className="truncate font-display text-base font-bold text-white">{course.title}</p>
            </div>
            <p className="shrink-0 font-mono text-lg font-bold text-white tabular-nums">
              {displayPrice}
            </p>
          </div>
          <p className="mt-1 truncate text-xs text-slate-400">Enrolling as {currentUser?.email}</p>
        </div>

        {bothDisabled ? (
          <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
            <p className="font-semibold">Payments are temporarily paused.</p>
            <p className="mt-1 text-amber-200/90">
              Please reach out to support
              {paymentConfig.supportEmail ? ` at ${paymentConfig.supportEmail}` : ''} for enrollment
              assistance.
            </p>
          </div>
        ) : (
          <>
            {/* Mode Switcher */}
            {paymentConfig.manualEnabled && paymentConfig.autoEnabled && (
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-white/[0.08] bg-[#070B14] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setMode('manual');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                    mode === 'manual'
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  Manual UPI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setMode('automatic');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                    mode === 'automatic'
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  Online Gateway
                </button>
              </div>
            )}

            {/* MANUAL UPI FLOW */}
            {mode === 'manual' && paymentConfig.manualEnabled && (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.06] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-cyan-300">
                        Pay via UPI ({paymentConfig.payeeName || 'SKILL FLIX'})
                      </p>
                      <p className="mt-1 break-all font-mono text-sm font-bold text-white sm:text-base">
                        {paymentConfig.upiId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/25"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy UPI ID
                        </>
                      )}
                    </button>
                  </div>

                  {paymentConfig.manualInstructions && (
                    <p className="mt-3 text-xs leading-relaxed text-slate-300">
                      {paymentConfig.manualInstructions}
                    </p>
                  )}
                </div>

                {/* Prominent Yellow UPI Pay Button (opens installed UPI app via valid intent; does not auto-confirm) */}
                {paymentConfig.upiId.trim() && (
                  <div className="rounded-2xl border border-yellow-400/20 bg-[#070B14] p-3">
                    <a
                      href={upiDeepLink}
                      onClick={() => setUpiLaunched(true)}
                      className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FACC15] px-5 py-3.5 text-center text-[15px] font-extrabold tracking-tight text-[#0A0B0F] shadow-[0_10px_28px_-8px_rgba(250,204,21,0.55)] transition-all duration-150 hover:bg-[#FDE047] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070B14] sm:text-base"
                    >
                      <Zap className="h-[18px] w-[18px] shrink-0 fill-current" aria-hidden="true" />
                      <span>Pay ₹{Math.max(1, Math.round(course.priceInr)).toLocaleString('en-IN')}</span>
                    </a>
                    <p className="mt-2 text-center text-[11px] leading-snug text-slate-400">
                      {upiLaunched
                        ? 'After completing payment in your UPI app, return here and enter your UTR / Transaction ID below for admin verification.'
                        : 'Opens PhonePe, Google Pay, Paytm, or any installed UPI app. Then submit your UTR below.'}
                    </p>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="manual-utr-input"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Transaction ID / UTR Number <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="manual-utr-input"
                    type="text"
                    maxLength={40}
                    value={utrInput}
                    onChange={(e) => {
                      setErrorMsg('');
                      setErrorCode(null);
                      setUtrInput(e.target.value);
                    }}
                    placeholder="e.g. 432198765432"
                    className="mt-1.5 w-full rounded-2xl border border-white/12 bg-[#070B14] px-3.5 py-2.5 font-mono text-xs text-white placeholder:font-sans placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Duplicate UTR numbers are automatically blocked for security.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-200">
                    Payment Screenshot{' '}
                    {paymentConfig.requireScreenshot ? (
                      <span className="text-rose-400">*</span>
                    ) : (
                      <span className="font-normal text-slate-400">(optional)</span>
                    )}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    onChange={handleFileChange}
                    className="sr-only"
                    id="payment-screenshot-file"
                  />
                  {!screenshotPreview ? (
                    <label
                      htmlFor="payment-screenshot-file"
                      className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#070B14] px-4 py-5 text-center transition-colors hover:border-cyan-400/50 hover:bg-cyan-500/[0.04]"
                    >
                      <ImagePlus className="h-6 w-6 text-cyan-300" aria-hidden="true" />
                      <span className="mt-2 text-xs font-semibold text-slate-200">
                        Upload JPG, JPEG, PNG, or WEBP receipt
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-400">
                        Max size 5 MB · Secure Cloudinary upload
                      </span>
                    </label>
                  ) : (
                    <div className="mt-1.5 space-y-2 rounded-2xl border border-cyan-400/25 bg-[#070B14] p-2.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={screenshotPreview}
                          alt="Uploaded payment screenshot preview"
                          className="h-16 w-16 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white">
                            {screenshotFile?.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-emerald-300">
                            {submitStage === 'uploading'
                              ? `Uploading screenshot... ${uploadProgress}%`
                              : submitStage === 'saving'
                                ? 'Uploaded · Saving payment details...'
                                : 'Ready to upload with order'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={clearScreenshot}
                          aria-label="Remove screenshot"
                          className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {submitting && screenshotFile && (
                        <div className="space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-200"
                              style={{ width: `${submitStage === 'saving' ? 100 : uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="manual-note-input"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Note for Verification <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="manual-note-input"
                    type="text"
                    maxLength={180}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Payer name or UPI app used"
                    className="mt-1.5 w-full rounded-2xl border border-white/12 bg-[#070B14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div className="flex items-start gap-2 rounded-2xl border border-amber-400/20 bg-amber-500/[0.08] p-3 text-[11px] leading-relaxed text-amber-200">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>
                    Submissions start as <strong>Pending Verification</strong>. Screenshots assist
                    manual review only — course access unlocks strictly after admin confirms receipt
                    of payment in the bank account.
                  </span>
                </div>

                {errorMsg && (() => {
                  const isWarning = errorCode === 'PENDING_VERIFICATION' || errorCode === 'API_FAILURE';
                  const titleMap: Partial<Record<UtrVerificationCode, string>> = {
                    INVALID_UTR: 'Invalid UTR / Transaction ID',
                    DUPLICATE_UTR: 'Duplicate UTR Detected',
                    PENDING_VERIFICATION: 'Already Pending Verification',
                    REJECTED_UTR: 'Previously Rejected UTR',
                    AMOUNT_MISMATCH: 'Payment Amount Mismatch',
                    COURSE_UNAVAILABLE: 'Course Unavailable',
                    AUTH_REQUIRED: 'Sign-In Required',
                    API_FAILURE: 'Verification Service Unavailable',
                    SUBMISSION_DENIED: 'Submission Blocked',
                  };
                  const errorTitle = errorCode ? titleMap[errorCode] : undefined;
                  return (
                    <div
                      className={`flex items-start gap-2 rounded-2xl border p-3 text-xs ${
                        isWarning
                          ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
                          : 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                      }`}
                    >
                      <AlertCircle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${isWarning ? 'text-amber-300' : 'text-rose-300'}`}
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5">
                        {errorTitle && <p className="font-semibold">{errorTitle}</p>}
                        <p className="leading-relaxed">{errorMsg}</p>
                      </div>
                    </div>
                  );
                })()}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleManualSubmit}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(6,182,212,0.34)] transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      {submitStage === 'verifying'
                        ? 'Verifying UTR & Amount...'
                        : submitStage === 'uploading'
                          ? `Uploading Screenshot... ${uploadProgress}%`
                          : 'Saving Payment Details...'}
                    </>
                  ) : (
                    `Submit Payment for Verification · ${displayPrice}`
                  )}
                </button>
              </div>
            )}

            {/* AUTOMATIC GATEWAY FLOW */}
            {mode === 'automatic' && paymentConfig.autoEnabled && (
              <div className="mt-4 space-y-4">
                {statusLoading ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-[#070B14] py-8 text-xs text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />
                    Checking gateway status...
                  </div>
                ) : gatewayStatus?.configured ? (
                  <>
                    <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                      <div>
                        <p className="font-semibold capitalize">
                          {paymentConfig.gatewayProvider} ({gatewayStatus.mode} mode) ready
                        </p>
                        <p className="mt-0.5 text-[11px] text-emerald-200/85">
                          {paymentConfig.autoInstructions}
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-200">Preferred Method</p>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {(['UPI', 'Card', 'NetBanking', 'Wallet'] as PaymentMethod[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setAutoMethod(m)}
                            className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                              autoMethod === m
                                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                                : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                            }`}
                          >
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    {errorMsg && (
                      <div className="flex items-start gap-2 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleAutomaticPayment}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(6,182,212,0.34)] disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          Opening Secure Checkout...
                        </>
                      ) : (
                        `Pay Securely · ${displayPrice}`
                      )}
                    </button>
                  </>
                ) : (
                  <div className="space-y-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Online gateway awaiting server credentials</p>
                        <p className="mt-1 text-[11px] text-amber-200/90">
                          {gatewayStatus?.message ||
                            'Live Razorpay keys are not configured on the server yet.'}
                        </p>
                      </div>
                    </div>
                    {paymentConfig.manualEnabled && (
                      <button
                        type="button"
                        onClick={() => setMode('manual')}
                        className="w-full rounded-full border border-cyan-300/35 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/25"
                      >
                        Switch to Manual UPI ({paymentConfig.upiId})
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {(paymentConfig.supportEmail || paymentConfig.supportWhatsapp) && (
              <p className="mt-4 text-center text-[11px] text-slate-400">
                Need help?{' '}
                {paymentConfig.supportEmail && (
                  <a
                    href={`mailto:${paymentConfig.supportEmail}`}
                    className="text-cyan-300 hover:underline"
                  >
                    {paymentConfig.supportEmail}
                  </a>
                )}
                {paymentConfig.supportEmail && paymentConfig.supportWhatsapp ? ' · ' : ''}
                {paymentConfig.supportWhatsapp && (
                  <span className="text-slate-300">{paymentConfig.supportWhatsapp}</span>
                )}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};
