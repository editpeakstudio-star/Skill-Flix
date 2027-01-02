import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as fbUpdateProfile,
} from 'firebase/auth';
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
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  INITIAL_CATEGORIES,
  INITIAL_COURSES,
  INITIAL_MESSAGES,
  INITIAL_ORDERS,
  INITIAL_SETTINGS,
  INITIAL_USERS,
  PREMIUM_COURSES,
} from '../data/seedData';
import type {
  Category,
  ContactMessage,
  Course,
  Order,
  PlatformSettings,
  UserProfile,
} from '../types';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  isSafeUrl,
  isVerifiedGoogleAdminSession,
  OperationType,
  storage,
} from './firebase';
import { recordSignupReferral } from './affiliateService';

const STORAGE_KEYS = {
  courses: 'skillflix_courses_v2',
  categories: 'skillflix_categories_v2',
  users: 'skillflix_users_v2',
  orders: 'skillflix_orders_v2',
  messages: 'skillflix_messages_v2',
  settings: 'skillflix_settings_v2',
  sessionUid: 'skillflix_session_uid_v2',
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function mergeMissingPremiumCourses(existing: Course[]): Course[] {
  const existingIds = new Set(existing.map((c) => c.id));
  const existingSlugs = new Set(existing.map((c) => c.slug.toLowerCase()));
  const additions = PREMIUM_COURSES.filter(
    (c) => !existingIds.has(c.id) && !existingSlugs.has(c.slug.toLowerCase())
  );
  return additions.length > 0 ? [...additions, ...existing] : existing;
}

// -------- Bootstrap Load (real Firestore data when connected) --------
export async function loadInitialData(isAdminUser: boolean) {
  if (!isFirebaseConfigured || !db) {
    return {
      courses: mergeMissingPremiumCourses(readLocal<Course[]>(STORAGE_KEYS.courses, INITIAL_COURSES)),
      categories: readLocal<Category[]>(STORAGE_KEYS.categories, INITIAL_CATEGORIES),
      users: readLocal<UserProfile[]>(STORAGE_KEYS.users, INITIAL_USERS),
      orders: readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS),
      messages: readLocal<ContactMessage[]>(STORAGE_KEYS.messages, INITIAL_MESSAGES),
      settings: readLocal<PlatformSettings>(STORAGE_KEYS.settings, INITIAL_SETTINGS),
    };
  }

  let courses: Course[] = [];
  let categories: Category[] = [];
  let settings: PlatformSettings = INITIAL_SETTINGS;
  let users: UserProfile[] = [];
  let orders: Order[] = [];
  let messages: ContactMessage[] = [];

  try {
    const cQuery = isAdminUser
      ? query(collection(db, 'courses'), limit(150))
      : query(collection(db, 'courses'), where('published', '==', true), limit(150));
    const snap = await getDocs(cQuery);
    courses = mergeMissingPremiumCourses(
      snap.docs.map((d) => ({ ...(d.data() as Course), id: d.id }))
    );
  } catch (err) {
    console.error('Failed to load courses from Firestore:', err);
    courses = mergeMissingPremiumCourses([]);
  }

  try {
    const snap = await getDocs(query(collection(db, 'categories'), limit(50)));
    categories = snap.docs.map((d) => ({ ...(d.data() as Category), id: d.id }));
  } catch (err) {
    console.error('Failed to load categories from Firestore:', err);
    categories = [];
  }

  try {
    const sSnap = await getDoc(doc(db, 'settings', 'global'));
    if (sSnap.exists()) {
      settings = { ...INITIAL_SETTINGS, ...(sSnap.data() as PlatformSettings) };
    }
  } catch {
    settings = INITIAL_SETTINGS;
  }

  if (auth?.currentUser) {
    try {
      const oQuery = isAdminUser
        ? query(collection(db, 'orders'), limit(250))
        : query(collection(db, 'orders'), where('userId', '==', auth.currentUser.uid), limit(50));
      const snap = await getDocs(oQuery);
      orders = snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
    } catch {
      orders = [];
    }
  }

  if (isAdminUser) {
    try {
      const uSnap = await getDocs(query(collection(db, 'users'), limit(250)));
      users = uSnap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }));
    } catch (err) {
      console.error('Failed to load users from Firestore:', err);
      users = [];
    }

    try {
      const mSnap = await getDocs(query(collection(db, 'contactMessages'), limit(100)));
      messages = mSnap.docs.map((d) => ({ ...(d.data() as ContactMessage), id: d.id }));
    } catch (err) {
      console.error('Failed to load inquiries from Firestore:', err);
      messages = [];
    }
  }

  return {
    courses,
    categories,
    users,
    orders,
    messages,
    settings,
  };
}

