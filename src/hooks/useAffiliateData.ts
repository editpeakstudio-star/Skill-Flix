import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { buildReferralUrl } from '../lib/affiliateAttribution';
import { activatePendingAffiliate } from '../lib/affiliateService';
import { db, isFirebaseConfigured } from '../lib/firebase';
import type {
  Affiliate,
  AffiliateOrder,
  Commission,
  Course,
  Payout,
  Referral,
  ReferralClick,
} from '../types';

export interface CourseWiseAffiliateRow {
  courseId: string;
  courseTitle: string;
  categoryName: string;
  course?: Course;
  totalClicks: number;
  uniqueVisitors: number;
  signups: number;
  pendingOrders: number;
  paidOrders: number;
  pendingCommission: number;
  approvedCommission: number;
  paidCommission: number;
  conversionRate: string;
}

export interface AffiliateMetrics {
  todayEarnings: number;
  last7DaysEarnings: number;
  last30DaysEarnings: number;
  lifetimeEarnings: number;
  totalSuccessfulSales: number;
  pendingOrdersCount: number;
  pendingCommission: number;
  approvedCommission: number;
  paidCommission: number;
  totalClicks: number;
  uniqueVisitors: number;
  totalSignups: number;
  conversionRate: string;
}

function getCommissionTimestamp(c: Commission): number {
  const raw = c.approvedAt || c.paidAt || c.createdAt;
  const ms = raw ? new Date(raw).getTime() : NaN;
  return Number.isFinite(ms) ? ms : 0;
}

export function formatInr(val: number): string {
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
}

