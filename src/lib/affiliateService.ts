import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  Affiliate,
  AffiliateOrder,
  AffiliateStatus,
  Commission,
  CommissionStatus,
  LeaderboardEntry,
  Order,
  OrderStatus,
  Payout,
  PayoutMethod,
  Referral,
  ReferralClick,
  ReferralCodeRecord,
  UserProfile,
} from '../types';
import {
  buildReferralUrl,
  checkAndMarkUniqueCourseVisit,
  checkAndMarkUniqueVisit,
  generateClickId,
  getActiveAttribution,
  getOrCreateVisitorId,
  isValidReferralCode,
  normalizeReferralCode,
  saveAttributionIfEmpty,
  shouldRecordClickNow,
} from './affiliateAttribution';
import { PREMIUM_COURSES } from '../data/seedData';
import { auth, db, handleFirestoreError, isFirebaseConfigured, isVerifiedGoogleAdminSession, OperationType } from './firebase';
import {
  logPaymentVerificationEvent,
  PaymentVerificationError,
  validateUtrNumber,
} from './paymentService';

function getStarterCoursePriceInr(courseId: string): number | null {
  const found = PREMIUM_COURSES.find((c) => c.id === courseId);
  return found ? found.priceInr : null;
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

export function generateCandidateReferralCode(displayName: string): string {
  const base = displayName
    .trim()
    .split(/\s+/)[0]
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  const safeBase = base.length >= 3 ? base : 'SKILL';
  const digits = String(Math.floor(100 + Math.random() * 900));
  return `${safeBase}${digits}`.slice(0, 16);
}

export async function isReferralCodeAvailable(rawCode: string): Promise<boolean> {
  const code = normalizeReferralCode(rawCode);
  if (!isValidReferralCode(code)) return false;
  if (!isFirebaseConfigured || !db) return true;
  try {
    const snap = await getDoc(doc(db, 'referralCodes', code));
    return !snap.exists();
  } catch {
    return false;
  }
}

export async function fetchReferralCodeRecord(rawCode: string): Promise<ReferralCodeRecord | null> {
  const code = normalizeReferralCode(rawCode);
  if (!isValidReferralCode(code) || !isFirebaseConfigured || !db) return null;
  try {
    const snap = await getDoc(doc(db, 'referralCodes', code));
    if (!snap.exists()) return null;
    return snap.data() as ReferralCodeRecord;
  } catch {
    return null;
  }
}

/**
 * Validates ?ref=CODE against Firestore referralCodes lookup index (no PII exposed),
 * records first-time vs repeat click event, and preserves valid existing attribution.
 */
export async function trackReferralVisit(
  rawCode: string,
  landingPath: string,
  attributionWindowDays = 30,
  courseContext?: { courseId: string; courseSlug: string; courseTitle: string }
): Promise<{ tracked: boolean; reason?: string; code?: string }> {
  const code = normalizeReferralCode(rawCode);
  if (!isValidReferralCode(code)) {
    return { tracked: false, reason: 'invalid_code' };
  }
  if (!isFirebaseConfigured || !db) {
    return { tracked: false, reason: 'firebase_unconfigured' };
  }

  const record = await fetchReferralCodeRecord(code);
  if (!record || (record.status !== 'active' && record.status !== 'pending')) {
    return { tracked: false, reason: 'inactive_or_missing' };
  }

  if (!shouldRecordClickNow(code, landingPath)) {
    return { tracked: false, reason: 'deduplicated' };
  }

  const visitorId = getOrCreateVisitorId();
  const isUnique = checkAndMarkUniqueVisit(code);
  const isUniqueForCourse = courseContext?.courseId
    ? checkAndMarkUniqueCourseVisit(code, courseContext.courseId)
    : undefined;
  const clickId = generateClickId();
  const now = new Date().toISOString();
  const safePath = (landingPath || '/').slice(0, 240);
  const safeReferrer =
    typeof document !== 'undefined' && document.referrer ? document.referrer.slice(0, 500) : '';

  const clickDoc: ReferralClick = {
    id: clickId,
    affiliateId: record.affiliateId,
    referralCode: code,
    visitorId,
    isUnique,
    ...(isUniqueForCourse !== undefined ? { isUniqueForCourse } : {}),
    ...(courseContext
      ? {
          courseId: courseContext.courseId.slice(0, 128),
          courseSlug: courseContext.courseSlug.slice(0, 140),
          courseTitle: courseContext.courseTitle.slice(0, 140),
        }
      : {}),
    landingPath: safePath,
    referrerUrl: safeReferrer,
    createdAt: now,
  };

  try {
    await setDoc(doc(db, 'referralClicks', clickId), clickDoc);
  } catch (err) {
    console.warn('Could not record referral click:', err);
    return { tracked: false, reason: 'write_failed' };
  }

  // Strictly preserves existing valid attribution (first-touch within configurable window)
  saveAttributionIfEmpty(
    {
      referralCode: code,
      affiliateId: record.affiliateId,
      clickId,
      ...(courseContext
        ? {
            courseId: courseContext.courseId,
            courseSlug: courseContext.courseSlug,
            courseTitle: courseContext.courseTitle,
          }
        : {}),
      attributedAt: now,
      windowDays: attributionWindowDays,
    },
    attributionWindowDays
  );

  return { tracked: true, code };
}

/**
 * Automatically upgrades any legacy 'pending' affiliate + referralCode to 'active'
 * so users who joined under the old manual approval flow get immediate access.
 */
export async function activatePendingAffiliate(affiliate: Affiliate): Promise<Affiliate> {
  if (affiliate.status !== 'pending') return affiliate;
  const activated: Affiliate = { ...affiliate, status: 'active' };
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    return activated;
  }
  const canSelfActivate =
    auth.currentUser.uid === affiliate.userId || isVerifiedGoogleAdminSession(auth.currentUser);
  if (!canSelfActivate) return activated;

  const now = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'affiliates', affiliate.id), {
      status: 'active',
      updatedAt: now,
    });
    if (affiliate.referralCode) {
      const codeSnap = await getDoc(doc(db, 'referralCodes', affiliate.referralCode));
      if (codeSnap.exists() && (codeSnap.data() as ReferralCodeRecord).status === 'pending') {
        batch.update(doc(db, 'referralCodes', affiliate.referralCode), {
          status: 'active',
        });
      }
    }
    await batch.commit();
    return { ...activated, updatedAt: now };
  } catch (err) {
    console.warn('Automatic affiliate activation deferred:', err);
    return activated;
  }
}