// -------- Non-destructive Admin Starter Seed (only writes missing docs) --------
export async function seedMissingStarterCatalog(): Promise<{
  categoriesAdded: number;
  coursesAdded: number;
}> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  if (!isVerifiedGoogleAdminSession(auth?.currentUser)) {
    throw new Error('Only authorized Google administrators can initialize catalog data.');
  }

  let categoriesAdded = 0;
  let coursesAdded = 0;

  for (const cat of INITIAL_CATEGORIES) {
    const refDoc = doc(db, 'categories', cat.id);
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await setDoc(refDoc, cat);
      categoriesAdded += 1;
    }
  }

  for (const course of INITIAL_COURSES) {
    const refDoc = doc(db, 'courses', course.id);
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await setDoc(refDoc, course);
      coursesAdded += 1;
    }
  }

  const settingsRef = doc(db, 'settings', 'global');
  const settingsSnap = await getDoc(settingsRef);
  if (!settingsSnap.exists()) {
    await setDoc(settingsRef, INITIAL_SETTINGS);
  }

  return { categoriesAdded, coursesAdded };
}

// -------- Auth Helpers --------
export async function fetchUserProfile(userUid: string): Promise<UserProfile | null> {
  if (!isFirebaseConfigured || !db) {
    const users = readLocal<UserProfile[]>(STORAGE_KEYS.users, INITIAL_USERS);
    return users.find((u) => u.uid === userUid) ?? null;
  }
  try {
    const snap = await getDoc(doc(db, 'users', userUid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${userUid}`);
  }
}

export function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message = err instanceof Error ? err.message : String(err || '');

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    message.includes('auth/invalid-credential') ||
    message.includes('auth/wrong-password') ||
    message.includes('auth/user-not-found')
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/invalid-email' || message.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/email-already-in-use' || message.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password' || message.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/too-many-requests' || message.includes('auth/too-many-requests')) {
    return 'Too many failed attempts. Please wait a minute and try again.';
  }
  if (code === 'auth/network-request-failed' || message.includes('auth/network-request-failed')) {
    return 'Network error while connecting to Firebase. Please check your connection and try again.';
  }
  if (code === 'auth/user-disabled' || message.includes('auth/user-disabled')) {
    return 'This account has been disabled by an administrator.';
  }
  if (code === 'auth/operation-not-allowed' || message.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication -> Sign-in method.';
  }
  if (message.startsWith('{') && message.includes('"error"')) {
    return 'Could not sync your profile right now. Please try again.';
  }
  return message || 'Unable to complete authentication. Please try again.';
}

export async function signInWithEmail(email: string, password: string): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth || !db) {
    const users = readLocal<UserProfile[]>(STORAGE_KEYS.users, INITIAL_USERS);
    const match = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!match) {
      throw new Error('No account found for that email address.');
    }
    if (match.status === 'suspended') {
      throw new Error('This account has been suspended by an administrator.');
    }
    writeLocal(STORAGE_KEYS.sessionUid, match.uid);
    return match;
  }

  let cred;
  try {
    cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }

  const isAdm = isVerifiedGoogleAdminSession(cred.user);
  let existing: UserProfile | null = null;
  try {
    existing = await fetchUserProfile(cred.user.uid);
  } catch (err) {
    console.warn('Could not read user profile after sign-in, continuing with auth session:', err);
    existing = null;
  }

  if (existing) {
    if (existing.status === 'suspended' && !isAdm) {
      await signOut(auth);
      throw new Error('This account has been suspended. Contact support for help.');
    }
    // Admin access strictly matches the two-email allowlist enforced in firestore.rules
    return {
      ...existing,
      displayName: existing.displayName || cred.user.displayName || email.split('@')[0],
      avatarUrl: existing.avatarUrl || cred.user.photoURL || undefined,
      role: isAdm ? 'admin' : existing.role === 'admin' ? 'student' : existing.role,
    };
  }

  const profile: UserProfile = {
    uid: cred.user.uid,
    displayName: cred.user.displayName || email.split('@')[0],
    email: cred.user.email || email.trim(),
    phone: cred.user.phoneNumber || '',
    bio: '',
    // Keep stored role 'student' on initial doc creation to satisfy firestore.rules create checks;
    // true admin permissions are enforced via the two-email allowlist in firestore.rules.
    role: 'student',
    status: 'active',
    enrolledCourseIds: [],
    completedLessonIds: [],
    referralCode: `SF-${cred.user.uid.slice(0, 6).toUpperCase()}`,
    referralEarningsInr: 0,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'users', cred.user.uid), profile);
  } catch (err) {
    console.warn('Deferred creating user profile doc on sign-in:', err);
  }
  return isAdm ? { ...profile, role: 'admin' } : profile;
}

export async function sendCurrentEmailVerification(): Promise<void> {
  if (!auth?.currentUser) {
    throw new Error('Please sign in first to send a verification email.');
  }
  if (auth.currentUser.emailVerified) {
    return;
  }
  await sendEmailVerification(auth.currentUser);
}

export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string,
  phone = '',
  state = ''
): Promise<UserProfile> {
  const safeName = displayName.trim().slice(0, 100);
  const safeEmail = email.trim().slice(0, 160);
  const safePhone = phone.trim().slice(0, 30);
  const safeState = state.trim().slice(0, 80);

  if (!isFirebaseConfigured || !auth || !db) {
    const users = readLocal<UserProfile[]>(STORAGE_KEYS.users, INITIAL_USERS);
    const exists = users.some((u) => u.email.toLowerCase() === safeEmail.toLowerCase());
    if (exists) {
      throw new Error('An account with this email already exists.');
    }
    const newUser: UserProfile = {
      uid: uid('usr'),
      displayName: safeName,
      email: safeEmail.toLowerCase(),
      phone: safePhone,
      state: safeState,
      bio: '',
      role: 'student',
      status: 'active',
      enrolledCourseIds: [],
      completedLessonIds: [],
      referralCode: `SF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      referralEarningsInr: 0,
      createdAt: new Date().toISOString(),
    };
    writeLocal(STORAGE_KEYS.users, [newUser, ...users]);
    writeLocal(STORAGE_KEYS.sessionUid, newUser.uid);
    return newUser;
  }

  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, safeEmail, password);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
  try {
    await fbUpdateProfile(cred.user, { displayName: safeName });
  } catch {
    // non-fatal if displayName update is deferred
  }

  const isAdm = isVerifiedGoogleAdminSession(cred.user);
  const newUser: UserProfile = {
    uid: cred.user.uid,
    displayName: safeName,
    email: cred.user.email || safeEmail,
    phone: safePhone,
    state: safeState,
    bio: '',
    role: 'student',
    status: 'active',
    enrolledCourseIds: [],
    completedLessonIds: [],
    referralCode: `SF-${cred.user.uid.slice(0, 6).toUpperCase()}`,
    referralEarningsInr: 0,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'users', cred.user.uid), newUser);
    await recordSignupReferral(newUser);
  } catch (err) {
    console.warn('Could not save profile doc immediately after registration:', err);
  }
  return isAdm ? { ...newUser, role: 'admin' } : newUser;
}

