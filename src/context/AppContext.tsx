import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  INITIAL_SETTINGS,
} from '../data/seedData';
import { ENROLL_AUTH_MESSAGE } from '../lib/authRedirect';
import {
  deleteCategoryRemote,
  deleteCourseRemote,
  fetchUserProfile,
  getSavedPreviewSessionUid,
  loadInitialData,
  persistLocalCategories,
  persistLocalCourses,
  persistLocalMessages,
  persistLocalOrders,
  persistLocalSettings,
  persistLocalUsers,
  registerWithEmail,
  saveCategoryRemote,
  saveCourseRemote,
  saveMessageRemote,
  saveOrderRemote,
  saveSettingsRemote,
  seedMissingStarterCatalog,
  signInAdminWithGoogleProvider,
  signInWithEmail,
  signInWithGoogleProvider,
  signOutCurrentUser,
  slugify,
  triggerPasswordReset,
  uid,
  updateMessageRemote,
  updateOrderRemote,
  updateUserRemote,
} from '../lib/dataService';
import {
  auth,
  isFirebaseConfigured,
  isVerifiedGoogleAdminSession,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  adminSettleOrderAndCommission,
  createPendingOrderWithAffiliateTracking,
  fetchUserReferralAttribution,
} from '../lib/affiliateService';
import {
  DEFAULT_PAYMENT_CONFIG,
  fetchPaymentConfig,
  PaymentVerificationError,
  savePaymentConfigRemote,
  validateUtrNumber,
} from '../lib/paymentService';
import type {
  Category,
  ContactMessage,
  Course,
  Currency,
  Order,
  OrderPaymentMeta,
  OrderStatus,
  PaymentConfig,
  PaymentMethod,
  PlatformSettings,
  ToastItem,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types';

interface AppContextValue {
  loading: boolean;
  isFirebaseLive: boolean;
  firebaseConnectionState: 'connected' | 'unconfigured' | 'offline';
  currentUser: UserProfile | null;
  isVerifiedAdmin: boolean;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  courses: Course[];
  publishedCourses: Course[];
  categories: Category[];
  users: UserProfile[];
  orders: Order[];
  messages: ContactMessage[];
  settings: PlatformSettings;
  paymentConfig: PaymentConfig;
  toasts: ToastItem[];
  notify: (title: string, description?: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  // Auth
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (name: string, email: string, password: string, phone?: string, state?: string) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  loginAdminWithGoogle: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateOwnProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'state' | 'bio' | 'avatarUrl'>>) => Promise<void>;
  toggleLessonComplete: (lessonId: string) => Promise<void>;
  // Admin catalog seed (non-destructive)
  seedStarterCatalog: () => Promise<{ categoriesAdded: number; coursesAdded: number }>;
  // Course CRUD
  createCourse: (input: Omit<Course, 'id' | 'slug' | 'createdAt' | 'updatedAt'>) => Promise<Course>;
  updateCourse: (id: string, updates: Partial<Course>) => Promise<void>;
  toggleCoursePublish: (id: string) => Promise<void>;
  deleteCourse: (id: string) => Promise<void>;
  // Category CRUD
  createCategory: (name: string, description: string, topics?: string[]) => Promise<Category>;
  updateCategory: (id: string, name: string, description: string, topics?: string[]) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  // Orders & Enrollment
  createOrder: (
    course: Course,
    paymentMethod: PaymentMethod,
    currencyOverride?: Currency,
    paymentNote?: string,
    paymentMeta?: OrderPaymentMeta,
    orderIdOverride?: string
  ) => Promise<Order>;
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    options?: { rejectionReason?: string }
  ) => Promise<void>;
  // Users & Affiliates
  updateUserRole: (userUid: string, role: UserRole) => Promise<void>;
  updateUserStatus: (userUid: string, status: UserStatus) => Promise<void>;
  updateUserCourses: (userUid: string, enrolledCourseIds: string[]) => Promise<void>;
  updateAffiliateEarnings: (userUid: string, referralEarningsInr: number) => Promise<void>;
  // Messages
  submitContactMessage: (payload: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) => Promise<void>;
  toggleMessageStatus: (messageId: string) => Promise<void>;
  // Settings
  updateSettings: (updates: Partial<PlatformSettings>) => Promise<void>;
  updatePaymentConfig: (updates: Partial<PaymentConfig>) => Promise<PaymentConfig>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [firebaseConnectionState, setFirebaseConnectionState] = useState<'connected' | 'unconfigured' | 'offline'>(
    isFirebaseConfigured ? 'connected' : 'unconfigured'
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);
  const [currency, setCurrency] = useState<Currency>('INR');

  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(INITIAL_SETTINGS);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(DEFAULT_PAYMENT_CONFIG);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, description?: string, type: ToastItem['type'] = 'success') => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Initial load & Firebase Auth subscription
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      const conn = await testFirestoreConnection();
      if (mounted) setFirebaseConnectionState(conn);

      if (!isFirebaseConfigured || !auth) {
        const [data, pCfg] = await Promise.all([loadInitialData(false), fetchPaymentConfig()]);
        if (!mounted) return;
        setCourses(data.courses);
        setCategories(data.categories);
        setUsers(data.users);
        setOrders(data.orders);
        setMessages(data.messages);
        setSettings(data.settings);
        setPaymentConfig(pCfg);
        setCurrency(data.settings.defaultCurrency || 'INR');

        const savedUid = getSavedPreviewSessionUid();
        if (savedUid) {
          const found = data.users.find((u) => u.uid === savedUid);
          if (found && found.status === 'active') {
            setCurrentUser(found);
          }
        }
        setLoading(false);
        return;
      }

      const unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (!mounted) return;
        let verifiedAdmin = false;
        if (fbUser) {
          verifiedAdmin = isVerifiedGoogleAdminSession(fbUser);
          setIsVerifiedAdmin(verifiedAdmin);
          let profile: UserProfile | null = null;
          try {
            profile = await fetchUserProfile(fbUser.uid);
          } catch {
            profile = null;
          }
          if (profile) {
            setCurrentUser({
              ...profile,
              displayName: profile.displayName || fbUser.displayName || fbUser.email?.split('@')[0] || 'Learner',
              avatarUrl: profile.avatarUrl || fbUser.photoURL || undefined,
              role: verifiedAdmin ? 'admin' : profile.role === 'admin' ? 'student' : profile.role,
            });
          } else {
            setCurrentUser({
              uid: fbUser.uid,
              displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Learner',
              email: fbUser.email || '',
              phone: fbUser.phoneNumber || '',
              bio: '',
              avatarUrl: fbUser.photoURL || undefined,
              role: verifiedAdmin ? 'admin' : 'student',
              status: 'active',
              enrolledCourseIds: [],
              completedLessonIds: [],
              referralCode: `SF-${fbUser.uid.slice(0, 6).toUpperCase()}`,
              referralEarningsInr: 0,
              createdAt: new Date().toISOString(),
            });
          }
        } else {
          setIsVerifiedAdmin(false);
          setCurrentUser(null);
        }

        const [data, pCfg] = await Promise.all([loadInitialData(verifiedAdmin), fetchPaymentConfig()]);
        if (!mounted) return;
        setCourses(data.courses);
        setCategories(data.categories);
        setUsers(data.users);
        setOrders(data.orders);
        setMessages(data.messages);
        setSettings(data.settings);
        setPaymentConfig(pCfg);
        setCurrency(data.settings.defaultCurrency || 'INR');
        setLoading(false);
      });

      return unsub;
    }

    let cleanup: (() => void) | undefined;
    bootstrap().then((fn) => {
      if (typeof fn === 'function') cleanup = fn;
    });

    return () => {
      mounted = false;
      if (cleanup) cleanup();
    };
  }, []);

  const refreshData = useCallback(async (adminFlag: boolean) => {
    const [data, pCfg] = await Promise.all([loadInitialData(adminFlag), fetchPaymentConfig()]);
    setCourses(data.courses);
    setCategories(data.categories);
    setUsers(data.users);
    setOrders(data.orders);
    setMessages(data.messages);
    setSettings(data.settings);
    setPaymentConfig(pCfg);
  }, []);

  const publishedCourses = useMemo(() => courses.filter((c) => c.published), [courses]);

  // Auth actions
  const login = useCallback(async (email: string, password: string) => {
    const profile = await signInWithEmail(email, password);
    const verifiedAdmin = isVerifiedGoogleAdminSession(auth?.currentUser);
    setIsVerifiedAdmin(verifiedAdmin);
    setCurrentUser(profile);
    if (isFirebaseConfigured) {
      try {
        await refreshData(verifiedAdmin);
      } catch (err) {
        console.warn('Background data refresh after login failed:', err);
      }
    }
    notify('Welcome back', `Signed in as ${profile.displayName}`);
    return profile;
  }, [notify, refreshData]);

  const register = useCallback(
    async (name: string, email: string, password: string, phone = '', state = '') => {
      const profile = await registerWithEmail(name, email, password, phone, state);
      const verifiedAdmin = isVerifiedGoogleAdminSession(auth?.currentUser);
      setIsVerifiedAdmin(verifiedAdmin);
      setCurrentUser(profile);
      setUsers((prev) => {
        const next = prev.some((u) => u.uid === profile.uid) ? prev : [profile, ...prev];
        persistLocalUsers(next);
        return next;
      });
      if (isFirebaseConfigured && verifiedAdmin) {
        try {
          await refreshData(true);
        } catch (err) {
          console.warn('Background admin data refresh after register failed:', err);
        }
      }
      notify('Account created', `Welcome to SKILL FLIX, ${profile.displayName}`);
      return profile;
    },
    [notify, refreshData]
  );

  const loginWithGoogle = useCallback(async () => {
    const profile = await signInWithGoogleProvider();
    const verifiedAdmin = isVerifiedGoogleAdminSession(auth?.currentUser);
    setIsVerifiedAdmin(verifiedAdmin);
    setCurrentUser(profile);
    if (isFirebaseConfigured) {
      await refreshData(verifiedAdmin);
    }
    notify('Signed in with Google', `Welcome, ${profile.displayName}`);
    return profile;
  }, [notify, refreshData]);

  const loginAdminWithGoogle = useCallback(async () => {
    const profile = await signInAdminWithGoogleProvider();
    setIsVerifiedAdmin(true);
    setCurrentUser(profile);
    await refreshData(true);
    notify('Admin verified', `Signed in as ${profile.email}`);
    return profile;
  }, [notify, refreshData]);

  const logout = useCallback(async () => {
    await signOutCurrentUser();
    setIsVerifiedAdmin(false);
    setCurrentUser(null);
    if (isFirebaseConfigured) {
      await refreshData(false);
    }
    notify('Signed out', 'See you soon on SKILL FLIX.', 'info');
  }, [notify, refreshData]);

  const resetPassword = useCallback(
    async (email: string) => {
      await triggerPasswordReset(email);
      notify('Reset link sent', `Check ${email} for password reset instructions.`, 'info');
    },
    [notify]
  );

  const updateOwnProfile = useCallback(
    async (updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'state' | 'bio' | 'avatarUrl'>>) => {
      if (!currentUser) return;
      const merged: UserProfile = {
        ...currentUser,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      await updateUserRemote(currentUser.uid, { ...updates, updatedAt: merged.updatedAt });
      setCurrentUser(merged);
      setUsers((prev) => {
        const next = prev.map((u) => (u.uid === currentUser.uid ? merged : u));
        persistLocalUsers(next);
        return next;
      });
      notify('Profile updated', 'Your changes have been saved.');
    },
    [currentUser, notify]
  );

  const toggleLessonComplete = useCallback(
    async (lessonId: string) => {
      if (!currentUser) return;
      const exists = currentUser.completedLessonIds.includes(lessonId);
      const completedLessonIds = exists
        ? currentUser.completedLessonIds.filter((id) => id !== lessonId)
        : [...currentUser.completedLessonIds, lessonId];
      const merged = { ...currentUser, completedLessonIds, updatedAt: new Date().toISOString() };
      await updateUserRemote(currentUser.uid, { completedLessonIds, updatedAt: merged.updatedAt });
      setCurrentUser(merged);
      setUsers((prev) => {
        const next = prev.map((u) => (u.uid === currentUser.uid ? merged : u));
        persistLocalUsers(next);
        return next;
      });
    },
    [currentUser]
  );

  const seedStarterCatalog = useCallback(async () => {
    const result = await seedMissingStarterCatalog();
    await refreshData(true);
    notify(
      'Starter catalog initialized',
      `Added ${result.categoriesAdded} categories and ${result.coursesAdded} courses without modifying existing data.`
    );
    return result;
  }, [notify, refreshData]);

  // Course CRUD
  const createCourse = useCallback(
    async (input: Omit<Course, 'id' | 'slug' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const newCourse: Course = {
        ...input,
        id: uid('crs'),
        slug: slugify(input.title),
        createdAt: now,
        updatedAt: now,
      };
      await saveCourseRemote(newCourse);
      setCourses((prev) => {
        const next = [newCourse, ...prev];
        persistLocalCourses(next);
        return next;
      });
      notify('Course created', `${newCourse.title} is now ${newCourse.published ? 'live on the storefront' : 'saved as draft'}.`);
      return newCourse;
    },
    [notify]
  );

  const updateCourse = useCallback(
    async (id: string, updates: Partial<Course>) => {
      let updated: Course | undefined;
      setCourses((prev) => {
        const next = prev.map((c) => {
          if (c.id !== id) return c;
          updated = {
            ...c,
            ...updates,
            slug: updates.title ? slugify(updates.title) : c.slug,
            updatedAt: new Date().toISOString(),
          };
          return updated;
        });
        persistLocalCourses(next);
        return next;
      });
      if (updated) {
        await saveCourseRemote(updated);
      }
      notify('Course updated', 'Public catalog has been updated.');
    },
    [notify]
  );

  const toggleCoursePublish = useCallback(
    async (id: string) => {
      const target = courses.find((c) => c.id === id);
      if (!target) return;
      const updated = { ...target, published: !target.published, updatedAt: new Date().toISOString() };
      await saveCourseRemote(updated);
      setCourses((prev) => {
        const next = prev.map((c) => (c.id === id ? updated : c));
        persistLocalCourses(next);
        return next;
      });
      notify(
        updated.published ? 'Course published' : 'Course unpublished',
        `${updated.title} is now ${updated.published ? 'visible to students' : 'hidden from the storefront'}.`,
        'info'
      );
    },
    [courses, notify]
  );

  const deleteCourse = useCallback(
    async (id: string) => {
      await deleteCourseRemote(id);
      setCourses((prev) => {
        const next = prev.filter((c) => c.id !== id);
        persistLocalCourses(next);
        return next;
      });
      notify('Course deleted', 'Removed from the catalog.', 'info');
    },
    [notify]
  );

  // Category CRUD
  const createCategory = useCallback(
    async (name: string, description: string, topics: string[] = []) => {
      const cat: Category = {
        id: uid('cat'),
        name: name.trim(),
        slug: slugify(name),
        description: description.trim(),
        topics: topics.map((t) => t.trim()).filter(Boolean),
        createdAt: new Date().toISOString(),
      };
      await saveCategoryRemote(cat);
      setCategories((prev) => {
        const next = [...prev, cat];
        persistLocalCategories(next);
        return next;
      });
      notify('Category added', cat.name);
      return cat;
    },
    [notify]
  );

  const updateCategory = useCallback(
    async (id: string, name: string, description: string, topics?: string[]) => {
      const existing = categories.find((c) => c.id === id);
      if (!existing) return;
      const updated: Category = {
        ...existing,
        name: name.trim(),
        slug: slugify(name),
        description: description.trim(),
        topics: topics !== undefined ? topics.map((t) => t.trim()).filter(Boolean) : existing.topics,
      };
      await saveCategoryRemote(updated);
      setCategories((prev) => {
        const next = prev.map((c) => (c.id === id ? updated : c));
        persistLocalCategories(next);
        return next;
      });
      notify('Category updated', updated.name);
    },
    [categories, notify]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await deleteCategoryRemote(id);
      setCategories((prev) => {
        const next = prev.filter((c) => c.id !== id);
        persistLocalCategories(next);
        return next;
      });
      notify('Category deleted', undefined, 'info');
    },
    [notify]
  );

  // Orders & Enrollment (Students submit pending orders; course unlock & commission happen ONLY on verified payment settlement)
  const createOrder = useCallback(
    async (
      course: Course,
      paymentMethod: PaymentMethod,
      currencyOverride?: Currency,
      paymentNote = '',
      paymentMeta?: OrderPaymentMeta,
      orderIdOverride?: string
    ) => {
      if (!currentUser || !currentUser.uid) {
        throw new PaymentVerificationError('AUTH_REQUIRED', ENROLL_AUTH_MESSAGE);
      }
      if (isFirebaseConfigured && (!auth?.currentUser || auth.currentUser.uid !== currentUser.uid)) {
        throw new PaymentVerificationError('AUTH_REQUIRED', ENROLL_AUTH_MESSAGE);
      }
      const orderId = orderIdOverride && orderIdOverride.trim() ? orderIdOverride.trim() : uid('ord');
      const orderNum = `SF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const cleanedNote = paymentNote.trim().slice(0, 240);
      let cleanedUtr = '';
      if (paymentMeta?.utrNumber) {
        const utrCheck = validateUtrNumber(paymentMeta.utrNumber);
        if (!utrCheck.valid) {
          throw new PaymentVerificationError(
            'INVALID_UTR',
            utrCheck.error || 'Please enter a valid Transaction ID / UTR number.'
          );
        }
        cleanedUtr = utrCheck.normalized;
      }

      let attribution: { affiliateId: string; referralCode: string; clickId: string } | null = null;
      if (isFirebaseConfigured) {
        attribution = await fetchUserReferralAttribution(currentUser.uid);
      }

      const safeReferralCode =
        attribution?.referralCode && /^[A-Z0-9]{4,20}$/.test(attribution.referralCode)
          ? attribution.referralCode
          : '';
      const safeAffiliateId =
        safeReferralCode && attribution?.affiliateId && attribution.affiliateId !== currentUser.uid
          ? attribution.affiliateId.slice(0, 128)
          : '';

      const txRef = (
        cleanedUtr
          ? cleanedUtr
          : paymentMeta?.gatewayPaymentId
            ? paymentMeta.gatewayPaymentId
            : paymentMeta?.gatewayOrderId
              ? paymentMeta.gatewayOrderId
              : cleanedNote
                ? cleanedNote
                : 'PENDING-VERIFICATION'
      ).slice(0, 120);

      const newOrder: Order = {
        id: orderId,
        orderNumber: orderNum,
        userId: currentUser.uid,
        userName: (currentUser.displayName || 'Learner').slice(0, 100),
        userEmail: (currentUser.email || '').slice(0, 160),
        courseId: course.id,
        courseTitle: (course.title || 'Course').slice(0, 140),
        amountInr: course.priceInr,
        amountUsd: course.priceUsd,
        currency: currencyOverride || currency,
        paymentMethod,
        paymentMode: paymentMeta?.paymentMode || 'manual',
        transactionRef: txRef,
        ...(cleanedUtr ? { utrNumber: cleanedUtr } : {}),
        ...(paymentMeta?.screenshotUrl ? { screenshotUrl: paymentMeta.screenshotUrl } : {}),
        ...(paymentMeta?.screenshotPath ? { screenshotPath: paymentMeta.screenshotPath.slice(0, 400) } : {}),
        ...(paymentMeta?.gatewayProvider ? { gatewayProvider: paymentMeta.gatewayProvider } : {}),
        ...(paymentMeta?.gatewayOrderId ? { gatewayOrderId: paymentMeta.gatewayOrderId.slice(0, 120) } : {}),
        ...(paymentMeta?.gatewayPaymentId ? { gatewayPaymentId: paymentMeta.gatewayPaymentId.slice(0, 120) } : {}),
        paymentNote: cleanedNote,
        status: 'pending',
        affiliateId: safeAffiliateId,
        referralCode: safeReferralCode,
        referralClickId: (safeAffiliateId ? attribution?.clickId || '' : '').slice(0, 128),
        createdAt: new Date().toISOString(),
      };

      if (isFirebaseConfigured) {
        await createPendingOrderWithAffiliateTracking(newOrder);
      } else {
        await saveOrderRemote(newOrder);
      }
      setOrders((prev) => {
        const next = [newOrder, ...prev];
        persistLocalOrders(next);
        return next;
      });

      notify(
        'Order submitted for verification',
        `Order ${orderNum} is pending payment verification. Access unlocks once payment is confirmed.`,
        'info'
      );
      return newOrder;
    },
    [currentUser, currency, notify]
  );

  const updateOrderStatus = useCallback(
    async (
      orderId: string,
      status: OrderStatus,
      options?: { rejectionReason?: string }
    ) => {
      const target = orders.find((o) => o.id === orderId);
      const now = new Date().toISOString();
      const verifiedBy = currentUser?.email || 'admin';
      const rejectionReason = options?.rejectionReason?.trim().slice(0, 300) || '';

      if (isFirebaseConfigured && target && isVerifiedAdmin) {
        const settlement = await adminSettleOrderAndCommission({
          order: target,
          newStatus: status,
          defaultCommissionRate:
            typeof settings.defaultCommissionRate === 'number'
              ? settings.defaultCommissionRate
              : 50,
          rejectionReason,
          verifiedBy,
        });
        setOrders((prev) => {
          const next = prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status,
                  updatedAt: now,
                  ...(status === 'paid' || status === 'rejected'
                    ? { verifiedBy, verifiedAt: now }
                    : {}),
                  ...(status === 'rejected'
                    ? { rejectionReason }
                    : status === 'paid'
                      ? { rejectionReason: '' }
                      : {}),
                }
              : o
          );
          persistLocalOrders(next);
          return next;
        });
        if (status === 'paid') {
          setUsers((prev) =>
            prev.map((u) =>
              u.uid === target.userId && !u.enrolledCourseIds.includes(target.courseId)
                ? { ...u, enrolledCourseIds: [...u.enrolledCourseIds, target.courseId] }
                : u
            )
          );
          if (settlement.commissionCreated) {
            notify(
              'Payment verified & commission recorded',
              `Order marked paid, course unlocked, and ₹${settlement.commissionCreated.commissionAmountInr.toLocaleString('en-IN')} pending commission created for ${settlement.commissionCreated.referralCode}.`
            );
            return;
          }
        } else if (settlement.commissionUpdated) {
          notify(
            'Order & commission updated',
            `Order marked ${status}; linked commission set to ${settlement.commissionUpdated.status}.`,
            'info'
          );
          return;
        }
        notify('Order updated', `Status changed to ${status}.`);
        return;
      }

      const patch: Partial<Order> = {
        status,
        updatedAt: now,
        ...(status === 'paid' || status === 'rejected' ? { verifiedBy, verifiedAt: now } : {}),
        ...(status === 'rejected' ? { rejectionReason } : status === 'paid' ? { rejectionReason: '' } : {}),
      };
      await updateOrderRemote(orderId, patch);
      setOrders((prev) => {
        const next = prev.map((o) => (o.id === orderId ? { ...o, ...patch } : o));
        persistLocalOrders(next);
        return next;
      });
      notify('Order updated', `Status changed to ${status}.`);
    },
    [orders, isVerifiedAdmin, currentUser, settings.defaultCommissionRate, notify]
  );

  // User & Affiliate Admin Actions
  const updateUserRole = useCallback(
    async (userUid: string, role: UserRole) => {
      await updateUserRemote(userUid, { role });
      setUsers((prev) => {
        const next = prev.map((u) => (u.uid === userUid ? { ...u, role } : u));
        persistLocalUsers(next);
        return next;
      });
      notify('Role updated', `User role set to ${role}.`);
    },
    [notify]
  );

  const updateUserStatus = useCallback(
    async (userUid: string, status: UserStatus) => {
      await updateUserRemote(userUid, { status });
      setUsers((prev) => {
        const next = prev.map((u) => (u.uid === userUid ? { ...u, status } : u));
        persistLocalUsers(next);
        return next;
      });
      notify('Account status updated', `User is now ${status}.`, 'info');
    },
    [notify]
  );

  const updateAffiliateEarnings = useCallback(
    async (userUid: string, referralEarningsInr: number) => {
      const safeVal = Math.max(0, Number(referralEarningsInr) || 0);
      await updateUserRemote(userUid, { referralEarningsInr: safeVal });
      setUsers((prev) => {
        const next = prev.map((u) =>
          u.uid === userUid ? { ...u, referralEarningsInr: safeVal } : u
        );
        persistLocalUsers(next);
        return next;
      });
      notify('Affiliate balance updated', `Earnings set to ₹${safeVal.toLocaleString('en-IN')}.`);
    },
    [notify]
  );

  const updateUserCourses = useCallback(
    async (userUid: string, enrolledCourseIds: string[]) => {
      const uniqueIds = Array.from(new Set(enrolledCourseIds));
      await updateUserRemote(userUid, {
        enrolledCourseIds: uniqueIds,
        updatedAt: new Date().toISOString(),
      });
      setUsers((prev) => {
        const next = prev.map((u) =>
          u.uid === userUid ? { ...u, enrolledCourseIds: uniqueIds } : u
        );
        persistLocalUsers(next);
        return next;
      });
      setCurrentUser((prev) =>
        prev && prev.uid === userUid ? { ...prev, enrolledCourseIds: uniqueIds } : prev
      );
      notify('Course access updated', `User now has access to ${uniqueIds.length} package(s).`);
    },
    [notify]
  );

  // Messages
  const submitContactMessage = useCallback(
    async (payload: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) => {
      const msg: ContactMessage = {
        ...payload,
        id: uid('msg'),
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      await saveMessageRemote(msg);
      setMessages((prev) => {
        const next = [msg, ...prev];
        persistLocalMessages(next);
        return next;
      });
      notify('Message received', 'Our team will get back to you shortly.');
    },
    [notify]
  );

  const toggleMessageStatus = useCallback(
    async (messageId: string) => {
      const target = messages.find((m) => m.id === messageId);
      if (!target) return;
      const nextStatus: ContactMessage['status'] = target.status === 'new' ? 'resolved' : 'new';
      await updateMessageRemote(messageId, nextStatus);
      setMessages((prev) => {
        const next = prev.map((m) => (m.id === messageId ? { ...m, status: nextStatus } : m));
        persistLocalMessages(next);
        return next;
      });
      notify('Inquiry updated', `Marked as ${nextStatus}.`, 'info');
    },
    [messages, notify]
  );

  // Settings
  const updateSettings = useCallback(
    async (updates: Partial<PlatformSettings>) => {
      const merged = { ...settings, ...updates };
      await saveSettingsRemote(merged);
      setSettings(merged);
      persistLocalSettings(merged);
      if (updates.defaultCurrency) setCurrency(updates.defaultCurrency);
      notify('Settings saved', 'Website content and preferences updated.');
    },
    [settings, notify]
  );

  const updatePaymentConfig = useCallback(
    async (updates: Partial<PaymentConfig>) => {
      const merged: PaymentConfig = { ...paymentConfig, ...updates };
      const saved = await savePaymentConfigRemote(merged);
      setPaymentConfig(saved);
      notify('Payment settings saved', 'Centralized payment configuration updated.');
      return saved;
    },
    [paymentConfig, notify]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      loading,
      isFirebaseLive: isFirebaseConfigured,
      firebaseConnectionState,
      currentUser,
      isVerifiedAdmin,
      currency,
      setCurrency,
      courses,
      publishedCourses,
      categories,
      users,
      orders,
      messages,
      settings,
      paymentConfig,
      toasts,
      notify,
      dismissToast,
      login,
      register,
      loginWithGoogle,
      loginAdminWithGoogle,
      logout,
      resetPassword,
      updateOwnProfile,
      toggleLessonComplete,
      seedStarterCatalog,
      createCourse,
      updateCourse,
      toggleCoursePublish,
      deleteCourse,
      createCategory,
      updateCategory,
      deleteCategory,
      createOrder,
      updateOrderStatus,
      updateUserRole,
      updateUserStatus,
      updateUserCourses,
      updateAffiliateEarnings,
      submitContactMessage,
      toggleMessageStatus,
      updateSettings,
      updatePaymentConfig,
    }),
    [
      loading,
      firebaseConnectionState,
      currentUser,
      isVerifiedAdmin,
      currency,
      courses,
      publishedCourses,
      categories,
      users,
      orders,
      messages,
      settings,
      paymentConfig,
      toasts,
      notify,
      dismissToast,
      login,
      register,
      loginWithGoogle,
      loginAdminWithGoogle,
      logout,
      resetPassword,
      updateOwnProfile,
      toggleLessonComplete,
      seedStarterCatalog,
      createCourse,
      updateCourse,
      toggleCoursePublish,
      deleteCourse,
      createCategory,
      updateCategory,
      deleteCategory,
      createOrder,
      updateOrderStatus,
      updateUserRole,
      updateUserStatus,
      updateUserCourses,
      updateAffiliateEarnings,
      submitContactMessage,
      toggleMessageStatus,
      updateSettings,
      updatePaymentConfig,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