/**
 * Registers a signed-in user as an affiliate partner with a unique code and URL.
 * Writes affiliates/{uid} and referralCodes/{code} atomically in a single batch.
 * Accounts and referral links are activated immediately without manual admin approval.
 */
export async function joinAffiliateProgram(params: {
  user: UserProfile;
  preferredCode: string;
  payoutDetails?: string;
  configuredSiteUrl?: string;
  defaultCommissionRate?: number;
}): Promise<Affiliate> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error('Please sign in with a live Firebase account to join the Affiliate Program.');
  }
  if (auth.currentUser.uid !== params.user.uid) {
    throw new Error('Authentication mismatch. Please sign in again.');
  }

  const existingSnap = await getDoc(doc(db, 'affiliates', params.user.uid));
  if (existingSnap.exists()) {
    const existing = existingSnap.data() as Affiliate;
    if (existing.status === 'pending') {
      return await activatePendingAffiliate(existing);
    }
    return existing;
  }

  const code = normalizeReferralCode(params.preferredCode);
  if (!isValidReferralCode(code)) {
    throw new Error('Referral code must be 4–20 letters or numbers (e.g. RAHUL123).');
  }

  const available = await isReferralCodeAvailable(code);
  if (!available) {
    throw new Error(`Referral code "${code}" is already taken. Please choose another.`);
  }

  // Read authoritative global default commission rate from settings/global
  let authoritativeRate =
    typeof params.defaultCommissionRate === 'number' ? params.defaultCommissionRate : 50;
  try {
    const sSnap = await getDoc(doc(db, 'settings', 'global'));
    if (sSnap.exists() && typeof sSnap.data()?.defaultCommissionRate === 'number') {
      authoritativeRate = sSnap.data().defaultCommissionRate as number;
    }
  } catch {
    // fallback to 50% if doc unreadable
  }
  authoritativeRate = Math.min(100, Math.max(0, authoritativeRate));

  const now = new Date().toISOString();
  const referralUrl = buildReferralUrl(code, params.configuredSiteUrl);

  const affiliateDoc: Affiliate = {
    id: params.user.uid,
    userId: params.user.uid,
    userName: params.user.displayName.slice(0, 100) || 'Partner',
    userEmail: params.user.email.slice(0, 160),
    referralCode: code,
    referralUrl,
    status: 'active',
    commissionRate: authoritativeRate,
    customRateEnabled: false,
    payoutDetails: (params.payoutDetails || '').trim().slice(0, 240),
    createdAt: now,
    updatedAt: now,
  };

  const codeDoc: ReferralCodeRecord = {
    code,
    affiliateId: params.user.uid,
    affiliateName: (params.user.displayName.trim() || 'Partner').slice(0, 100),
    status: 'active',
    createdAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'affiliates', params.user.uid), affiliateDoc);
  batch.set(doc(db, 'referralCodes', code), codeDoc);
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `affiliates/${params.user.uid}`);
  }

  return affiliateDoc;
}