export async function signInWithGoogleProvider(): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error('Firebase Authentication is not configured.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const isAdm = isVerifiedGoogleAdminSession(cred.user);
  const existing = await fetchUserProfile(cred.user.uid);
  if (existing) {
    if (existing.status === 'suspended' && !isAdm) {
      await signOut(auth);
      throw new Error('This account has been suspended. Contact support for help.');
    }
    return { ...existing, role: isAdm ? 'admin' : existing.role === 'admin' ? 'student' : existing.role };
  }
  const newUser: UserProfile = {
    uid: cred.user.uid,
    displayName: cred.user.displayName || 'Learner',
    email: cred.user.email || '',
    phone: cred.user.phoneNumber || '',
    bio: '',
    avatarUrl: cred.user.photoURL || undefined,
    role: 'student',
    status: 'active',
    enrolledCourseIds: [],
    completedLessonIds: [],
    referralCode: `SF-${cred.user.uid.slice(0, 6).toUpperCase()}`,
    referralEarningsInr: 0,
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'users', cred.user.uid), newUser);
  await recordSignupReferral(newUser);
  return isAdm ? { ...newUser, role: 'admin' } : newUser;
}

// Strict Google Sign-In for Admin Portal — immediately signs out unauthorized Google accounts
export async function signInAdminWithGoogleProvider(): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error('Firebase Authentication is not configured.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);

  if (!isVerifiedGoogleAdminSession(cred.user)) {
    await signOut(auth);
    throw new Error('Access Denied: This Google account is not authorized for admin access.');
  }

  const existing = await fetchUserProfile(cred.user.uid);
  if (existing) {
    return { ...existing, role: 'admin' };
  }

  const profileDoc: UserProfile = {
    uid: cred.user.uid,
    displayName: cred.user.displayName || 'Admin',
    email: cred.user.email || '',
    phone: cred.user.phoneNumber || '',
    bio: '',
    avatarUrl: cred.user.photoURL || undefined,
    // Firestore rules enforce role == 'student' on initial doc creation;
    // true admin authorization is strictly verified via Google token email in firestore.rules.
    role: 'student',
    status: 'active',
    enrolledCourseIds: [],
    completedLessonIds: [],
    referralCode: `SF-${cred.user.uid.slice(0, 6).toUpperCase()}`,
    referralEarningsInr: 0,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'users', cred.user.uid), profileDoc);
  } catch {
    // Non-fatal if doc already exists under strict rules
  }
  return { ...profileDoc, role: 'admin' };
}

