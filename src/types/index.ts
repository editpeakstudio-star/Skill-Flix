export type Currency = 'INR' | 'USD';

export type UserRole = 'student' | 'instructor' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type OrderStatus = 'paid' | 'pending' | 'refunded' | 'failed';
export type PaymentMethod = 'UPI' | 'Card' | 'NetBanking' | 'Wallet';
export type CourseLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';

export interface CourseLesson {
  id: string;
  title: string;
  duration: string;
  videoUrl?: string;
  isPreview?: boolean;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: CourseLesson[];
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  categoryId: string;
  categoryName: string;
  priceInr: number;
  originalPriceInr: number;
  priceUsd: number;
  originalPriceUsd: number;
  videoCount: number;
  durationHours: number;
  rating: number;
  studentsCount: number;
  level: CourseLevel;
  incomeTrack: string;
  instructorName: string;
  instructorRole: string;
  highlights: string[];
  thumbnailUrl: string;
  artworkVariant: 'skills' | 'editing' | 'marketing' | 'content' | 'ai' | 'business' | 'custom';
  modules: CourseModule[];
  published: boolean;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  topics?: string[];
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  bio: string;
  avatarUrl?: string;
  role: UserRole;
  status: UserStatus;
  enrolledCourseIds: string[];
  completedLessonIds: string[];
  referralCode: string;
  referralEarningsInr: number;
  createdAt: string;
  updatedAt?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseTitle: string;
  amountInr: number;
  amountUsd: number;
  currency: Currency;
  paymentMethod: PaymentMethod;
  transactionRef: string;
  status: OrderStatus;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'resolved';
  createdAt: string;
}

export interface PlatformSettings {
  siteName: string;
  tagline: string;
  supportEmail: string;
  whatsappNumber: string;
  officeAddress: string;
  defaultCurrency: Currency;
  taxPercent: number;
  announcementBanner: string;
  maintenanceMode: boolean;
}

export interface Instructor {
  id: string;
  name: string;
  role: string;
  specialty: string;
  initials: string;
  coursesCount: number;
}

export interface Performer {
  id: string;
  name: string;
  city: string;
  track: string;
  milestone: string;
  initials: string;
}

export interface Testimonial {
  id: string;
  name: string;
  location: string;
  role: string;
  quote: string;
  courseTitle: string;
  rating: number;
  initials: string;
}

export interface IncomeSource {
  id: string;
  title: string;
  description: string;
  potentialRange: string;
  pairedCourseSlug: string;
  pairedCourseTitle: string;
  steps: string[];
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'info';
}

export type AdminTab =
  | 'overview'
  | 'analytics'
  | 'courses'
  | 'categories'
  | 'users'
  | 'affiliates'
  | 'orders'
  | 'payments'
  | 'messages'
  | 'settings';