export async function updateAffiliatePayoutDetails(
  affiliateId: string,
  payoutDetails: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await updateDoc(doc(db, 'affiliates', affiliateId), {
      payoutDetails: payoutDetails.trim().slice(0, 240),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliates/${affiliateId}`);
  }
}

/**
 * Associates a newly registered user with the active stored referral attribution.
 * Uses referredUserId as the document ID so duplicate registrations are impossible.
 * Blocks self-referrals and preserves original attribution if one already exists.
 */
export async function recordSignupReferral(newUser: UserProfile): Promise<Referral | null> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) return null;
  const attr = getActiveAttribution();
  if (!attr) return null;
  if (attr.affiliateId === newUser.uid) return null; // Never allow self-referrals

  try {
    const existingRef = await getDoc(doc(db, 'referrals', newUser.uid));
    if (existingRef.exists()) {
      return existingRef.data() as Referral;
    }
    const codeRec = await fetchReferralCodeRecord(attr.referralCode);
    if (!codeRec || (codeRec.status !== 'active' && codeRec.status !== 'pending') || codeRec.affiliateId !== attr.affiliateId) {
      return null;
    }

    const now = new Date().toISOString();
    const referralDoc: Referral = {
      id: newUser.uid,
      referredUserId: newUser.uid,
      referredUserName: (newUser.displayName || 'Learner').slice(0, 100),
      affiliateId: attr.affiliateId,
      referralCode: attr.referralCode,
      clickId: attr.clickId || '',
      ...(attr.courseId ? { courseId: attr.courseId.slice(0, 128) } : {}),
      ...(attr.courseSlug ? { courseSlug: attr.courseSlug.slice(0, 140) } : {}),
      ...(attr.courseTitle ? { courseTitle: attr.courseTitle.slice(0, 140) } : {}),
      attributionWindowDays: attr.windowDays || 30,
      attributedAt: attr.attributedAt || now,
      createdAt: now,
    };

    await setDoc(doc(db, 'referrals', newUser.uid), referralDoc);
    return referralDoc;
  } catch (err) {
    console.warn('Could not attach referral on signup:', err);
    return null;
  }
}

export async function fetchUserReferralAttribution(
  userId: string
): Promise<{ affiliateId: string; referralCode: string; clickId: string } | null> {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const refSnap = await getDoc(doc(db, 'referrals', userId));
    if (refSnap.exists()) {
      const data = refSnap.data() as Referral;
      if (data.affiliateId && data.affiliateId !== userId) {
        return {
          affiliateId: data.affiliateId,
          referralCode: data.referralCode,
          clickId: data.clickId || '',
        };
      }
    }
  } catch {
    // ignore read miss
  }

  // Fallback to current valid attribution cookie/localStorage for existing learners who clicked later
  const attr = getActiveAttribution();
  if (attr && attr.affiliateId !== userId) {
    const codeRec = await fetchReferralCodeRecord(attr.referralCode);
    if (codeRec && (codeRec.status === 'active' || codeRec.status === 'pending') && codeRec.affiliateId === attr.affiliateId) {
      return {
        affiliateId: attr.affiliateId,
        referralCode: attr.referralCode,
        clickId: attr.clickId || '',
      };
    }
  }
  return null;
}

/**
 * Atomically writes a learner's pending order AND (if attributed to an active affiliate
 * and not a self-referral) a strictly pending, zero-commission affiliateOrders/{orderId}
 * tracking record so affiliates can see live pending orders per course without exposing
 * buyer emails or trusting frontend payment status.
 */
export async function createPendingOrderWithAffiliateTracking(order: Order): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  const currentUser = auth?.currentUser;
  if (!currentUser || currentUser.uid !== order.userId) {
    throw new PaymentVerificationError(
      'AUTH_REQUIRED',
      'Your sign-in session expired. Please sign in again before submitting your payment.'
    );
  }

  let normalizedRef = '';
  if (order.paymentMode === 'manual' && order.utrNumber) {
    const utrCheck = validateUtrNumber(order.utrNumber);
    if (!utrCheck.valid) {
      logPaymentVerificationEvent({
        stage: 'client_precheck_utr',
        code: 'INVALID_UTR',
        courseId: order.courseId,
        orderId: order.id,
        utrNumber: order.utrNumber,
        amountInr: order.amountInr,
        reason: utrCheck.error,
      });
      throw new PaymentVerificationError(
        'INVALID_UTR',
        utrCheck.error || 'Please enter a valid Transaction ID / UTR number.'
      );
    }
    normalizedRef = utrCheck.normalized;
  }

  // Verify live course existence & price BEFORE attempting the atomic batch (prevents false UTR permission-denied errors)
  try {
    const courseSnap = await getDoc(doc(db, 'courses', order.courseId));
    if (!courseSnap.exists()) {
      const starterPrice = getStarterCoursePriceInr(order.courseId);
      if (starterPrice === null) {
        logPaymentVerificationEvent({
          stage: 'client_precheck_course_missing',
          code: 'COURSE_UNAVAILABLE',
          courseId: order.courseId,
          orderId: order.id,
          utrNumber: normalizedRef,
          amountInr: order.amountInr,
        });
        throw new PaymentVerificationError(
          'COURSE_UNAVAILABLE',
          'This course could not be found in the live catalog. Please refresh the page or contact support.'
        );
      }
      if (Math.abs(order.amountInr - starterPrice) >= 0.01) {
        logPaymentVerificationEvent({
          stage: 'client_precheck_starter_amount_mismatch',
          code: 'AMOUNT_MISMATCH',
          courseId: order.courseId,
          orderId: order.id,
          utrNumber: normalizedRef,
          amountInr: order.amountInr,
          expectedAmountInr: starterPrice,
        });
        throw new PaymentVerificationError(
          'AMOUNT_MISMATCH',
          `Course price mismatch: checkout shows ₹${order.amountInr.toLocaleString('en-IN')}, while the catalog price is ₹${starterPrice.toLocaleString('en-IN')}. Please refresh the page and try again.`,
          { expectedAmountInr: starterPrice }
        );
      }
    } else {
      const courseData = courseSnap.data() as { priceInr?: number; published?: boolean };
      if (courseData.published === false && !isVerifiedGoogleAdminSession(currentUser)) {
        throw new PaymentVerificationError(
          'COURSE_UNAVAILABLE',
          'This course is currently unavailable for new enrollments. Please contact support if you already paid.'
        );
      }
      if (typeof courseData.priceInr !== 'number' || Math.abs(order.amountInr - courseData.priceInr) >= 0.01) {
        logPaymentVerificationEvent({
          stage: 'client_precheck_amount_mismatch',
          code: 'AMOUNT_MISMATCH',
          courseId: order.courseId,
          orderId: order.id,
          utrNumber: normalizedRef,
          amountInr: order.amountInr,
          expectedAmountInr: typeof courseData.priceInr === 'number' ? courseData.priceInr : undefined,
        });
        throw new PaymentVerificationError(
          'AMOUNT_MISMATCH',
          typeof courseData.priceInr === 'number'
            ? `Course price mismatch: checkout shows ₹${order.amountInr.toLocaleString('en-IN')}, while the live course price is ₹${courseData.priceInr.toLocaleString('en-IN')}. Please refresh the page and try again (or contact support if you already paid).`
            : 'Could not confirm the live course price. Please refresh the page and try again.',
          { expectedAmountInr: typeof courseData.priceInr === 'number' ? courseData.priceInr : undefined }
        );
      }
    }
  } catch (err) {
    if (err instanceof PaymentVerificationError) throw err;
    const errCode = (err as { code?: string } | null)?.code || '';
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (errCode === 'permission-denied' || msg.includes('permission')) {
      throw new PaymentVerificationError(
        'COURSE_UNAVAILABLE',
        'This course is currently unavailable for new enrollments. Please contact support if you already paid.'
      );
    }
    if (msg.includes('network') || msg.includes('unavailable') || msg.includes('offline')) {
      throw new PaymentVerificationError(
        'API_FAILURE',
        'Could not reach the database to verify live course pricing. Your payment has NOT been rejected — please check your internet connection and retry.'
      );
    }
  }

  // Pre-check caller's own orders and zero-PII paymentRefLocks to return accurate status messages
  if (normalizedRef) {
    try {
      const ownOrdersSnap = await getDocs(
        query(collection(db, 'orders'), where('userId', '==', order.userId), limit(50))
      );
      const matchedOwn = ownOrdersSnap.docs
        .map((d) => d.data() as Order)
        .find((o) => o.utrNumber === normalizedRef);
      if (matchedOwn) {
        if (matchedOwn.status === 'pending') {
          throw new PaymentVerificationError(
            'PENDING_VERIFICATION',
            `You already submitted this UTR under Order ${matchedOwn.orderNumber}. It is currently pending admin verification — please do not submit it again.`,
            { orderNumber: matchedOwn.orderNumber }
          );
        }
        if (matchedOwn.status === 'rejected' || matchedOwn.status === 'failed') {
          throw new PaymentVerificationError(
            'REJECTED_UTR',
            `Order ${matchedOwn.orderNumber} using this UTR was previously marked as ${matchedOwn.status}.${matchedOwn.rejectionReason ? ` Reason: ${matchedOwn.rejectionReason}` : ' Please contact support if you believe this was a mistake.'}`,
            { orderNumber: matchedOwn.orderNumber }
          );
        }
        throw new PaymentVerificationError(
          'DUPLICATE_UTR',
          `This UTR / Transaction ID has already been verified under your Order ${matchedOwn.orderNumber}.`,
          { orderNumber: matchedOwn.orderNumber }
        );
      }
    } catch (err) {
      if (err instanceof PaymentVerificationError) throw err;
      // Ignore query errors and continue to lock check
    }

    try {
      const lockSnap = await getDoc(doc(db, 'paymentRefLocks', normalizedRef));
      if (lockSnap.exists()) {
        const lockStatus = String((lockSnap.data() as { status?: string }).status || 'pending');
        if (lockStatus === 'pending') {
          throw new PaymentVerificationError(
            'PENDING_VERIFICATION',
            'This UTR / Transaction ID has already been submitted and is currently pending admin verification. Please do not submit it again.'
          );
        }
        if (lockStatus === 'rejected' || lockStatus === 'failed') {
          throw new PaymentVerificationError(
            'REJECTED_UTR',
            'This UTR / Transaction ID was previously reviewed and rejected. Please double-check your payment receipt or contact support for assistance.'
          );
        }
        throw new PaymentVerificationError(
          'DUPLICATE_UTR',
          'This UTR / Transaction ID has already been used for another order and cannot be submitted again. Contact support with your receipt if you need help.'
        );
      }
    } catch (err) {
      if (err instanceof PaymentVerificationError) throw err;
      // Ignore permission-denied on lock lookup before updated rules are deployed
    }
  }

  const now = order.createdAt || new Date().toISOString();
  const safeOrder: Order = {
    ...order,
    userName: (order.userName || 'Learner').slice(0, 100),
    userEmail: (order.userEmail || '').slice(0, 160),
    courseTitle: (order.courseTitle || 'Course').slice(0, 140),
    paymentNote: (order.paymentNote || '').slice(0, 240),
    transactionRef: (order.transactionRef || normalizedRef || 'PENDING-VERIFICATION').slice(0, 120),
    referralClickId: (order.referralClickId || '').slice(0, 128),
    referralCode:
      order.referralCode && /^[A-Z0-9]{4,20}$/.test(order.referralCode) ? order.referralCode : '',
    ...(normalizedRef ? { utrNumber: normalizedRef } : {}),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'orders', safeOrder.id), safeOrder);

  // Atomically reserve unique UTR / Transaction ID + zero-PII status lock for manual payments
  if (safeOrder.paymentMode === 'manual' && normalizedRef) {
    batch.set(doc(db, 'paymentReferences', normalizedRef), {
      ref: normalizedRef,
      orderId: safeOrder.id,
      orderNumber: safeOrder.orderNumber,
      userId: safeOrder.userId,
      courseId: safeOrder.courseId,
      amountInr: safeOrder.amountInr,
      status: 'pending',
      createdAt: now,
    });
    batch.set(doc(db, 'paymentRefLocks', normalizedRef), {
      ref: normalizedRef,
      status: 'pending',
      updatedAt: now,
    });
  }

  // Only include affiliateOrders when referral code is verified active & not self-referral
  if (
    safeOrder.affiliateId &&
    safeOrder.referralCode &&
    safeOrder.affiliateId !== safeOrder.userId
  ) {
    const codeRec = await fetchReferralCodeRecord(safeOrder.referralCode);
    if (codeRec && (codeRec.status === 'active' || codeRec.status === 'pending') && codeRec.affiliateId === safeOrder.affiliateId) {
      const pendingAo: AffiliateOrder = {
        id: safeOrder.id,
        orderId: safeOrder.id,
        orderNumber: safeOrder.orderNumber,
        affiliateId: safeOrder.affiliateId,
        referralCode: safeOrder.referralCode,
        clickId: safeOrder.referralClickId || '',
        referredUserId: safeOrder.userId,
        referredUserName: (safeOrder.userName || 'Learner').slice(0, 100),
        courseId: safeOrder.courseId,
        courseTitle: (safeOrder.courseTitle || 'Course').slice(0, 140),
        orderAmountInr: safeOrder.amountInr,
        orderAmountUsd: safeOrder.amountUsd,
        currency: safeOrder.currency,
        paymentStatus: 'pending',
        commissionRate: 0,
        commissionAmountInr: 0,
        purchasedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      batch.set(doc(db, 'affiliateOrders', safeOrder.id), pendingAo);
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    const errCode = (err as { code?: string } | null)?.code || '';
    const message = err instanceof Error ? err.message : String(err || '');
    const lower = message.toLowerCase();

    if (
      errCode === 'unavailable' ||
      errCode === 'deadline-exceeded' ||
      errCode === 'internal' ||
      lower.includes('network') ||
      lower.includes('offline')
    ) {
      logPaymentVerificationEvent({
        stage: 'batch_commit_api_failure',
        code: 'API_FAILURE',
        courseId: safeOrder.courseId,
        orderId: safeOrder.id,
        utrNumber: normalizedRef,
        amountInr: safeOrder.amountInr,
        reason: errCode || message.slice(0, 180),
      });
      throw new PaymentVerificationError(
        'API_FAILURE',
        'A network or database service error prevented saving your order. Your payment has NOT been rejected — please retry in a few seconds.'
      );
    }

    if (errCode === 'unauthenticated' || lower.includes('unauthenticated')) {
      logPaymentVerificationEvent({
        stage: 'batch_commit_unauthenticated',
        code: 'AUTH_REQUIRED',
        courseId: safeOrder.courseId,
        orderId: safeOrder.id,
        utrNumber: normalizedRef,
        amountInr: safeOrder.amountInr,
      });
      throw new PaymentVerificationError(
        'AUTH_REQUIRED',
        'Your login session expired while submitting. Please sign in again and retry.'
      );
    }

    if (safeOrder.paymentMode === 'manual' && normalizedRef && (errCode === 'permission-denied' || lower.includes('permission'))) {
      // Diagnose post-failure cause accurately instead of returning a blanket error
      try {
        const lockSnap = await getDoc(doc(db, 'paymentRefLocks', normalizedRef));
        if (lockSnap.exists()) {
          const lockStatus = String((lockSnap.data() as { status?: string }).status || 'pending');
          logPaymentVerificationEvent({
            stage: 'batch_commit_race_duplicate',
            code: lockStatus === 'pending' ? 'PENDING_VERIFICATION' : 'DUPLICATE_UTR',
            courseId: safeOrder.courseId,
            orderId: safeOrder.id,
            utrNumber: normalizedRef,
            amountInr: safeOrder.amountInr,
            reason: `lock_status=${lockStatus}`,
          });
          if (lockStatus === 'pending') {
            throw new PaymentVerificationError(
              'PENDING_VERIFICATION',
              'This UTR / Transaction ID has already been submitted and is currently pending admin verification. Please do not submit it again.'
            );
          }
          if (lockStatus === 'rejected' || lockStatus === 'failed') {
            throw new PaymentVerificationError(
              'REJECTED_UTR',
              'This UTR / Transaction ID was previously reviewed and rejected. Please contact support with your receipt if you need help.'
            );
          }
          throw new PaymentVerificationError(
            'DUPLICATE_UTR',
            'This UTR / Transaction ID has already been used for another order and cannot be submitted again.'
          );
        }
      } catch (diagErr) {
        if (diagErr instanceof PaymentVerificationError) throw diagErr;
      }

      try {
        const liveCourseSnap = await getDoc(doc(db, 'courses', safeOrder.courseId));
        if (!liveCourseSnap.exists()) {
          const starterPrice = getStarterCoursePriceInr(safeOrder.courseId);
          if (starterPrice === null) {
            logPaymentVerificationEvent({
              stage: 'batch_commit_course_missing',
              code: 'COURSE_UNAVAILABLE',
              courseId: safeOrder.courseId,
              orderId: safeOrder.id,
              utrNumber: normalizedRef,
              amountInr: safeOrder.amountInr,
            });
            throw new PaymentVerificationError(
              'COURSE_UNAVAILABLE',
              'This course is no longer available in the catalog. Please refresh the page or contact support.'
            );
          }
          if (Math.abs(safeOrder.amountInr - starterPrice) >= 0.01) {
            throw new PaymentVerificationError(
              'AMOUNT_MISMATCH',
              `Course price mismatch (expected ₹${starterPrice.toLocaleString('en-IN')}, submitted ₹${safeOrder.amountInr.toLocaleString('en-IN')}). Please refresh and retry.`,
              { expectedAmountInr: starterPrice }
            );
          }
        } else {
          const livePrice = (liveCourseSnap.data() as { priceInr?: number }).priceInr;
          if (typeof livePrice === 'number' && Math.abs(safeOrder.amountInr - livePrice) >= 0.01) {
            logPaymentVerificationEvent({
              stage: 'batch_commit_amount_mismatch',
              code: 'AMOUNT_MISMATCH',
              courseId: safeOrder.courseId,
              orderId: safeOrder.id,
              utrNumber: normalizedRef,
              amountInr: safeOrder.amountInr,
              expectedAmountInr: livePrice,
            });
            throw new PaymentVerificationError(
              'AMOUNT_MISMATCH',
              `Course price changed during checkout (expected ₹${livePrice.toLocaleString('en-IN')}, submitted ₹${safeOrder.amountInr.toLocaleString('en-IN')}). Please refresh and retry, or contact support if you already paid.`,
              { expectedAmountInr: livePrice }
            );
          }
        }
      } catch (diagErr) {
        if (diagErr instanceof PaymentVerificationError) throw diagErr;
      }

      // If course & price match and auth is valid, the remaining block is a legacy paymentReferences duplicate or rule denial
      logPaymentVerificationEvent({
        stage: 'batch_commit_permission_denied',
        code: 'DUPLICATE_UTR',
        courseId: safeOrder.courseId,
        orderId: safeOrder.id,
        utrNumber: normalizedRef,
        amountInr: safeOrder.amountInr,
        reason: errCode || message.slice(0, 180),
      });
      throw new PaymentVerificationError(
        'DUPLICATE_UTR',
        'This Transaction ID / UTR could not be accepted because it already exists in an earlier order or a verification rule blocked the request. Please do NOT pay again — double-check your UTR or contact support with your payment screenshot.'
      );
    }

    logPaymentVerificationEvent({
      stage: 'batch_commit_unexpected_error',
      code: 'SUBMISSION_DENIED',
      courseId: safeOrder.courseId,
      orderId: safeOrder.id,
      utrNumber: normalizedRef,
      amountInr: safeOrder.amountInr,
      reason: errCode || message.slice(0, 180),
    });
    handleFirestoreError(err, OperationType.CREATE, `orders/${safeOrder.id}`);
  }
}

export async function fetchOwnAffiliate(userId: string): Promise<Affiliate | null> {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const snap = await getDoc(doc(db, 'affiliates', userId));
    if (!snap.exists()) return null;
    const aff = { ...(snap.data() as Affiliate), id: snap.id };
    if (aff.status === 'pending') {
      return await activatePendingAffiliate(aff);
    }
    return aff;
  } catch {
    return null;
  }
}

// -------- Admin-Only Affiliate Operations --------
function assertAdmin() {
  if (!isVerifiedGoogleAdminSession(auth?.currentUser)) {
    throw new Error('Only authorized Google administrators can perform this action.');
  }
}

export async function adminLoadAffiliateSystemData(): Promise<{
  affiliates: Affiliate[];
  clicks: ReferralClick[];
  referrals: Referral[];
  affiliateOrders: AffiliateOrder[];
  commissions: Commission[];
  payouts: Payout[];
}> {
  if (!isFirebaseConfigured || !db) {
    return {
      affiliates: [],
      clicks: [],
      referrals: [],
      affiliateOrders: [],
      commissions: [],
      payouts: [],
    };
  }
  assertAdmin();

  const [affSnap, clkSnap, refSnap, ordSnap, comSnap, paySnap] = await Promise.all([
    getDocs(query(collection(db, 'affiliates'), limit(300))),
    getDocs(query(collection(db, 'referralClicks'), limit(1000))),
    getDocs(query(collection(db, 'referrals'), limit(500))),
    getDocs(query(collection(db, 'affiliateOrders'), limit(500))),
    getDocs(query(collection(db, 'commissions'), limit(500))),
    getDocs(query(collection(db, 'payouts'), limit(300))),
  ]);

  const rawAffiliates = affSnap.docs.map((d) => ({ ...(d.data() as Affiliate), id: d.id }));
  const pendingAffiliates = rawAffiliates.filter((a) => a.status === 'pending');
  if (pendingAffiliates.length > 0) {
    const now = new Date().toISOString();
    try {
      for (let i = 0; i < pendingAffiliates.length; i += 200) {
        const chunk = pendingAffiliates.slice(i, i + 200);
        const batch = writeBatch(db);
        for (const aff of chunk) {
          batch.update(doc(db, 'affiliates', aff.id), { status: 'active', updatedAt: now });
          if (aff.referralCode) {
            batch.set(
              doc(db, 'referralCodes', aff.referralCode),
              {
                code: aff.referralCode,
                affiliateId: aff.id,
                affiliateName: (aff.userName.trim() || 'Partner').slice(0, 100),
                status: 'active',
                createdAt: aff.createdAt || now,
              },
              { merge: true }
            );
          }
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('Could not batch-activate legacy pending affiliates:', err);
    }
  }

  return {
    affiliates: rawAffiliates.map((a) =>
      a.status === 'pending' ? { ...a, status: 'active' as AffiliateStatus } : a
    ),
    clicks: clkSnap.docs.map((d) => ({ ...(d.data() as ReferralClick), id: d.id })),
    referrals: refSnap.docs.map((d) => ({ ...(d.data() as Referral), id: d.id })),
    affiliateOrders: ordSnap.docs.map((d) => ({ ...(d.data() as AffiliateOrder), id: d.id })),
    commissions: comSnap.docs.map((d) => ({ ...(d.data() as Commission), id: d.id })),
    payouts: paySnap.docs.map((d) => ({ ...(d.data() as Payout), id: d.id })),
  };
}

export async function adminUpdateAffiliateStatus(
  affiliate: Affiliate,
  status: AffiliateStatus
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  assertAdmin();
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  batch.update(doc(db, 'affiliates', affiliate.id), { status, updatedAt: now });
  batch.set(
    doc(db, 'referralCodes', affiliate.referralCode),
    {
      code: affiliate.referralCode,
      affiliateId: affiliate.id,
      affiliateName: (affiliate.userName.trim() || 'Partner').slice(0, 100),
      status,
      createdAt: affiliate.createdAt || now,
    },
    { merge: true }
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliates/${affiliate.id}`);
  }
}

