import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Handshake,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sun,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { formatMoney } from '../../lib/dataService';
import { adminLoadAffiliateSystemData } from '../../lib/affiliateService';
import {
  type AdminActivityEntry,
  type AdminActivityType,
  logAdminActivity,
  readAdminActivity,
} from '../../lib/adminActivity';
import { downloadCsv } from '../../lib/csvUtils';
import { isSafeUrl } from '../../lib/firebase';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { subscribeAdminConversations } from '../../lib/supportService';
import type {
  AdminTab,
  Affiliate,
  Category,
  Course,
  Order,
  OrderStatus,
  PaymentMode,
  SupportConversation,
  UserProfile,
} from '../../types';
import { Logo } from '../../components/Logo';

const AdminCourseModal = lazyWithRetry(() =>
  import('./AdminCourseModal').then((m) => ({ default: m.AdminCourseModal }))
);
const AdminEpisodeManager = lazyWithRetry(() =>
  import('./AdminEpisodeManager').then((m) => ({ default: m.AdminEpisodeManager }))
);
const AdminAffiliateManager = lazyWithRetry(() =>
  import('./AdminAffiliateManager').then((m) => ({ default: m.AdminAffiliateManager }))
);
const AdminWebsiteContent = lazyWithRetry(() =>
  import('./AdminWebsiteContent').then((m) => ({ default: m.AdminWebsiteContent }))
);
const AdminPaymentSettings = lazyWithRetry(() =>
  import('./AdminPaymentSettings').then((m) => ({ default: m.AdminPaymentSettings }))
);
const AdminUsersManager = lazyWithRetry(() =>
  import('./AdminUsersManager').then((m) => ({ default: m.AdminUsersManager }))
);
const AdminSupportMessages = lazyWithRetry(() =>
  import('./AdminSupportMessages').then((m) => ({ default: m.AdminSupportMessages }))
);

function AdminTabFallback() {
  return (
    <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-200 bg-white/60 dark:border-white/10 dark:bg-[#0D1322]/60">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
    </div>
  );
}

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'affiliates', label: 'Affiliates', icon: Handshake },
  { id: 'orders', label: 'Orders & Payments', icon: ShoppingBag },
  { id: 'support', label: 'Support Messages', icon: Headphones },
  { id: 'messages', label: 'Inquiries', icon: MessageSquare },
  { id: 'settings', label: 'Website Content', icon: Settings },
];

