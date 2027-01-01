export type Currency = 'INR' | 'USD';

export type UserRole = 'student' | 'instructor' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type OrderStatus = 'paid' | 'pending' | 'refunded' | 'failed' | 'rejected';
export type PaymentMethod = 'UPI' | 'Card' | 'NetBanking' | 'Wallet';
export type PaymentMode = 'manual' | 'automatic';
export type PaymentGatewayProvider = 'razorpay' | 'cashfree' | 'stripe' | 'custom';
export type PaymentGatewayMode = 'test' | 'live';
export type CourseLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';

export interface PaymentConfig {
  manualEnabled: boolean;
  upiId: string;
  payeeName: string;
  requireScreenshot: boolean;
  manualInstructions: string;
  autoEnabled: boolean;
  gatewayProvider: PaymentGatewayProvider;
  gatewayMode: PaymentGatewayMode;
  publicKeyId: string;
  autoInstructions: string;
  supportEmail: string;
  supportWhatsapp: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PaymentGatewayStatus {
  configured: boolean;
  provider: PaymentGatewayProvider;
  mode: PaymentGatewayMode;
  webhookConfigured: boolean;
  publicKeyId: string;
  firestoreAdminConfigured: boolean;
  screenshotProvider?: 'cloudinary';
  screenshotUploadConfigured?: boolean;
  message?: string;
}

export interface OrderPaymentMeta {
  paymentMode?: PaymentMode;
  utrNumber?: string;
  screenshotUrl?: string;
  screenshotPath?: string;
  gatewayProvider?: PaymentGatewayProvider;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  duration: string;
  videoUrl?: string;
  thumbnailUrl?: string;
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
  state?: string;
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
  paymentMode?: PaymentMode;
  transactionRef: string;
  utrNumber?: string;
  screenshotUrl?: string;
  screenshotPath?: string;
  gatewayProvider?: PaymentGatewayProvider;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  paymentNote?: string;
  status: OrderStatus;
  rejectionReason?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  affiliateId?: string;
  referralCode?: string;
  referralClickId?: string;
  createdAt: string;
  updatedAt?: string;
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

export interface PromoBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl?: string;
  active: boolean;
}

export interface FaqItem {
  id: string;
  q: string;
  a: string;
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
  siteUrl?: string;
  defaultCommissionRate?: number;
  attributionWindowDays?: number;
  affiliateProgramEnabled?: boolean;
  banners?: PromoBanner[];
  testimonials?: Testimonial[];
  faqs?: FaqItem[];
}

// -------- Affiliate Referral & Tracking Types --------
export type AffiliateStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type CommissionStatus = 'pending' | 'approved' | 'paid' | 'rejected' | 'reversed';
export type PayoutMethod = 'UPI' | 'BankTransfer' | 'Other';
export type PayoutStatus = 'recorded' | 'completed';

export interface Affiliate {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  referralCode: string;
  referralUrl: string;
  status: AffiliateStatus;
  commissionRate: number;
  customRateEnabled: boolean;
  payoutDetails: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralCodeRecord {
  code: string;
  affiliateId: string;
  affiliateName?: string;
  status: AffiliateStatus;
  createdAt: string;
}

export interface ReferralClick {
  id: string;
  affiliateId: string;
  referralCode: string;
  visitorId: string;
  isUnique: boolean;
  isUniqueForCourse?: boolean;
  courseId?: string;
  courseSlug?: string;
  courseTitle?: string;
  landingPath: string;
  referrerUrl: string;
  createdAt: string;
}

export interface Referral {
  id: string;
  referredUserId: string;
  referredUserName: string;
  affiliateId: string;
  referralCode: string;
  clickId: string;
  courseId?: string;
  courseSlug?: string;
  courseTitle?: string;
  attributionWindowDays: number;
  attributedAt: string;
  createdAt: string;
}

export interface AffiliateOrder {
  id: string;
  orderId: string;
  orderNumber: string;
  affiliateId: string;
  referralCode: string;
  clickId: string;
  referredUserId: string;
  referredUserName: string;
  courseId: string;
  courseTitle: string;
  orderAmountInr: number;
  orderAmountUsd: number;
  currency: Currency;
  paymentStatus: OrderStatus;
  commissionRate: number;
  commissionAmountInr: number;
  purchasedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Commission {
  id: string;
  orderId: string;
  orderNumber: string;
  affiliateOrderId: string;
  affiliateId: string;
  referralCode: string;
  referredUserId: string;
  referredUserName: string;
  courseId: string;
  courseTitle: string;
  orderAmountInr: number;
  commissionRate: number;
  commissionAmountInr: number;
  status: CommissionStatus;
  note: string;
  payoutId: string;
  approvedAt?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payout {
  id: string;
  affiliateId: string;
  affiliateName: string;
  affiliateEmail: string;
  amountInr: number;
  method: PayoutMethod;
  reference: string;
  commissionIds: string[];
  note: string;
  recordedBy: string;
  status: PayoutStatus;
  paidAt: string;
  createdAt: string;
}

export interface StoredReferralAttribution {
  referralCode: string;
  affiliateId: string;
  clickId: string;
  courseId?: string;
  courseSlug?: string;
  courseTitle?: string;
  attributedAt: string;
  expiresAt: string;
  windowDays: number;
}

export interface Instructor {
  id: string;
  name: string;
  role: string;
  specialty: string;
  initials: string;
  coursesCount: number;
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

export interface LeaderboardEntry {
  id: string;
  displayName: string;
  avatarUrl: string;
  verifiedEarningsInr: number;
  updatedAt: string;
}

// -------- Real-Time Two-Way Support Messaging Types --------
export type SupportConversationStatus = 'open' | 'closed';
export type SupportMessageSenderRole = 'user' | 'admin';
export type SupportMessageDeliveryStatus = 'sent' | 'delivered' | 'read';

export interface SupportConversation {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  subject: string;
  status: SupportConversationStatus;
  lastMessageText: string;
  lastMessageSender: SupportMessageSenderRole;
  lastMessageAt: string;
  userUnreadCount: number;
  adminUnreadCount: number;
  closedBy?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: SupportMessageSenderRole;
  senderName: string;
  text: string;
  status: SupportMessageDeliveryStatus;
  createdAt: string;
  readAt?: string;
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
  | 'users'
  | 'affiliates'
  | 'orders'
  | 'support'
  | 'messages'
  | 'settings';