export function useAffiliateData() {
  const { currentUser, courses, settings } = useApp();

  const [loadingAff, setLoadingAff] = useState(true);
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null);
  const [clicks, setClicks] = useState<ReferralClick[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [affiliateOrders, setAffiliateOrders] = useState<AffiliateOrder[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);

  const uid = currentUser?.uid || '';
  const autoActivatedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!uid || !isFirebaseConfigured || !db) {
      setAffiliate(null);
      setClicks([]);
      setReferrals([]);
      setAffiliateOrders([]);
      setCommissions([]);
      setPayouts([]);
      setLoadingAff(false);
      return;
    }

    const unsubAff = onSnapshot(
      doc(db, 'affiliates', uid),
      (snap) => {
        if (snap.exists()) {
          const rawAff = { ...(snap.data() as Affiliate), id: snap.id };
          if (rawAff.status === 'pending') {
            setAffiliate({ ...rawAff, status: 'active' });
            if (!autoActivatedIdsRef.current.has(rawAff.id)) {
              autoActivatedIdsRef.current.add(rawAff.id);
              void activatePendingAffiliate(rawAff);
            }
          } else {
            setAffiliate(rawAff);
          }
        } else {
          setAffiliate(null);
        }
        setLoadingAff(false);
      },
      () => {
        setLoadingAff(false);
      }
    );

    const unsubClicks = onSnapshot(
      query(collection(db, 'referralClicks'), where('affiliateId', '==', uid), limit(500)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as ReferralClick), id: d.id }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setClicks(list);
      },
      (err) => console.warn('Clicks listener error:', err)
    );

    const unsubRefs = onSnapshot(
      query(collection(db, 'referrals'), where('affiliateId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Referral), id: d.id }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setReferrals(list);
      },
      (err) => console.warn('Referrals listener error:', err)
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'affiliateOrders'), where('affiliateId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as AffiliateOrder), id: d.id }))
          .sort(
            (a, b) =>
              new Date(b.purchasedAt || b.createdAt).getTime() -
              new Date(a.purchasedAt || a.createdAt).getTime()
          );
        setAffiliateOrders(list);
      },
      (err) => console.warn('Affiliate orders listener error:', err)
    );

    const unsubComs = onSnapshot(
      query(collection(db, 'commissions'), where('affiliateId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Commission), id: d.id }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setCommissions(list);
      },
      (err) => console.warn('Commissions listener error:', err)
    );

    const unsubPayouts = onSnapshot(
      query(collection(db, 'payouts'), where('affiliateId', '==', uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Payout), id: d.id }))
          .sort(
            (a, b) =>
              new Date(b.paidAt || b.createdAt).getTime() -
              new Date(a.paidAt || a.createdAt).getTime()
          );
        setPayouts(list);
      },
      (err) => console.warn('Payouts listener error:', err)
    );

    return () => {
      unsubAff();
      unsubClicks();
      unsubRefs();
      unsubOrders();
      unsubComs();
      unsubPayouts();
    };
  }, [uid]);

  const metrics: AffiliateMetrics = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const msDay = 24 * 60 * 60 * 1000;
    const startOf7Days = startOfToday - 6 * msDay;
    const startOf30Days = startOfToday - 29 * msDay;

    // Defensively deduplicate by orderId so duplicate commission attribution is impossible
    const seenOrderIds = new Set<string>();
    let todayEarnings = 0;
    let last7DaysEarnings = 0;
    let last30DaysEarnings = 0;
    let pendingCommission = 0;
    let approvedCommission = 0;
    let paidCommission = 0;

    for (const c of commissions) {
      const dedupeKey = c.orderId || c.id;
      if (seenOrderIds.has(dedupeKey)) continue;
      seenOrderIds.add(dedupeKey);

      const amt = Number(c.commissionAmountInr) || 0;
      if (c.status === 'pending') {
        pendingCommission += amt;
        continue;
      }
      if (c.status === 'approved') {
        approvedCommission += amt;
      } else if (c.status === 'paid') {
        paidCommission += amt;
      } else {
        // rejected or reversed commissions never count toward earnings
        continue;
      }

      const ts = getCommissionTimestamp(c);
      if (ts >= startOfToday) todayEarnings += amt;
      if (ts >= startOf7Days) last7DaysEarnings += amt;
      if (ts >= startOf30Days) last30DaysEarnings += amt;
    }

    const lifetimeEarnings = approvedCommission + paidCommission;

    // Only verified paid orders count as successful sales
    const paidOrderIds = new Set(
      affiliateOrders.filter((o) => o.paymentStatus === 'paid').map((o) => o.orderId || o.id)
    );
    const totalSuccessfulSales = paidOrderIds.size;
    const pendingOrderIds = new Set(
      affiliateOrders.filter((o) => o.paymentStatus === 'pending').map((o) => o.orderId || o.id)
    );
    const pendingOrdersCount = pendingOrderIds.size;

    const totalClicks = clicks.length;
    const uniqueVisitors = clicks.filter((c) => c.isUnique).length;
    const totalSignups = referrals.length;
    const conversionRate =
      uniqueVisitors > 0 ? ((totalSuccessfulSales / uniqueVisitors) * 100).toFixed(1) : '0.0';

    return {
      todayEarnings,
      last7DaysEarnings,
      last30DaysEarnings,
      lifetimeEarnings,
      totalSuccessfulSales,
      pendingOrdersCount,
      pendingCommission,
      approvedCommission,
      paidCommission,
      totalClicks,
      uniqueVisitors,
      totalSignups,
      conversionRate,
    };
  }, [clicks, referrals, affiliateOrders, commissions]);

  const courseWiseRows: CourseWiseAffiliateRow[] = useMemo(() => {
    const courseMap = new Map<string, Omit<CourseWiseAffiliateRow, 'conversionRate'>>();

    const ensureRow = (courseId: string, fallbackTitle?: string) => {
      const existing = courseMap.get(courseId);
      if (existing) return existing;
      const found = courses.find((c) => c.id === courseId);
      const next = {
        courseId,
        courseTitle: found?.title || fallbackTitle || 'Course',
        categoryName: found?.categoryName || 'General',
        course: found,
        totalClicks: 0,
        uniqueVisitors: 0,
        signups: 0,
        pendingOrders: 0,
        paidOrders: 0,
        pendingCommission: 0,
        approvedCommission: 0,
        paidCommission: 0,
      };
      courseMap.set(courseId, next);
      return next;
    };

    for (const clk of clicks) {
      let cId = clk.courseId || '';
      if (!cId && clk.landingPath) {
        const m = clk.landingPath.match(/^\/courses?\/([^/?#]+)/i);
        if (m?.[1]) {
          const matched = courses.find(
            (c) => c.slug === decodeURIComponent(m[1]) || c.id === m[1]
          );
          if (matched) cId = matched.id;
        }
      }
      if (!cId) continue;
      const row = ensureRow(cId, clk.courseTitle);
      row.totalClicks += 1;
      if (clk.isUniqueForCourse ?? clk.isUnique) {
        row.uniqueVisitors += 1;
      }
    }

    for (const refDoc of referrals) {
      if (!refDoc.courseId) continue;
      const row = ensureRow(refDoc.courseId, refDoc.courseTitle);
      row.signups += 1;
    }

    for (const ord of affiliateOrders) {
      if (!ord.courseId) continue;
      const row = ensureRow(ord.courseId, ord.courseTitle);
      if (ord.paymentStatus === 'pending') row.pendingOrders += 1;
      if (ord.paymentStatus === 'paid') row.paidOrders += 1;
    }

    // Deduplicate commissions by orderId per course as well
    const seenComOrderIds = new Set<string>();
    for (const com of commissions) {
      if (!com.courseId) continue;
      const key = com.orderId || com.id;
      if (seenComOrderIds.has(key)) continue;
      seenComOrderIds.add(key);

      const row = ensureRow(com.courseId, com.courseTitle);
      if (com.status === 'pending') row.pendingCommission += com.commissionAmountInr;
      if (com.status === 'approved') row.approvedCommission += com.commissionAmountInr;
      if (com.status === 'paid') row.paidCommission += com.commissionAmountInr;
    }

    return Array.from(courseMap.values())
      .map((r) => ({
        ...r,
        conversionRate:
          r.uniqueVisitors > 0 ? ((r.paidOrders / r.uniqueVisitors) * 100).toFixed(1) : '0.0',
      }))
      .sort(
        (a, b) =>
          b.paidOrders - a.paidOrders ||
          b.totalClicks - a.totalClicks ||
          b.paidCommission + b.approvedCommission - (a.paidCommission + a.approvedCommission)
      );
  }, [courses, clicks, referrals, affiliateOrders, commissions]);

  const effectiveRate = affiliate
    ? affiliate.customRateEnabled
      ? affiliate.commissionRate
      : settings.defaultCommissionRate ?? affiliate.commissionRate ?? 50
    : settings.defaultCommissionRate ?? 50;

  const referralLink = affiliate
    ? buildReferralUrl(affiliate.referralCode, settings.siteUrl) || affiliate.referralUrl
    : '';

  return {
    loadingAff,
    affiliate,
    clicks,
    referrals,
    affiliateOrders,
    commissions,
    payouts,
    metrics,
    courseWiseRows,
    effectiveRate,
    referralLink,
  };
}