function getIsoDayKey(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export const AdminDashboardPage: React.FC = () => {
  const {
    currentUser,
    isVerifiedAdmin,
    isFirebaseLive,
    courses,
    categories,
    users,
    orders,
    messages,
    currency,
    toggleCoursePublish,
    deleteCourse,
    createCategory,
    updateCategory,
    deleteCategory,
    updateOrderStatus,
    updateUserCourses,
    toggleMessageStatus,
    logout,
    notify,
  } = useApp();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('skillflix_admin_theme') !== 'light';
    } catch {
      return true;
    }
  });

  // Sync Tailwind v4 .dark class scoped while inside Admin
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('skillflix_admin_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
    return () => {
      root.classList.remove('dark');
    };
  }, [isDark]);

  // Activity log state
  const [activityLogs, setActivityLogs] = useState<AdminActivityEntry[]>(() => readAdminActivity());
  const recordActivity = (type: AdminActivityType, title: string, detail: string) => {
    const updated = logAdminActivity(type, title, detail, currentUser?.displayName || 'Admin');
    setActivityLogs(updated);
  };

  // Global search & notifications state
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [affiliatesList, setAffiliatesList] = useState<Affiliate[]>([]);
  const [supportConversations, setSupportConversations] = useState<SupportConversation[]>([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const [selectedSupportConvId, setSelectedSupportConvId] = useState<string | null>(null);
  const prevAdminSupportUnreadRef = useRef<Map<string, number> | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const notifBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isFirebaseLive) return;
    let active = true;
    adminLoadAffiliateSystemData()
      .then((res) => {
        if (active) setAffiliatesList(res.affiliates);
      })
      .catch(() => {
        // affiliate manager handles detailed permission/load errors
      });
    return () => {
      active = false;
    };
  }, [isFirebaseLive]);

  useEffect(() => {
    if (!isFirebaseLive || !isVerifiedAdmin) {
      setSupportConversations([]);
      setSupportLoading(false);
      prevAdminSupportUnreadRef.current = null;
      return;
    }
    setSupportLoading(true);
    prevAdminSupportUnreadRef.current = null;
    const unsub = subscribeAdminConversations(
      (list) => {
        const prevMap = prevAdminSupportUnreadRef.current;
        if (prevMap) {
          for (const conv of list) {
            const prevCount = prevMap.get(conv.id) ?? 0;
            if (conv.adminUnreadCount > prevCount && conv.lastMessageSender === 'user') {
              notify(
                `New support message from ${conv.userName}`,
                conv.subject,
                'info'
              );
              break;
            }
          }
        }
        const nextMap = new Map<string, number>();
        list.forEach((c) => nextMap.set(c.id, c.adminUnreadCount || 0));
        prevAdminSupportUnreadRef.current = nextMap;
        setSupportConversations(list);
        setSupportLoading(false);
      },
      () => {
        setSupportLoading(false);
      }
    );
    return () => unsub();
  }, [isFirebaseLive, isVerifiedAdmin, notify]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifBoxRef.current && !notifBoxRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Courses & Categories state
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [courseSearch, setCourseSearch] = useState('');
  const [courseCatFilter, setCourseCatFilter] = useState('all');
  const [coursesSubTab, setCoursesSubTab] = useState<'packages' | 'episodes' | 'categories'>('packages');
  const [episodeCourseId, setEpisodeCourseId] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatTopics, setNewCatTopics] = useState('');
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  // Users access manager modal & global search jump query
  const [userSearch, setUserSearch] = useState('');
  const [managingUser, setManagingUser] = useState<UserProfile | null>(null);
  const [accessDraftIds, setAccessDraftIds] = useState<string[]>([]);
  const [savingAccess, setSavingAccess] = useState(false);

  // Orders & Payments state
  const [ordersSubTab, setOrdersSubTab] = useState<'transactions' | 'settings'>('transactions');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderModeFilter, setOrderModeFilter] = useState<'all' | PaymentMode>('all');
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [rejectReasonDraft, setRejectReasonDraft] = useState('');

  // ---- SINGLE SOURCE OF TRUTH REVENUE & METRICS ----
  const getOrderAmt = useMemo(
    () => (o: Order) => (currency === 'USD' ? Number(o.amountUsd) || 0 : Number(o.amountInr) || 0),
    [currency]
  );

  const paidOrders = useMemo(() => orders.filter((o) => o.status === 'paid'), [orders]);
  const pendingOrders = useMemo(() => orders.filter((o) => o.status === 'pending'), [orders]);
  const rejectedOrders = useMemo(() => orders.filter((o) => o.status === 'rejected'), [orders]);
  const otherOrders = useMemo(
    () => orders.filter((o) => o.status === 'refunded' || o.status === 'failed' || o.status === 'rejected'),
    [orders]
  );

  const totalRevenueInr = useMemo(
    () => paidOrders.reduce((acc, o) => acc + (Number(o.amountInr) || 0), 0),
    [paidOrders]
  );
  const totalRevenueUsd = useMemo(
    () => paidOrders.reduce((acc, o) => acc + (Number(o.amountUsd) || 0), 0),
    [paidOrders]
  );
  const pendingRevenueInr = useMemo(
    () => pendingOrders.reduce((acc, o) => acc + (Number(o.amountInr) || 0), 0),
    [pendingOrders]
  );
  const pendingRevenueUsd = useMemo(
    () => pendingOrders.reduce((acc, o) => acc + (Number(o.amountUsd) || 0), 0),
    [pendingOrders]
  );
  const refundedRevenueInr = useMemo(
    () => otherOrders.reduce((acc, o) => acc + (Number(o.amountInr) || 0), 0),
    [otherOrders]
  );
  const refundedRevenueUsd = useMemo(
    () => otherOrders.reduce((acc, o) => acc + (Number(o.amountUsd) || 0), 0),
    [otherOrders]
  );

  const activeCurrencyTotal = currency === 'USD' ? totalRevenueUsd : totalRevenueInr;
  const avgOrderVal = paidOrders.length ? Math.round(activeCurrencyTotal / paidOrders.length) : 0;
  const currencySymbol = currency === 'USD' ? '$' : '₹';

  const publishedCount = useMemo(() => courses.filter((c) => c.published).length, [courses]);
  const totalStudents = useMemo(() => users.filter((u) => u.role === 'student').length, [users]);
  const activeAffiliatesCount = useMemo(
    () =>
      affiliatesList.length > 0
        ? affiliatesList.filter((a) => a.status === 'active' || a.status === 'pending').length
        : users.filter((u) => Boolean(u.referralCode)).length,
    [affiliatesList, users]
  );
  const totalAffiliateCreditsInr = useMemo(
    () => users.reduce((sum, u) => sum + (Number(u.referralEarningsInr) || 0), 0),
    [users]
  );
  const unreadMessagesList = useMemo(
    () => messages.filter((m) => m.status === 'new'),
    [messages]
  );
  const unreadSupportConvs = useMemo(
    () => supportConversations.filter((c) => c.adminUnreadCount > 0),
    [supportConversations]
  );
  const unreadSupportTotal = useMemo(
    () => unreadSupportConvs.reduce((sum, c) => sum + c.adminUnreadCount, 0),
    [unreadSupportConvs]
  );
  const totalNotifCount = pendingOrders.length + unreadMessagesList.length + unreadSupportTotal;

  // Consistent chronological revenue timeline grouped strictly by YYYY-MM-DD
  const revenueTimeline = useMemo(() => {
    const map = new Map<string, { dateKey: string; label: string; revenue: number; orders: number }>();
    for (const o of paidOrders) {
      const key = getIsoDayKey(o.createdAt);
      if (!key) continue;
      const d = new Date(o.createdAt);
      const label = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      const existing = map.get(key) || { dateKey: key, label, revenue: 0, orders: 0 };
      existing.revenue += getOrderAmt(o);
      existing.orders += 1;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [paidOrders, getOrderAmt]);

  // Consistent Sales by Course (sums identically to totalRevenue)
  const revenueByCourse = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; count: number }>();
    for (const o of paidOrders) {
      const cleanName = (o.courseTitle || 'Package').replace(/\s+PRO$/i, '');
      const existing = map.get(o.courseTitle) || { name: cleanName, revenue: 0, count: 0 };
      existing.revenue += getOrderAmt(o);
      existing.count += 1;
      map.set(o.courseTitle, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [paidOrders, getOrderAmt]);

  // Consistent Payment Method breakdown (sums identically to totalRevenue)
  const paymentBreakdown = useMemo(() => {
    const methods = ['UPI', 'Card', 'NetBanking', 'Wallet'] as const;
    const map = new Map<string, { method: string; count: number; total: number }>();
    for (const m of methods) {
      map.set(m, { method: m, count: 0, total: 0 });
    }
    for (const o of paidOrders) {
      const m = o.paymentMethod || 'UPI';
      const entry = map.get(m) || { method: m, count: 0, total: 0 };
      entry.count += 1;
      entry.total += getOrderAmt(o);
      map.set(m, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [paidOrders, getOrderAmt]);

  // Combined Recent Admin Activity (real Firestore events + admin mutations)
  const combinedActivity = useMemo<AdminActivityEntry[]>(() => {
    const derived: AdminActivityEntry[] = [];
    for (const o of orders.slice(0, 6)) {
      derived.push({
        id: `ord-${o.id}`,
        type: 'order',
        title: o.status === 'paid' ? `Order verified: ${o.orderNumber}` : `Order ${o.status}: ${o.orderNumber}`,
        detail: `${o.userName} · ${o.courseTitle} (${formatMoney(o.amountInr, o.amountUsd, currency)})`,
        actor: o.userName,
        timestamp: o.updatedAt || o.createdAt,
      });
    }
    for (const u of [...users]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4)) {
      derived.push({
        id: `usr-${u.uid}`,
        type: 'user',
        title: `New registration: ${u.displayName}`,
        detail: u.email,
        actor: u.displayName,
        timestamp: u.createdAt,
      });
    }
    for (const m of messages.slice(0, 4)) {
      derived.push({
        id: `msg-${m.id}`,
        type: 'inquiry',
        title: `Inquiry: ${m.subject || 'General'}`,
        detail: `${m.name} (${m.status})`,
        actor: m.name,
        timestamp: m.createdAt,
      });
    }
    return [...activityLogs, ...derived]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);
  }, [activityLogs, orders, users, messages, currency]);

  // Global search results
  const globalSearchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return null;
    const matchedStudents = users
      .filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.referralCode || '').toLowerCase().includes(q)
      )
      .slice(0, 4);
    const matchedOrders = orders
      .filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.userName.toLowerCase().includes(q) ||
          o.userEmail.toLowerCase().includes(q) ||
          o.courseTitle.toLowerCase().includes(q) ||
          (o.transactionRef || '').toLowerCase().includes(q) ||
          (o.paymentNote || '').toLowerCase().includes(q)
      )
      .slice(0, 4);
    const matchedCourses = courses
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.categoryName.toLowerCase().includes(q) ||
          c.instructorName.toLowerCase().includes(q)
      )
      .slice(0, 4);
    const matchedAffiliates = affiliatesList
      .filter(
        (a) =>
          a.userName.toLowerCase().includes(q) ||
          a.userEmail.toLowerCase().includes(q) ||
          a.referralCode.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const total =
      matchedStudents.length +
      matchedOrders.length +
      matchedCourses.length +
      matchedAffiliates.length;
    return { matchedStudents, matchedOrders, matchedCourses, matchedAffiliates, total };
  }, [globalQuery, users, orders, courses, affiliatesList]);

  // Tab filters
  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((c) => {
      const matchCat = courseCatFilter === 'all' || c.categoryId === courseCatFilter;
      const matchQ =
        !q || c.title.toLowerCase().includes(q) || c.instructorName.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [courses, courseSearch, courseCatFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return [...orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((o) => {
        const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
        const effectiveMode: PaymentMode = o.paymentMode || 'manual';
        const matchMode = orderModeFilter === 'all' || effectiveMode === orderModeFilter;
        const matchQ =
          !q ||
          o.orderNumber.toLowerCase().includes(q) ||
          o.userName.toLowerCase().includes(q) ||
          o.userEmail.toLowerCase().includes(q) ||
          o.courseTitle.toLowerCase().includes(q) ||
          (o.transactionRef || '').toLowerCase().includes(q) ||
          (o.utrNumber || '').toLowerCase().includes(q) ||
          (o.gatewayPaymentId || '').toLowerCase().includes(q) ||
          (o.gatewayOrderId || '').toLowerCase().includes(q) ||
          (o.paymentNote || '').toLowerCase().includes(q);
        return matchStatus && matchMode && matchQ;
      });
  }, [orders, orderSearch, orderStatusFilter, orderModeFilter]);

  const chartColors = ['#3B82F6', '#7C3AED', '#6366F1', '#06B6D4', '#A855F7', '#10B981'];

  // Actions
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const topicsList = newCatTopics
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    try {
      if (editingCat) {
        await updateCategory(editingCat.id, newCatName, newCatDesc, topicsList);
        recordActivity('category', `Updated category: ${newCatName.trim()}`, 'Updated category details');
        setEditingCat(null);
      } else {
        await createCategory(newCatName, newCatDesc, topicsList);
        recordActivity('category', `Added category: ${newCatName.trim()}`, 'Created new category');
      }
      setNewCatName('');
      setNewCatDesc('');
      setNewCatTopics('');
    } catch (err) {
      notify('Category save failed', err instanceof Error ? err.message : 'Unable to save category.', 'error');
    }
  };

  const handleOrderStatusChange = async (
    ord: Order,
    nextStatus: OrderStatus,
    rejectionReason?: string
  ) => {
    setVerifyingOrderId(ord.id);
    try {
      await updateOrderStatus(ord.id, nextStatus, { rejectionReason });
      recordActivity(
        'order',
        nextStatus === 'paid'
          ? `Verified payment: ${ord.orderNumber}`
          : nextStatus === 'rejected'
            ? `Rejected payment: ${ord.orderNumber}`
            : `Updated order: ${ord.orderNumber}`,
        `${ord.userName} · ${ord.courseTitle} → ${nextStatus}`
      );
      if (reviewOrder?.id === ord.id) {
        setReviewOrder(null);
        setRejectReasonDraft('');
      }
    } catch (err) {
      notify('Order update failed', err instanceof Error ? err.message : 'Unable to update order status.', 'error');
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const handleOpenAccessModal = (user: UserProfile) => {
    setManagingUser(user);
    setAccessDraftIds([...user.enrolledCourseIds]);
  };

  const handleSaveUserAccess = async () => {
    if (!managingUser) return;
    setSavingAccess(true);
    try {
      await updateUserCourses(managingUser.uid, accessDraftIds);
      recordActivity(
        'user',
        `Updated course access: ${managingUser.displayName}`,
        `${accessDraftIds.length} package(s) unlocked`
      );
      setManagingUser(null);
    } catch (err) {
      notify('Access update failed', err instanceof Error ? err.message : 'Unable to update course access.', 'error');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleExportOrders = () => {
    downloadCsv(
      'skillflix-orders-payments.csv',
      filteredOrders.map((o) => ({
        OrderNumber: o.orderNumber,
        Learner: o.userName,
        Email: o.userEmail,
        Package: o.courseTitle,
        AmountINR: o.amountInr,
        AmountUSD: o.amountUsd,
        Method: o.paymentMethod,
        Mode: o.paymentMode || 'manual',
        UTR: o.utrNumber || '',
        GatewayPaymentId: o.gatewayPaymentId || '',
        TransactionRef: o.transactionRef,
        PaymentNote: o.paymentNote || '',
        RejectionReason: o.rejectionReason || '',
        VerifiedBy: o.verifiedBy || '',
        ReferralCode: o.referralCode || '',
        Status: o.status,
        Date: o.createdAt,
      }))
    );
    notify('CSV exported', `${filteredOrders.length} transactions downloaded.`);
  };

  const cardSurface =
    'rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0E172B]';

  const getActivityIcon = (type: AdminActivityType) => {
    switch (type) {
      case 'order':
        return <ShoppingBag className="h-3.5 w-3.5 text-blue-400" />;
      case 'user':
        return <Users className="h-3.5 w-3.5 text-violet-400" />;
      case 'inquiry':
        return <MessageSquare className="h-3.5 w-3.5 text-amber-400" />;
      case 'course':
      case 'category':
        return <BookOpen className="h-3.5 w-3.5 text-cyan-400" />;
      default:
        return <Activity className="h-3.5 w-3.5 text-emerald-400" />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900 dark:bg-[#060B16] dark:text-slate-100">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Compact Left Sidebar (8 Main Sections + Storefront + Sign Out) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-56 flex-col border-r border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#0A1122] transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-white/[0.08]">
          <Link to="/">
            <Logo variant={isDark ? 'dark' : 'light'} size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded p-1 text-slate-400 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const badge =
              item.id === 'support'
                ? unreadSupportTotal
                : item.id === 'messages'
                  ? unreadMessagesList.length
                  : item.id === 'orders'
                    ? pendingOrders.length
                    : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.id === 'orders'
                          ? 'bg-amber-500/20 text-amber-500 dark:text-amber-300'
                          : 'bg-violet-500/20 text-violet-600 dark:text-violet-300'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-slate-200 p-3 dark:border-white/[0.08]">
          <Link
            to="/"
            className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.06]"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            View Live Storefront
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header with Global Search & Notifications */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0A1122]/95 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 dark:border-white/10 dark:text-slate-200 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden truncate text-xs sm:block">
              <span className="text-slate-400">Admin</span>
              <span className="mx-1.5 text-slate-500">/</span>
              <span className="font-display font-semibold text-slate-900 dark:text-white">
                {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
              </span>
            </div>
          </div>

          {/* Global Search */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={globalQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search students, orders, courses, affiliates..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-[#060B16] dark:text-white"
            />

            {searchOpen && globalSearchResults && (
              <div className="absolute left-0 right-0 top-10 z-50 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-white/12 dark:bg-[#0E172B]">
                {globalSearchResults.total === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-500">
                    No matching records found.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {globalSearchResults.matchedOrders.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-400">
                          Orders
                        </p>
                        {globalSearchResults.matchedOrders.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              setActiveTab('orders');
                              setOrderSearch(o.orderNumber);
                              setOrderStatusFilter('all');
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          >
                            <span className="truncate font-medium">
                              {o.orderNumber} · {o.userName}
                            </span>
                            <span className="ml-2 shrink-0 capitalize text-[10px] text-slate-400">
                              {o.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalSearchResults.matchedStudents.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-400">
                          Students
                        </p>
                        {globalSearchResults.matchedStudents.map((u) => (
                          <button
                            key={u.uid}
                            type="button"
                            onClick={() => {
                              setActiveTab('users');
                              setUserSearch(u.email);
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          >
                            <span className="truncate font-medium">{u.displayName}</span>
                            <span className="ml-2 truncate text-[10px] text-slate-400">{u.email}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalSearchResults.matchedCourses.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                          Courses
                        </p>
                        {globalSearchResults.matchedCourses.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setActiveTab('courses');
                              setCoursesSubTab('packages');
                              setCourseSearch(c.title);
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          >
                            <span className="truncate font-medium">{c.title}</span>
                            <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                              {c.categoryName}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalSearchResults.matchedAffiliates.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                          Affiliates
                        </p>
                        {globalSearchResults.matchedAffiliates.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setActiveTab('affiliates');
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          >
                            <span className="truncate font-medium">{a.userName}</span>
                            <span className="ml-2 shrink-0 font-mono text-[10px] text-emerald-400">
                              {a.referralCode}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notifications Bell */}
            <div ref={notifBoxRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.06]"
              >
                <Bell className="h-4 w-4" />
                {totalNotifCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-1 font-mono text-[9px] font-bold text-white">
                    {totalNotifCount > 99 ? '99+' : totalNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-white/12 dark:bg-[#0E172B]">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-white/[0.08]">
                    <p className="text-xs font-bold">Notifications</p>
                    <span className="font-mono text-[10px] text-slate-400">
                      {totalNotifCount} pending
                    </span>
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto text-xs">
                    {totalNotifCount === 0 ? (
                      <p className="py-5 text-center text-slate-500">All caught up!</p>
                    ) : (
                      <>
                        {pendingOrders.slice(0, 4).map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              setActiveTab('orders');
                              setOrderStatusFilter('pending');
                              setNotifOpen(false);
                            }}
                            className="flex w-full items-start gap-2.5 rounded-lg bg-amber-500/10 p-2 text-left hover:bg-amber-500/15"
                          >
                            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                Pending Order · {o.orderNumber}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-300">
                                {o.userName} · {formatMoney(o.amountInr, o.amountUsd, currency)}
                              </p>
                            </div>
                          </button>
                        ))}
                        {unreadSupportConvs.slice(0, 4).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedSupportConvId(c.id);
                              setActiveTab('support');
                              setNotifOpen(false);
                            }}
                            className="flex w-full items-start gap-2.5 rounded-lg bg-purple-500/10 p-2 text-left hover:bg-purple-500/15"
                          >
                            <Headphones className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-400" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                Support · {c.userName} ({c.adminUnreadCount})
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-300">
                                {c.lastMessageText || c.subject}
                              </p>
                            </div>
                          </button>
                        ))}
                        {unreadMessagesList.slice(0, 4).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setActiveTab('messages');
                              setNotifOpen(false);
                            }}
                            className="flex w-full items-start gap-2.5 rounded-lg bg-violet-500/10 p-2 text-left hover:bg-violet-500/15"
                          >
                            <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {m.subject || 'New Inquiry'}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-300">
                                {m.name}
                              </p>
                            </div>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsDark((p) => !p)}
              aria-label="Toggle Light/Dark theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.06]"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingCourse(null);
                setCourseModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Course
            </button>
          </div>
        </header>

        <main className="flex-1 space-y-5 p-4 sm:p-6">
          {/* ---- 1. DASHBOARD OVERVIEW ---- */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[
                  {
                    label: 'Registered Students',
                    value: `${totalStudents}`,
                    sub: `${users.length} total accounts`,
                    accent: 'text-blue-400',
                  },
                  {
                    label: 'Published Courses',
                    value: `${publishedCount} / ${courses.length}`,
                    sub: `${categories.length} categories`,
                    accent: 'text-cyan-400',
                  },
                  {
                    label: 'Verified Sales',
                    value: `${paidOrders.length}`,
                    sub: `${pendingOrders.length} pending verification`,
                    accent: 'text-emerald-400',
                  },
                  {
                    label: 'Active Affiliates',
                    value: `${activeAffiliatesCount}`,
                    sub: `₹${totalAffiliateCreditsInr.toLocaleString('en-IN')} paid out`,
                    accent: 'text-violet-400',
                  },
                  {
                    label: `Total Paid Revenue (${currency})`,
                    value: formatMoney(totalRevenueInr, totalRevenueUsd, currency),
                    sub: `${unreadMessagesList.length} open inquiries`,
                    accent: 'text-blue-400',
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className={`${cardSurface} p-4`}>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </p>
                    <p className="mt-1.5 font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums sm:text-2xl">
                      {kpi.value}
                    </p>
                    <p className={`mt-1 text-[11px] tabular-nums ${kpi.accent}`}>{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <div className={`${cardSurface} p-4 sm:p-5 xl:col-span-7`}>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Revenue Trend ({currency})
                    </h2>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      Total: {currencySymbol}
                      {activeCurrencyTotal.toLocaleString('en-IN')} ({paidOrders.length} paid)
                    </span>
                  </div>
                  <div className="mt-4 h-56 w-full">
                    {revenueTimeline.length === 0 ? (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        No verified paid orders recorded yet.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={revenueTimeline}>
                          <defs>
                            <linearGradient id="sfAdminRev" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                          <Tooltip
                            formatter={(val: unknown) => [
                              `${currencySymbol}${Number(val).toLocaleString('en-IN')}`,
                              'Revenue',
                            ]}
                            contentStyle={{
                              backgroundColor: isDark ? '#0A1122' : '#FFFFFF',
                              borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
                              borderRadius: '8px',
                              fontSize: '12px',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#3B82F6"
                            strokeWidth={2}
                            fill="url(#sfAdminRev)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className={`${cardSurface} p-4 sm:p-5 xl:col-span-5`}>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Sales by Package ({currency})
                  </h2>
                  <div className="mt-4 h-56 w-full">
                    {revenueByCourse.length === 0 ? (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        Paid package sales will appear here.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={revenueByCourse} layout="vertical" margin={{ left: 6 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                          <XAxis type="number" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                          <YAxis
                            dataKey="name"
                            type="category"
                            width={92}
                            tick={{ fontSize: 10, fill: '#94A3B8' }}
                          />
                          <Tooltip
                            formatter={(val: unknown) => [
                              `${currencySymbol}${Number(val).toLocaleString('en-IN')}`,
                              'Paid Revenue',
                            ]}
                            contentStyle={{
                              backgroundColor: isDark ? '#0A1122' : '#FFFFFF',
                              borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
                              borderRadius: '8px',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="revenue" radius={[0, 5, 5, 0]}>
                            {revenueByCourse.map((_, idx) => (
                              <Cell key={idx} fill={chartColors[idx % chartColors.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                {/* Recent Orders */}
                <div className={`${cardSurface} overflow-hidden xl:col-span-7`}>
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Recent Orders
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-semibold text-blue-500 hover:underline dark:text-blue-400"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500 dark:border-white/[0.07]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Order</th>
                          <th className="px-4 py-2.5 font-medium">Learner</th>
                          <th className="px-4 py-2.5 font-medium">Package</th>
                          <th className="px-4 py-2.5 font-medium">Status</th>
                          <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {orders.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                              No orders recorded yet.
                            </td>
                          </tr>
                        ) : (
                          orders.slice(0, 6).map((o) => (
                            <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                              <td className="px-4 py-2.5 font-mono tabular-nums">{o.orderNumber}</td>
                              <td className="px-4 py-2.5">{o.userName}</td>
                              <td className="px-4 py-2.5 font-medium">{o.courseTitle}</td>
                              <td className="px-4 py-2.5 capitalize font-semibold">
                                <span
                                  className={
                                    o.status === 'paid'
                                      ? 'text-emerald-500'
                                      : o.status === 'pending'
                                        ? 'text-amber-500'
                                        : 'text-rose-500'
                                  }
                                >
                                  {o.status}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                {formatMoney(o.amountInr, o.amountUsd, currency)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Admin Activity History */}
                <div className={`${cardSurface} overflow-hidden xl:col-span-5`}>
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
                    <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                      <Activity className="h-4 w-4 text-violet-400" aria-hidden="true" />
                      Recent Activity
                    </h2>
                    <span className="text-[11px] text-slate-400">Live feed</span>
                  </div>
                  <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto dark:divide-white/[0.05]">
                    {combinedActivity.length === 0 ? (
                      <li className="px-4 py-6 text-center text-xs text-slate-500">
                        No recent activity yet.
                      </li>
                    ) : (
                      combinedActivity.map((act) => (
                        <li key={act.id} className="flex items-start gap-2.5 px-4 py-2.5 text-xs">
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-white/[0.06]">
                            {getActivityIcon(act.type)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-900 dark:text-white">
                              {act.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">{act.detail}</p>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums">
                            {formatRelativeTime(act.timestamp)}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            </>
          )}

          {/* ---- 2. ANALYTICS ---- */}
          {activeTab === 'analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className={`${cardSurface} p-4`}>
                  <p className="text-[11px] text-slate-500">Paid Revenue ({currency})</p>
                  <p className="mt-1.5 font-display text-xl font-bold tabular-nums">
                    {formatMoney(totalRevenueInr, totalRevenueUsd, currency)}
                  </p>
                </div>
                <div className={`${cardSurface} p-4`}>
                  <p className="text-[11px] text-slate-500">Average Order Value</p>
                  <p className="mt-1.5 font-display text-xl font-bold tabular-nums">
                    {currencySymbol}
                    {avgOrderVal.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className={`${cardSurface} p-4`}>
                  <p className="text-[11px] text-slate-500">Paid Order Ratio</p>
                  <p className="mt-1.5 font-display text-xl font-bold tabular-nums">
                    {orders.length ? `${Math.round((paidOrders.length / orders.length) * 100)}%` : '0%'}
                  </p>
                </div>
                <div className={`${cardSurface} p-4`}>
                  <p className="text-[11px] text-slate-500">Total Package Enrollments</p>
                  <p className="mt-1.5 font-display text-xl font-bold tabular-nums">
                    {users.reduce((acc, u) => acc + u.enrolledCourseIds.length, 0)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className={`${cardSurface} p-5`}>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold">Payment Method Revenue</h2>
                    <span className="font-mono text-[11px] text-slate-400">
                      {paidOrders.length} paid orders
                    </span>
                  </div>
                  <div className="mt-4 space-y-3.5">
                    {paymentBreakdown.map((item) => {
                      const pct = activeCurrencyTotal
                        ? Math.round((item.total / activeCurrencyTotal) * 100)
                        : 0;
                      return (
                        <div key={item.method}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium">
                              {item.method} <span className="text-slate-400">({item.count})</span>
                            </span>
                            <span className="font-mono tabular-nums text-slate-400">
                              {currencySymbol}
                              {item.total.toLocaleString('en-IN')} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                            <div
                              className="h-full bg-gradient-to-r from-blue-500 to-violet-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={`${cardSurface} p-5`}>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold">Revenue by Package</h2>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      Sum: {currencySymbol}
                      {activeCurrencyTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="mt-3 divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {revenueByCourse.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">
                        No paid sales recorded yet.
                      </p>
                    ) : (
                      revenueByCourse.map((row) => (
                        <div key={row.name} className="flex items-center justify-between py-2.5 text-xs">
                          <span className="font-medium">
                            {row.name} <span className="text-slate-400">({row.count})</span>
                          </span>
                          <span className="font-mono tabular-nums">
                            {currencySymbol}
                            {row.revenue.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ---- 3. COURSES (PACKAGES + EPISODES + CATEGORIES) ---- */}
          {activeTab === 'courses' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#0E172B]">
                  {[
                    { id: 'packages' as const, label: 'Course Packages', icon: BookOpen },
                    { id: 'episodes' as const, label: 'Episode Manager', icon: Video },
                    { id: 'categories' as const, label: `Categories (${categories.length})`, icon: FolderTree },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setCoursesSubTab(st.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        coursesSubTab === st.id
                          ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <st.icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {st.label}
                    </button>
                  ))}
                </div>

                {coursesSubTab === 'packages' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCourse(null);
                      setCourseModalOpen(true);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Package
                  </button>
                )}
              </div>

              {coursesSubTab === 'episodes' ? (
                <Suspense fallback={<AdminTabFallback />}>
                  <AdminEpisodeManager
                    selectedCourseId={episodeCourseId}
                    onSelectCourseId={setEpisodeCourseId}
                  />
                </Suspense>
              ) : coursesSubTab === 'categories' ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <form
                    onSubmit={handleSaveCategory}
                    className={`${cardSurface} space-y-3 p-5 lg:col-span-4 self-start`}
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm font-bold">
                        {editingCat ? `Edit: ${editingCat.name}` : 'Add Category'}
                      </h2>
                      {editingCat && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(null);
                            setNewCatName('');
                            setNewCatDesc('');
                            setNewCatTopics('');
                          }}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Category Name</label>
                      <input
                        type="text"
                        required
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="e.g. Editing"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#060B16]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Description</label>
                      <textarea
                        rows={2}
                        value={newCatDesc}
                        onChange={(e) => setNewCatDesc(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#060B16]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">
                        Topics (comma-separated)
                      </label>
                      <textarea
                        rows={2}
                        value={newCatTopics}
                        onChange={(e) => setNewCatTopics(e.target.value)}
                        placeholder="CapCut, Premiere Pro, After Effects"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#060B16]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2 text-xs font-semibold text-white"
                    >
                      {editingCat ? 'Update Category' : 'Create Category'}
                    </button>
                  </form>

                  <div className={`${cardSurface} overflow-hidden lg:col-span-8`}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-500 dark:border-white/[0.08]">
                          <tr>
                            <th className="px-4 py-3 font-medium">Category &amp; Topics</th>
                            <th className="px-4 py-3 font-medium">Packages</th>
                            <th className="px-4 py-3 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                          {categories.map((cat) => (
                            <tr key={cat.id}>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  {cat.name}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500">{cat.description}</p>
                                {cat.topics && cat.topics.length > 0 && (
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    {cat.topics.map((t) => (
                                      <span
                                        key={t}
                                        className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-300"
                                      >
                                        {t}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums align-top">
                                {courses.filter((c) => c.categoryId === cat.id).length}
                              </td>
                              <td className="px-4 py-3 text-right align-top">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCat(cat);
                                      setNewCatName(cat.name);
                                      setNewCatDesc(cat.description);
                                      setNewCatTopics((cat.topics || []).join(', '));
                                    }}
                                    aria-label={`Edit ${cat.name}`}
                                    className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteCategory(cat.id);
                                      recordActivity('category', `Deleted category: ${cat.name}`, 'Removed category');
                                    }}
                                    aria-label={`Delete ${cat.name}`}
                                    className="rounded p-1.5 text-rose-500 hover:bg-rose-500/10"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={courseSearch}
                        onChange={(e) => setCourseSearch(e.target.value)}
                        placeholder="Search packages..."
                        className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-[#0E172B]"
                      />
                    </div>
                    <select
                      value={courseCatFilter}
                      onChange={(e) => setCourseCatFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#0E172B]"
                    >
                      <option value="all">All Categories</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={`${cardSurface} overflow-hidden`}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-500 dark:border-white/[0.08]">
                          <tr>
                            <th className="px-4 py-3 font-medium">Package</th>
                            <th className="px-4 py-3 font-medium">Category</th>
                            <th className="px-4 py-3 font-medium">Episodes</th>
                            <th className="px-4 py-3 font-medium">Price</th>
                            <th className="px-4 py-3 font-medium">Visibility</th>
                            <th className="px-4 py-3 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                          {filteredCourses.map((course) => (
                            <tr key={course.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  {course.title}
                                </p>
                                <p className="text-[11px] text-slate-500">{course.instructorName}</p>
                              </td>
                              <td className="px-4 py-3 text-slate-400">{course.categoryName}</td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                {(course.modules || []).reduce((sum, m) => sum + (m.lessons?.length || 0), 0)}
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                {formatMoney(course.priceInr, course.priceUsd, currency)}
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await toggleCoursePublish(course.id);
                                    recordActivity(
                                      'course',
                                      `${course.published ? 'Unpublished' : 'Published'} ${course.title}`,
                                      'Visibility updated'
                                    );
                                  }}
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    course.published ? 'text-emerald-500' : 'text-slate-400'
                                  }`}
                                >
                                  {course.published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                                  {course.published ? 'Published' : 'Draft'}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEpisodeCourseId(course.id);
                                      setCoursesSubTab('episodes');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-500/20 dark:text-blue-300"
                                  >
                                    <Video className="h-3 w-3" aria-hidden="true" />
                                    Episodes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCourse(course);
                                      setCourseModalOpen(true);
                                    }}
                                    aria-label={`Edit ${course.title}`}
                                    className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  {pendingDeleteId === course.id ? (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await deleteCourse(course.id);
                                        recordActivity('course', `Deleted package: ${course.title}`, 'Removed package');
                                        setPendingDeleteId(null);
                                      }}
                                      className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white"
                                    >
                                      Confirm
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteId(course.id)}
                                      aria-label={`Delete ${course.title}`}
                                      className="rounded p-1.5 text-rose-500 hover:bg-rose-500/10"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ---- 4. USERS (PREMIUM CARD-BASED MANAGEMENT) ---- */}
          {activeTab === 'users' && (
            <Suspense fallback={<AdminTabFallback />}>
              <AdminUsersManager
                affiliatesList={affiliatesList}
                initialSearch={userSearch}
                onOpenAccessModal={handleOpenAccessModal}
                onActivity={(title, detail) => recordActivity('user', title, detail)}
              />
            </Suspense>
          )}

          {/* ---- 5. AFFILIATES ---- */}
          {activeTab === 'affiliates' && (
            <Suspense fallback={<AdminTabFallback />}>
              <AdminAffiliateManager />
            </Suspense>
          )}

          {/* ---- 6. ORDERS & PAYMENTS (MERGED + CENTRALIZED SETTINGS) ---- */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              {/* Sub-tab switcher */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setOrdersSubTab('transactions')}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    ordersSubTab === 'transactions'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  Transactions &amp; Verification ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrdersSubTab('settings')}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    ordersSubTab === 'settings'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  Payment Settings (UPI &amp; Gateway)
                </button>
              </div>

              {ordersSubTab === 'settings' ? (
                <Suspense fallback={<AdminTabFallback />}>
                  <AdminPaymentSettings
                    onActivity={(title, detail) => recordActivity('order', title, detail)}
                  />
                </Suspense>
              ) : (
                <>
                  {/* Reconciliation Summary Cards */}
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className={`${cardSurface} p-4`}>
                      <p className="text-[11px] text-slate-500">Verified Paid Total</p>
                      <p className="mt-1 font-display text-xl font-bold text-emerald-500 tabular-nums">
                        {formatMoney(totalRevenueInr, totalRevenueUsd, currency)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {paidOrders.length} verified orders
                      </p>
                    </div>
                    <div className={`${cardSurface} p-4`}>
                      <p className="text-[11px] text-slate-500">Pending Verification</p>
                      <p className="mt-1 font-display text-xl font-bold text-amber-500 tabular-nums">
                        {formatMoney(pendingRevenueInr, pendingRevenueUsd, currency)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {pendingOrders.length} awaiting check
                      </p>
                    </div>
                    <div className={`${cardSurface} p-4`}>
                      <p className="text-[11px] text-slate-500">Rejected Submissions</p>
                      <p className="mt-1 font-display text-xl font-bold text-rose-500 tabular-nums">
                        {rejectedOrders.length}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {otherOrders.length} total non-paid closed
                      </p>
                    </div>
                    <div className={`${cardSurface} p-4`}>
                      <p className="text-[11px] text-slate-500">Refunded / Excluded</p>
                      <p className="mt-1 font-display text-xl font-bold text-slate-400 tabular-nums">
                        {formatMoney(refundedRevenueInr, refundedRevenueUsd, currency)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        Top: {paymentBreakdown[0]?.count ? paymentBreakdown[0].method : '—'}
                      </p>
                    </div>
                  </div>

                  {/* Payment Method Breakdown Mini Cards */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {paymentBreakdown.map((item) => (
                      <div
                        key={item.method}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-[#0A1122]"
                      >
                        <div className="flex items-center gap-2 text-xs">
                          <CreditCard className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                          <span className="font-semibold">{item.method}</span>
                        </div>
                        <div className="text-right font-mono text-[11px] tabular-nums">
                          <p className="font-bold">
                            {currencySymbol}
                            {item.total.toLocaleString('en-IN')}
                          </p>
                          <p className="text-[10px] text-slate-400">{item.count} paid</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Search / Filter / Export */}
                  <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                    <div className="flex flex-1 flex-col gap-2.5 sm:flex-row">
                      <div className="relative flex-1 max-w-sm">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder="Search order #, UTR, gateway ID, learner..."
                          className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs dark:border-white/10 dark:bg-[#0E172B]"
                        />
                      </div>
                      <select
                        value={orderModeFilter}
                        onChange={(e) => setOrderModeFilter(e.target.value as 'all' | PaymentMode)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#0E172B]"
                      >
                        <option value="all">All Modes</option>
                        <option value="manual">Manual UPI</option>
                        <option value="automatic">Online Gateway</option>
                      </select>
                      <select
                        value={orderStatusFilter}
                        onChange={(e) => setOrderStatusFilter(e.target.value as typeof orderStatusFilter)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#0E172B]"
                      >
                        <option value="all">All Statuses</option>
                        <option value="pending">Pending Verification</option>
                        <option value="paid">Paid</option>
                        <option value="rejected">Rejected</option>
                        <option value="refunded">Refunded</option>
                        <option value="failed">Failed</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportOrders}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-white/12 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Export CSV
                    </button>
                  </div>

                  {/* Unified Orders & Transactions Table */}
                  <div className={`${cardSurface} overflow-hidden`}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-500 dark:border-white/[0.08]">
                          <tr>
                            <th className="px-4 py-3 font-medium">Order / Ref</th>
                            <th className="px-4 py-3 font-medium">Learner</th>
                            <th className="px-4 py-3 font-medium">Package</th>
                            <th className="px-4 py-3 font-medium">Mode / Method</th>
                            <th className="px-4 py-3 font-medium">Amount</th>
                            <th className="px-4 py-3 text-right font-medium">Verification</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                          {filteredOrders.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                                No orders or transactions match your filter.
                              </td>
                            </tr>
                          ) : (
                            filteredOrders.map((ord) => {
                              const modeLabel = ord.paymentMode === 'automatic' ? 'Gateway' : 'Manual UPI';
                              const refVal = ord.utrNumber || ord.gatewayPaymentId || ord.transactionRef || '—';
                              const hasShot = Boolean(ord.screenshotUrl && isSafeUrl(ord.screenshotUrl));
                              return (
                                <tr key={ord.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                                  <td className="px-4 py-3 font-mono tabular-nums">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {ord.orderNumber}
                                    </p>
                                    <p className="max-w-[180px] truncate text-[10px] text-slate-400">
                                      {ord.paymentMode === 'automatic' ? 'Pay ID' : 'UTR'}: {refVal}
                                    </p>
                                    {ord.referralCode && (
                                      <span className="mt-1 inline-block rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-500 dark:text-violet-300">
                                        Ref: {ord.referralCode}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="font-medium">{ord.userName}</p>
                                    <p className="text-[11px] text-slate-500">{ord.userEmail}</p>
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="font-medium">{ord.courseTitle}</p>
                                    {ord.status === 'rejected' && ord.rejectionReason && (
                                      <p className="mt-0.5 text-[10px] text-rose-400">
                                        Reason: {ord.rejectionReason}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-4 py-3">
                                    <span
                                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                        ord.paymentMode === 'automatic'
                                          ? 'bg-blue-500/15 text-blue-500 dark:text-blue-300'
                                          : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                                      }`}
                                    >
                                      {modeLabel}
                                    </span>
                                    <span className="ml-1.5 text-[11px] text-slate-500">{ord.paymentMethod}</span>
                                    <p className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                                      {formatShortDate(ord.createdAt)}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 font-mono font-bold tabular-nums">
                                    {formatMoney(ord.amountInr, ord.amountUsd, currency)}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                      {hasShot && ord.screenshotUrl && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReviewOrder(ord);
                                            setRejectReasonDraft(ord.rejectionReason || '');
                                          }}
                                          title="Preview uploaded payment screenshot"
                                          className="overflow-hidden rounded-md border border-slate-200 transition-transform hover:scale-105 dark:border-white/15"
                                        >
                                          <img
                                            src={ord.screenshotUrl}
                                            alt={`Receipt ${ord.orderNumber}`}
                                            loading="lazy"
                                            decoding="async"
                                            referrerPolicy="no-referrer"
                                            className="h-8 w-8 object-cover"
                                          />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReviewOrder(ord);
                                          setRejectReasonDraft(ord.rejectionReason || '');
                                        }}
                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-white/12 dark:hover:bg-white/[0.06] whitespace-nowrap"
                                      >
                                        <Eye className="h-3 w-3" aria-hidden="true" />
                                        {hasShot ? 'Review Proof' : 'Details'}
                                      </button>
                                      {ord.status === 'pending' && (
                                        <button
                                          type="button"
                                          disabled={verifyingOrderId === ord.id}
                                          onClick={() => void handleOrderStatusChange(ord, 'paid')}
                                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
                                        >
                                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                          Approve
                                        </button>
                                      )}
                                      <select
                                        value={ord.status}
                                        disabled={verifyingOrderId === ord.id}
                                        onChange={(e) => {
                                          const next = e.target.value as OrderStatus;
                                          if (next === 'rejected') {
                                            setReviewOrder(ord);
                                            setRejectReasonDraft(ord.rejectionReason || '');
                                            return;
                                          }
                                          void handleOrderStatusChange(ord, next);
                                        }}
                                        className="rounded border border-slate-200 bg-transparent px-2 py-1 text-[11px] capitalize dark:border-white/10"
                                      >
                                        <option value="paid">Paid</option>
                                        <option value="pending">Pending</option>
                                        <option value="rejected">Rejected</option>
                                        <option value="refunded">Refunded</option>
                                        <option value="failed">Failed</option>
                                      </select>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ---- 6B. SUPPORT MESSAGES (Two-way Live Chat) ---- */}
          {activeTab === 'support' && (
            <Suspense fallback={<AdminTabFallback />}>
              <AdminSupportMessages
                conversations={supportConversations}
                loading={supportLoading}
                adminName={currentUser?.displayName || 'SkillFlix Support'}
                adminEmail={currentUser?.email || ''}
                initialConversationId={selectedSupportConvId}
                onNotify={notify}
                cardSurface={cardSurface}
              />
            </Suspense>
          )}

          {/* ---- 7. INQUIRIES ---- */}
          {activeTab === 'messages' && (
            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className={`${cardSurface} p-10 text-center text-xs text-slate-500`}>
                  No contact inquiries received yet.
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className={`${cardSurface} p-4 sm:p-5`}>
                    <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {msg.subject}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {msg.name} · {msg.email} {msg.phone ? `· ${msg.phone}` : ''} ·{' '}
                          {formatShortDate(msg.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleMessageStatus(msg.id);
                          recordActivity(
                            'inquiry',
                            `${msg.status === 'new' ? 'Resolved' : 'Reopened'} inquiry: ${msg.subject}`,
                            msg.name
                          );
                        }}
                        className={`shrink-0 rounded-lg px-3 py-1 text-[11px] font-semibold whitespace-nowrap ${
                          msg.status === 'new'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        }`}
                      >
                        {msg.status === 'new' ? 'Mark Resolved' : 'Resolved'}
                      </button>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                      {msg.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ---- 8. WEBSITE CONTENT ---- */}
          {activeTab === 'settings' && (
            <Suspense fallback={<AdminTabFallback />}>
              <AdminWebsiteContent
                onActivity={(title, detail) => recordActivity('content', title, detail)}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* Course Package Create/Edit Modal */}
      {courseModalOpen && (
        <Suspense fallback={null}>
          <AdminCourseModal
            open={courseModalOpen}
            editingCourse={editingCourse}
            onClose={() => setCourseModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Payment Review & Screenshot Verification Modal */}
      {reviewOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Review payment transaction"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/12 dark:bg-[#0E172B]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-white/[0.08]">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Transaction Details · {reviewOrder.orderNumber}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {reviewOrder.userName} ({reviewOrder.userEmail})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReviewOrder(null);
                  setRejectReasonDraft('');
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                aria-label="Close review modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/[0.08] dark:bg-[#0A1122]">
                <div>
                  <p className="text-[10px] text-slate-500">Course Package</p>
                  <p className="font-semibold text-slate-900 dark:text-white">{reviewOrder.courseTitle}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">Amount</p>
                  <p className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatMoney(reviewOrder.amountInr, reviewOrder.amountUsd, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">Mode / Method</p>
                  <p className="font-semibold">
                    {reviewOrder.paymentMode === 'automatic' ? 'Online Gateway' : 'Manual UPI'} ·{' '}
                    {reviewOrder.paymentMethod}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">Current Status</p>
                  <p className="font-bold capitalize">{reviewOrder.status}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] text-slate-500">UTR / Transaction Reference</p>
                  <p className="break-all font-mono font-semibold">
                    {reviewOrder.utrNumber || reviewOrder.gatewayPaymentId || reviewOrder.transactionRef || '—'}
                  </p>
                </div>
                {reviewOrder.paymentNote && (
                  <div className="col-span-2">
                    <p className="text-[10px] text-slate-500">Student Note</p>
                    <p>{reviewOrder.paymentNote}</p>
                  </div>
                )}
              </div>

              {reviewOrder.screenshotUrl && isSafeUrl(reviewOrder.screenshotUrl) ? (
                <div className="rounded-xl border border-slate-200 p-2 dark:border-white/[0.08]">
                  <p className="mb-2 text-[11px] font-semibold text-amber-500">
                    Uploaded Payment Screenshot (Verify actual bank credit before approving!)
                  </p>
                  <img
                    src={reviewOrder.screenshotUrl}
                    alt={`Payment receipt for ${reviewOrder.orderNumber}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full rounded-lg bg-slate-900 object-contain"
                  />
                  <a
                    href={reviewOrder.screenshotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-500 hover:underline"
                  >
                    Open full-size image <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400 dark:border-white/10">
                  No payment screenshot attached to this order.
                </p>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Rejection Reason (shown to student if rejected)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={rejectReasonDraft}
                  onChange={(e) => setRejectReasonDraft(e.target.value)}
                  placeholder="e.g. UTR not found in bank statement, wrong amount"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#0A1122]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={verifyingOrderId === reviewOrder.id}
                  onClick={() => void handleOrderStatusChange(reviewOrder, 'rejected', rejectReasonDraft)}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  Reject Payment
                </button>
                <button
                  type="button"
                  disabled={verifyingOrderId === reviewOrder.id}
                  onClick={() => void handleOrderStatusChange(reviewOrder, 'paid')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve &amp; Unlock Course
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* User Course Access Manager Modal */}
      {managingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setManagingUser(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/12 bg-white p-5 shadow-2xl dark:bg-[#0E172B]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-white/[0.08]">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Manage Package Access
                </h3>
                <p className="text-xs text-slate-500">
                  {managingUser.displayName} · {managingUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingUser(null)}
                aria-label="Close modal"
                className="rounded p-1 text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-0.5">
              {courses.length === 0 ? (
                <p className="text-xs text-slate-500">No course packages available.</p>
              ) : (
                courses.map((c) => {
                  const checked = accessDraftIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                        checked
                          ? 'border-cyan-500/40 bg-cyan-500/10 text-slate-900 dark:border-cyan-400/35 dark:text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/[0.08] dark:bg-[#060B16] dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{c.title}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                          {formatMoney(c.priceInr, c.priceUsd, currency)} ·{' '}
                          <span className={checked ? 'font-sans font-semibold text-emerald-500 dark:text-emerald-400' : 'font-sans'}>
                            {checked ? 'Access Granted' : 'Locked'}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={`Toggle access to ${c.title}`}
                        onClick={() => {
                          if (checked) {
                            setAccessDraftIds((prev) => prev.filter((id) => id !== c.id));
                          } else {
                            setAccessDraftIds((prev) => [...prev, c.id]);
                          }
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                          checked
                            ? 'bg-gradient-to-r from-cyan-500 to-blue-600'
                            : 'bg-slate-300 dark:bg-white/15'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            checked ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManagingUser(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-white/15"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAccess}
                onClick={() => void handleSaveUserAccess()}
                className="rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                {savingAccess ? 'Saving...' : 'Save Access'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;