export async function triggerPasswordReset(email: string): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function signOutCurrentUser(): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    localStorage.removeItem(STORAGE_KEYS.sessionUid);
    return;
  }
  await signOut(auth);
}

export function getSavedPreviewSessionUid(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.sessionUid);
  } catch {
    return null;
  }
}

// -------- Persistence Writers --------
export function persistLocalCourses(courses: Course[]) {
  if (!isFirebaseConfigured) writeLocal(STORAGE_KEYS.courses, courses);
}
export function persistLocalCategories(categories: Category[]) {
  if (!isFirebaseConfigured) writeLocal(STORAGE_KEYS.categories, categories);
}
export function persistLocalUsers(users: UserProfile[]) {
  if (!isFirebaseConfigured) writeLocal(STORAGE_KEYS.users, users);
}
export function persistLocalOrders(orders: Order[]) {
  if (!isFirebaseConfigured) writeLocal(STORAGE_KEYS.orders, orders);
}
export function persistLocalMessages(messages: ContactMessage[]) {
  if (!isFirebaseConfigured) writeLocal(STORAGE_KEYS.messages, messages);
}
export function persistLocalSettings(settings: PlatformSettings) {
  if (!isFirebaseConfigured) writeLocal(STORAGE_KEYS.settings, settings);
}

export async function saveCourseRemote(course: Course): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  if (!isSafeUrl(course.thumbnailUrl)) {
    throw new Error('Thumbnail URL must start with https://, http://, or /');
  }
  try {
    await setDoc(doc(db, 'courses', course.id), course);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `courses/${course.id}`);
  }
}

export async function deleteCourseRemote(courseId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `courses/${courseId}`);
  }
}

export async function saveCategoryRemote(category: Category): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(doc(db, 'categories', category.id), category);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${category.id}`);
  }
}

export async function deleteCategoryRemote(categoryId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function saveOrderRemote(order: Order): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  if (!auth?.currentUser || auth.currentUser.uid !== order.userId) {
    throw new Error('Please sign in to your account before enrolling in a course.');
  }
  try {
    await setDoc(doc(db, 'orders', order.id), order);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${order.id}`);
  }
}

export async function updateOrderRemote(orderId: string, partial: Partial<Order>): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await updateDoc(doc(db, 'orders', orderId), partial);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function updateUserRemote(userUid: string, partial: Partial<UserProfile>): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await updateDoc(doc(db, 'users', userUid), partial);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userUid}`);
  }
}

export async function saveMessageRemote(message: ContactMessage): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(doc(db, 'contactMessages', message.id), message);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `contactMessages/${message.id}`);
  }
}

export async function updateMessageRemote(messageId: string, status: 'new' | 'resolved'): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await updateDoc(doc(db, 'contactMessages', messageId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `contactMessages/${messageId}`);
  }
}

export async function saveSettingsRemote(settings: PlatformSettings): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(doc(db, 'settings', 'global'), settings);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/global');
  }
}

export async function uploadThumbnailAsset(file: File, courseId: string): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, JPG, or WebP).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Thumbnail image must be smaller than 5 MB.');
  }
  if (!isFirebaseConfigured || !storage) {
    throw new Error('Firebase Storage is not configured.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `courses/${courseId}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

export function formatMoney(amountInr: number, amountUsd: number, currency: 'INR' | 'USD'): string {
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amountUsd);
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amountInr);
}
