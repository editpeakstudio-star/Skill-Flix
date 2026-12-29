import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  INITIAL_CATEGORIES,
  INITIAL_COURSES,
  INITIAL_MESSAGES,
  INITIAL_ORDERS,
  INITIAL_SETTINGS,
  INITIAL_USERS,
} from '../data/seedData';
import {
  checkIsFirebaseAdmin,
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
import { auth, isFirebaseConfigured, testFirestoreConnection } from '../lib/firebase';
import type {
  Category,
  ContactMessage,
  Course,
  Currency,
  Order,
  OrderStatus,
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
  currency: Currency;
  setCurrency: (c: Currency) => void;
  courses: Course[];
  publishedCourses: Course[];
  categories: Category[];
  users: UserProfile[];
  orders: Order[];
  messages: ContactMessage[];
  settings: PlatformSettings;
  toasts: ToastItem[];
  notify: (title: string, description?: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  // Auth
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateOwnProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'bio' | 'avatarUrl'>>) => Promise<void>;
  toggleLessonComplete: (lessonId: string) => Promise<void>;
  // Course CRUD
  createCourse: (input: Omit<Course, 'id' | 'slug' | 'createdAt' | 'updatedAt'>) => Promise<Course>;
  updateCourse: (id: string, updates: Partial<Course>) => Promise<void>;
  toggleCoursePublish: (id: string) => Promise<void>;
  deleteCourse: (id: string) => Promise<void>;
  // Category CRUD
  createCategory: (name: string, description: string) => Promise<Category>;
  updateCategory: (id: string, name: string, description: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  // Orders & Enrollment
  createOrder: (course: Course, paymentMethod: PaymentMethod, currencyOverride?: Currency) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  // Users
  updateUserRole: (userUid: string, role: UserRole) => Promise<void>;
  updateUserStatus: (userUid: string, status: UserStatus) => Promise<void>;
  // Messages
  submitContactMessage: (payload: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) => Promise<void>;
  toggleMessageStatus: (messageId: string) => Promise<void>;
  // Settings
  updateSettings: (updates: Partial<PlatformSettings>) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [firebaseConnectionState, setFirebaseConnectionState] = useState<'connected' | 'unconfigured' | 'offline'>(
    isFirebaseConfigured ? 'connected' : 'unconfigured'
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [currency, setCurrency] = useState<Currency>('INR');

  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [users, setUsers] = useState<UserProfile[]>(INITIAL_USERS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [messages, setMessages] = useState<ContactMessage[]>(INITIAL_MESSAGES);
  const [settings, setSettings] = useState<PlatformSettings>(INITIAL_SETTINGS);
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
        const data = await loadInitialData(true);
        if (!mounted) return;
        setCourses(data.courses);
        setCategories(data.categories);
        setUsers(data.users);
        setOrders(data.orders);
        setMessages(data.messages);
        setSettings(data.settings);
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
        let isAdm = false;
        if (fbUser) {
          isAdm = await checkIsFirebaseAdmin(fbUser.uid);
          const profile = await fetchUserProfile(fbUser.uid);
          if (profile) {
            setCurrentUser(isAdm ? { ...profile, role: 'admin' } : profile);
          } else {
            setCurrentUser({
              uid: fbUser.uid,
              displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Learner',
              email: fbUser.email || '',
              phone: fbUser.phoneNumber || '',
              bio: '',
              avatarUrl: fbUser.photoURL || undefined,
              role: isAdm ? 'admin' : 'student',
              status: 'active',
              enrolledCourseIds: [],
              completedLessonIds: [],
              referralCode: `SF-${fbUser.uid.slice(0, 6).toUpperCase()}`,
              referralEarningsInr: 0,
              createdAt: new Date().toISOString(),
            });
          }
        } else {
          setCurrentUser(null);
        }

        const data = await loadInitialData(isAdm);
        if (!mounted) return;
        setCourses(data.courses);
        setCategories(data.categories);
        setUsers(data.users);
        setOrders(data.orders);
        setMessages(data.messages);
        setSettings(data.settings);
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

  const publishedCourses = useMemo(() => courses.filter((c) => c.published), [courses]);

  // Auth actions
  const login = useCallback(async (email: string, password: string) => {
    const profile = await signInWithEmail(email, password);
    setCurrentUser(profile);
    if (isFirebaseConfigured) {
      const data = await loadInitialData(profile.role === 'admin');
      setCourses(data.courses);
      setCategories(data.categories);
      setUsers(data.users);
      setOrders(data.orders);
      setMessages(data.messages);
    }
    notify('Welcome back', `Signed in as ${profile.displayName}`);
    return profile;
  }, [notify]);

  const register = useCallback(
    async (name: string, email: string, password: string, phone = '') => {
      const profile = await registerWithEmail(name, email, password, phone);
      setCurrentUser(profile);
      setUsers((prev) => {
        const next = prev.some((u) => u.uid === profile.uid) ? prev : [profile, ...prev];
        persistLocalUsers(next);
        return next;
      });
      notify('Account created', `Welcome to SKILL FLIX, ${profile.displayName}`);
      return profile;
    },
    [notify]
  );

  const loginWithGoogle = useCallback(async () => {
    const profile = await signInWithGoogleProvider();
    setCurrentUser(profile);
    notify('Signed in with Google', `Welcome, ${profile.displayName}`);
    return profile;
  }, [notify]);

  const logout = useCallback(async () => {
    await signOutCurrentUser();
    setCurrentUser(null);
    notify('Signed out', 'See you soon on SKILL FLIX.', 'info');
  }, [notify]);

  const resetPassword = useCallback(
    async (email: string) => {
      await triggerPasswordReset(email);
      notify(
        'Reset link sent',
        isFirebaseConfigured
          ? `Check ${email} for Firebase password reset instructions.`
          : `Preview mode: password reset simulated for ${email}.`,
        'info'
      );
    },
    [notify]
  );

  const updateOwnProfile = useCallback(
    async (updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'bio' | 'avatarUrl'>>) => {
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
    async (name: string, description: string) => {
      const cat: Category = {
        id: uid('cat'),
        name: name.trim(),
        slug: slugify(name),
        description: description.trim(),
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
    async (id: string, name: string, description: string) => {
      const existing = categories.find((c) => c.id === id);
      if (!existing) return;
      const updated: Category = { ...existing, name: name.trim(), slug: slugify(name), description: description.trim() };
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

  // Orders & Enrollment
  const createOrder = useCallback(
    async (course: Course, paymentMethod: PaymentMethod, currencyOverride?: Currency) => {
      if (!currentUser) {
        throw new Error('Please sign in to complete enrollment.');
      }
      const orderNum = `SF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const newOrder: Order = {
        id: uid('ord'),
        orderNumber: orderNum,
        userId: currentUser.uid,
        userName: currentUser.displayName,
        userEmail: currentUser.email,
        courseId: course.id,
        courseTitle: course.title,
        amountInr: course.priceInr,
        amountUsd: course.priceUsd,
        currency: currencyOverride || currency,
        paymentMethod,
        transactionRef: `${paymentMethod.slice(0, 3).toUpperCase()}-${Math.floor(1000000000 + Math.random() * 8999999999)}`,
        status: 'paid',
        createdAt: new Date().toISOString(),
      };

      await saveOrderRemote(newOrder);
      setOrders((prev) => {
        const next = [newOrder, ...prev];
        persistLocalOrders(next);
        return next;
      });

      const enrolledCourseIds = currentUser.enrolledCourseIds.includes(course.id)
        ? currentUser.enrolledCourseIds
        : [...currentUser.enrolledCourseIds, course.id];
      const updatedUser = { ...currentUser, enrolledCourseIds, updatedAt: new Date().toISOString() };
      await updateUserRemote(currentUser.uid, { enrolledCourseIds, updatedAt: updatedUser.updatedAt });
      setCurrentUser(updatedUser);
      setUsers((prev) => {
        const next = prev.map((u) => (u.uid === currentUser.uid ? updatedUser : u));
        persistLocalUsers(next);
        return next;
      });

      notify('Enrollment confirmed', `You now have lifetime access to ${course.title}.`);
      return newOrder;
    },
    [currentUser, currency, notify]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      await updateOrderRemote(orderId, { status });
      setOrders((prev) => {
        const next = prev.map((o) => (o.id === orderId ? { ...o, status } : o));
        persistLocalOrders(next);
        return next;
      });
      notify('Order updated', `Status changed to ${status}.`);
    },
    [notify]
  );

  // User Admin Actions
  const updateUserRole = useCallback(
    async (userUid: string, role: UserRole) => {
      await updateUserRemote(userUid, { role });
      setUsers((prev) => {
        const next = prev.map((u) => (u.uid === userUid ? { ...u, role } : u));
        persistLocalUsers(next);
        return next;
      });
      if (currentUser?.uid === userUid) {
        setCurrentUser({ ...currentUser, role });
      }
      notify('Role updated', `User role set to ${role}.`);
    },
    [currentUser, notify]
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
      notify('Settings saved', 'Platform preferences updated.');
    },
    [settings, notify]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      loading,
      isFirebaseLive: isFirebaseConfigured,
      firebaseConnectionState,
      currentUser,
      currency,
      setCurrency,
      courses,
      publishedCourses,
      categories,
      users,
      orders,
      messages,
      settings,
      toasts,
      notify,
      dismissToast,
      login,
      register,
      loginWithGoogle,
      logout,
      resetPassword,
      updateOwnProfile,
      toggleLessonComplete,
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
      submitContactMessage,
      toggleMessageStatus,
      updateSettings,
    }),
    [
      loading,
      firebaseConnectionState,
      currentUser,
      currency,
      courses,
      publishedCourses,
      categories,
      users,
      orders,
      messages,
      settings,
      toasts,
      notify,
      dismissToast,
      login,
      register,
      loginWithGoogle,
      logout,
      resetPassword,
      updateOwnProfile,
      toggleLessonComplete,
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
      submitContactMessage,
      toggleMessageStatus,
      updateSettings,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