export async function adminUpdateAffiliateCommissionRate(
  affiliateId: string,
  commissionRate: number,
  customRateEnabled: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  assertAdmin();
  const clamped = Math.min(100, Math.max(0, Math.round(commissionRate * 100) / 100));
  try {
    await updateDoc(doc(db, 'affiliates', affiliateId), {
      commissionRate: clamped,
      customRateEnabled,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliates/${affiliateId}`);
  }
}

/**
 * Trusted admin-side order status settlement.
 * - On 'paid': unlocks course on buyer's user doc and (if referred & active affiliate)
 *   creates deterministic affiliateOrders/{orderId} & commissions/{orderId} ONCE.
 * - On 'refunded' / 'failed': updates linked affiliateOrder paymentStatus and
 *   marks linked commission as 'reversed' or 'rejected'.
 */
export async function adminSettleOrderAndCommission(params: {
  order: Order;
  newStatus: OrderStatus;
  defaultCommissionRate: number;
  rejectionReason?: string;
  verifiedBy?: string;
}): Promise<{
  affiliateOrderCreated?: AffiliateOrder;
  affiliateOrderUpdated?: { id: string; paymentStatus: OrderStatus };
  commissionCreated?: Commission;
  commissionUpdated?: { id: string; status: CommissionStatus; note: string };
}> {
  if (!isFirebaseConfigured || !db) return {};
  assertAdmin();

  const { order, newStatus, defaultCommissionRate, rejectionReason, verifiedBy } = params;
  const now = new Date().toISOString();
  const result: {
    affiliateOrderCreated?: AffiliateOrder;
    affiliateOrderUpdated?: { id: string; paymentStatus: OrderStatus };
    commissionCreated?: Commission;
    commissionUpdated?: { id: string; status: CommissionStatus; note: string };
  } = {};

  const orderUpdate: Record<string, unknown> = { status: newStatus, updatedAt: now };
  if (newStatus === 'paid' || newStatus === 'rejected') {
    orderUpdate.verifiedBy = (verifiedBy || auth?.currentUser?.email || 'admin').slice(0, 160);
    orderUpdate.verifiedAt = now;
  }
  if (newStatus === 'rejected') {
    orderUpdate.rejectionReason = (rejectionReason || '').trim().slice(0, 300);
  } else if (newStatus === 'paid') {
    orderUpdate.rejectionReason = '';
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', order.id), orderUpdate);

  // Unlock course access ONLY when verified as paid
  if (newStatus === 'paid') {
    const buyerSnap = await getDoc(doc(db, 'users', order.userId));
    if (buyerSnap.exists()) {
      const buyer = buyerSnap.data() as UserProfile;
      const existingCourses = Array.isArray(buyer.enrolledCourseIds) ? buyer.enrolledCourseIds : [];
      if (!existingCourses.includes(order.courseId)) {
        batch.update(doc(db, 'users', order.userId), {
          enrolledCourseIds: [...existingCourses, order.courseId],
          updatedAt: now,
        });
      }
    }

    // Check existing affiliateOrder / commission by deterministic orderId (zero duplicates!)
    const [aoSnap, comSnap] = await Promise.all([
      getDoc(doc(db, 'affiliateOrders', order.id)),
      getDoc(doc(db, 'commissions', order.id)),
    ]);

    if (!comSnap.exists()) {
      // Determine attributed affiliate from order, existing pending affiliateOrder, or persistent referrals/{userId}
      const existingAo = aoSnap.exists() ? (aoSnap.data() as AffiliateOrder) : null;
      let affiliateId = order.affiliateId || existingAo?.affiliateId || '';
      let referralCode = order.referralCode || existingAo?.referralCode || '';
      let clickId = order.referralClickId || existingAo?.clickId || '';

      if (!affiliateId) {
        const refSnap = await getDoc(doc(db, 'referrals', order.userId));
        if (refSnap.exists()) {
          const refData = refSnap.data() as Referral;
          affiliateId = refData.affiliateId;
          referralCode = refData.referralCode;
          clickId = refData.clickId || '';
        }
      }

      if (affiliateId && referralCode && affiliateId !== order.userId) {
        const affSnap = await getDoc(doc(db, 'affiliates', affiliateId));
        if (affSnap.exists()) {
          const aff = affSnap.data() as Affiliate;
          if (aff.status === 'active' || aff.status === 'pending') {
            const appliedRate = aff.customRateEnabled
              ? Math.min(100, Math.max(0, aff.commissionRate))
              : Math.min(100, Math.max(0, defaultCommissionRate || 50));
            const commissionAmountInr = Math.round((order.amountInr * appliedRate) / 100);

            const aoDoc: AffiliateOrder = {
              id: order.id,
              orderId: order.id,
              orderNumber: order.orderNumber,
              affiliateId: aff.id,
              referralCode: aff.referralCode,
              clickId,
              referredUserId: order.userId,
              referredUserName: (order.userName || 'Learner').slice(0, 100),
              courseId: order.courseId,
              courseTitle: (order.courseTitle || 'Course').slice(0, 140),
              orderAmountInr: order.amountInr,
              orderAmountUsd: order.amountUsd,
              currency: order.currency,
              paymentStatus: 'paid',
              commissionRate: appliedRate,
              commissionAmountInr,
              purchasedAt: order.createdAt || now,
              createdAt: existingAo?.createdAt || now,
              updatedAt: now,
            };

            const comDoc: Commission = {
              id: order.id,
              orderId: order.id,
              orderNumber: order.orderNumber,
              affiliateOrderId: order.id,
              affiliateId: aff.id,
              referralCode: aff.referralCode,
              referredUserId: order.userId,
              referredUserName: (order.userName || 'Learner').slice(0, 100),
              courseId: order.courseId,
              courseTitle: (order.courseTitle || 'Course').slice(0, 140),
              orderAmountInr: order.amountInr,
              commissionRate: appliedRate,
              commissionAmountInr,
              status: 'pending',
              note: 'Generated upon verified payment confirmation.',
              payoutId: '',
              createdAt: now,
              updatedAt: now,
            };

            batch.set(doc(db, 'affiliateOrders', order.id), aoDoc);
            batch.set(doc(db, 'commissions', order.id), comDoc);
            if (existingAo) {
              result.affiliateOrderUpdated = { id: order.id, paymentStatus: 'paid' };
            } else {
              result.affiliateOrderCreated = aoDoc;
            }
            result.commissionCreated = comDoc;
          } else if (existingAo) {
            batch.update(doc(db, 'affiliateOrders', order.id), {
              paymentStatus: 'paid',
              updatedAt: now,
            });
            result.affiliateOrderUpdated = { id: order.id, paymentStatus: 'paid' };
          }
        }
      }
    } else if (aoSnap.exists()) {
      batch.update(doc(db, 'affiliateOrders', order.id), {
        paymentStatus: 'paid',
        updatedAt: now,
      });
      result.affiliateOrderUpdated = { id: order.id, paymentStatus: 'paid' };
    }
  } else if (newStatus === 'refunded' || newStatus === 'failed' || newStatus === 'rejected') {
    const [aoSnap, comSnap] = await Promise.all([
      getDoc(doc(db, 'affiliateOrders', order.id)),
      getDoc(doc(db, 'commissions', order.id)),
    ]);

    if (aoSnap.exists()) {
      batch.update(doc(db, 'affiliateOrders', order.id), {
        paymentStatus: newStatus,
        updatedAt: now,
      });
      result.affiliateOrderUpdated = { id: order.id, paymentStatus: newStatus };
    }
    if (comSnap.exists()) {
      const nextComStatus: CommissionStatus = newStatus === 'refunded' ? 'reversed' : 'rejected';
      const note =
        newStatus === 'refunded'
          ? 'Automatically reversed because the order was refunded.'
          : newStatus === 'rejected'
            ? rejectionReason?.trim()
              ? `Payment rejected: ${rejectionReason.trim().slice(0, 180)}`
              : 'Automatically rejected because manual payment verification failed.'
            : 'Automatically rejected because the payment failed.';
      batch.update(doc(db, 'commissions', order.id), {
        status: nextComStatus,
        note,
        updatedAt: now,
      });
      result.commissionUpdated = { id: order.id, status: nextComStatus, note };
    }
  }

  // Keep payment reference status locks synchronized with admin settlement decisions
  if (
    order.paymentMode === 'manual' &&
    order.utrNumber &&
    (newStatus === 'paid' || newStatus === 'rejected' || newStatus === 'failed' || newStatus === 'refunded')
  ) {
    const refCheck = validateUtrNumber(order.utrNumber);
    if (refCheck.valid && refCheck.normalized) {
      const refId = refCheck.normalized;
      try {
        const refSnap = await getDoc(doc(db, 'paymentReferences', refId));
        if (refSnap.exists()) {
          batch.update(doc(db, 'paymentReferences', refId), { status: newStatus });
        }
      } catch {
        // ignore if legacy ref doc is missing
      }
      batch.set(doc(db, 'paymentRefLocks', refId), {
        ref: refId,
        status: newStatus,
        updatedAt: now,
      });
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
  }

  // Keep public leaderboard synced if a verified commission was created/reversed/rejected
  const affectedAffiliateId = result.commissionCreated?.affiliateId || order.affiliateId;
  if (result.commissionUpdated && affectedAffiliateId) {
    await syncLeaderboardEntryForAffiliate(affectedAffiliateId).catch(() => {});
  } else if (result.commissionUpdated) {
    const cSnap = await getDoc(doc(db, 'commissions', order.id)).catch(() => null);
    const aid = cSnap?.exists() ? (cSnap.data() as Commission).affiliateId : '';
    if (aid) await syncLeaderboardEntryForAffiliate(aid).catch(() => {});
  }

  return result;
}

export async function adminUpdateCommissionStatus(
  commissionId: string,
  status: CommissionStatus,
  note = ''
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  assertAdmin();
  const now = new Date().toISOString();
  const payload: Record<string, string> = {
    status,
    updatedAt: now,
  };
  if (note.trim()) payload.note = note.trim().slice(0, 300);
  if (status === 'approved') payload.approvedAt = now;
  if (status === 'paid') payload.paidAt = now;

  let affiliateId = '';
  try {
    const comSnap = await getDoc(doc(db, 'commissions', commissionId));
    if (comSnap.exists()) {
      affiliateId = (comSnap.data() as Commission).affiliateId;
    }
    await updateDoc(doc(db, 'commissions', commissionId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `commissions/${commissionId}`);
  }

  if (affiliateId) {
    await syncLeaderboardEntryForAffiliate(affiliateId).catch(() => {});
  }
}

export async function adminRecordPayout(params: {
  affiliate: Affiliate;
  commissions: Commission[];
  method: PayoutMethod;
  reference: string;
  note?: string;
}): Promise<Payout> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser?.email) {
    throw new Error('Firebase is not ready.');
  }
  assertAdmin();
  const { affiliate, commissions, method, reference, note } = params;
  const approvedList = commissions.filter((c) => c.status === 'approved');
  if (approvedList.length === 0) {
    throw new Error('Select at least one approved commission to record a payout.');
  }
  const trimmedRef = reference.trim();
  if (!trimmedRef) {
    throw new Error('Payment reference / UTR number is required to record a real payout.');
  }

  const totalAmountInr = approvedList.reduce((sum, c) => sum + c.commissionAmountInr, 0);
  const now = new Date().toISOString();
  const payoutId = makeId('pay');

  const payoutDoc: Payout = {
    id: payoutId,
    affiliateId: affiliate.id,
    affiliateName: affiliate.userName.slice(0, 100),
    affiliateEmail: affiliate.userEmail.slice(0, 160),
    amountInr: totalAmountInr,
    method,
    reference: trimmedRef.slice(0, 120),
    commissionIds: approvedList.map((c) => c.id).slice(0, 100),
    note: (note || '').trim().slice(0, 300),
    recordedBy: auth.currentUser.email,
    status: 'completed',
    paidAt: now,
    createdAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'payouts', payoutId), payoutDoc);

  for (const c of approvedList) {
    batch.update(doc(db, 'commissions', c.id), {
      status: 'paid',
      payoutId,
      paidAt: now,
      updatedAt: now,
    });
  }

  // Keep user's rolled-up referralEarningsInr synced with total paid commissions
  const existingPaidSnap = await getDocs(
    query(
      collection(db, 'commissions'),
      where('affiliateId', '==', affiliate.id),
      where('status', '==', 'paid'),
      limit(500)
    )
  );
  const priorPaid = existingPaidSnap.docs.reduce(
    (sum, d) => sum + ((d.data() as Commission).commissionAmountInr || 0),
    0
  );
  const userSnap = await getDoc(doc(db, 'users', affiliate.id));
  if (userSnap.exists()) {
    batch.update(doc(db, 'users', affiliate.id), {
      referralEarningsInr: priorPaid + totalAmountInr,
      referralCode: affiliate.referralCode,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payouts/${payoutId}`);
  }

  await syncLeaderboardEntryForAffiliate(affiliate.id).catch(() => {});

  return payoutDoc;
}

/**
 * Recomputes a single affiliate's public zero-PII leaderboard document strictly
 * from verified (approved or paid) commissions deduplicated by orderId.
 * Removes the entry if verified earnings drop to 0 (e.g., refunds/reversals).
 */
export async function syncLeaderboardEntryForAffiliate(affiliateId: string): Promise<void> {
  if (!isFirebaseConfigured || !db || !affiliateId) return;
  assertAdmin();

  const [userSnap, affSnap, comSnap] = await Promise.all([
    getDoc(doc(db, 'users', affiliateId)),
    getDoc(doc(db, 'affiliates', affiliateId)),
    getDocs(
      query(
        collection(db, 'commissions'),
        where('affiliateId', '==', affiliateId),
        limit(500)
      )
    ),
  ]);

  const seenOrders = new Set<string>();
  let verifiedEarningsInr = 0;

  for (const d of comSnap.docs) {
    const c = d.data() as Commission;
    const key = c.orderId || d.id;
    if (seenOrders.has(key)) continue;
    seenOrders.add(key);
    if (c.status === 'approved' || c.status === 'paid') {
      verifiedEarningsInr += Number(c.commissionAmountInr) || 0;
    }
  }

  const ref = doc(db, 'leaderboard', affiliateId);
  if (verifiedEarningsInr <= 0) {
    await deleteDoc(ref).catch(() => {});
    return;
  }

  const userProfile = userSnap.exists() ? (userSnap.data() as UserProfile) : null;
  const affProfile = affSnap.exists() ? (affSnap.data() as Affiliate) : null;
  const rawName = (userProfile?.displayName || affProfile?.userName || 'Skill Flix Partner').trim();
  const rawAvatar = (userProfile?.avatarUrl || '').trim();
  const safeAvatar =
    rawAvatar.startsWith('https://') || rawAvatar.startsWith('http://') || rawAvatar.startsWith('/')
      ? rawAvatar.slice(0, 1000)
      : '';

  const entry: LeaderboardEntry = {
    id: affiliateId,
    displayName: rawName.slice(0, 100) || 'Skill Flix Partner',
    avatarUrl: safeAvatar,
    verifiedEarningsInr: Math.round(verifiedEarningsInr),
    updatedAt: new Date().toISOString(),
  };

  await setDoc(ref, entry);
}

/**
 * Backfills or refreshes all public zero-PII leaderboard entries from existing
 * verified commissions (admin-only).
 */
export async function adminSyncAllLeaderboardEntries(): Promise<number> {
  if (!isFirebaseConfigured || !db) return 0;
  assertAdmin();

  const [comSnap, existingSnap] = await Promise.all([
    getDocs(query(collection(db, 'commissions'), limit(1000))),
    getDocs(query(collection(db, 'leaderboard'), limit(300))),
  ]);

  const affiliateIds = new Set<string>();
  for (const d of comSnap.docs) {
    const c = d.data() as Commission;
    if (c.affiliateId) affiliateIds.add(c.affiliateId);
  }
  for (const d of existingSnap.docs) {
    affiliateIds.add(d.id);
  }

  let synced = 0;
  for (const aid of affiliateIds) {
    await syncLeaderboardEntryForAffiliate(aid);
    synced += 1;
  }
  return synced;
}
