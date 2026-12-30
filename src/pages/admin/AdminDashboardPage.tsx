import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CreditCard,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Handshake,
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
import { configuredProjectId, isAuthorizedAdminEmail } from '../../lib/firebase';
import type { AdminTab, Category, Course, OrderStatus, UserRole } from '../../types';
import { Logo } from '../../components/Logo';
import { AdminCourseModal } from './AdminCourseModal';

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'affiliates', label: 'Affiliates', icon: Handshake },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'payments', label: 'Sales & Payments', icon: CreditCard },
  { id: 'messages', label: 'Inquiries', icon: MessageSquare },
  { id: 'settings', label: 'Website Content', icon: Settings },
];

function downloadCsv(filename: string, rows: Record<string, string | number>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminDashboardPage: React.FC = () => {
  const {
    currentUser,
    isFirebaseLive,
    courses,
    categories,
    users,
    orders,
    messages,
    settings,
    currency,
    toggleCoursePublish,
    deleteCourse,
    createCategory,
    updateCategory,
    deleteCategory,
    updateOrderStatus,
    updateUserRole,
    updateUserStatus,
    updateAffiliateEarnings,
    toggleMessageStatus,
    updateSettings,
    seedStarterCatalog,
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

  // Sync Tailwind v4 .dark class safely scoped to documentElement while inside Admin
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

  // Modal & filters state
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [courseSearch, setCourseSearch] = useState('');
  const [courseCatFilter, setCourseCatFilter] = useState('all');

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatTopics, setNewCatTopics] = useState('');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');

  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [affiliateDrafts, setAffiliateDrafts] = useState<Record<string, string>>({});

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState(settings);
  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  // ---- Real DB-computed Metrics & Charts ----
  const paidOrders = useMemo(() => orders.filter((o) => o.status === 'paid'), [orders]);
  const totalRevenueInr = useMemo(
    () => paidOrders.reduce((acc, o) => acc + o.amountInr, 0),
    [paidOrders]
  );
  const totalRevenueUsd = useMemo(
    () => paidOrders.reduce((acc, o) => acc + o.amountUsd, 0),
    [paidOrders]
  );
  const publishedCount = useMemo(() => courses.filter((c) => c.published).length, [courses]);
  const totalStudents = useMemo(() => users.filter((u) => u.role === 'student').length, [users]);
  const affiliatePartners = useMemo(
    () => users.filter((u) => Boolean(u.referralCode)),
    [users]
  );
  const totalAffiliateEarningsInr = useMemo(
    () => affiliatePartners.reduce((sum, u) => sum + (u.referralEarningsInr || 0), 0),
    [affiliatePartners]
  );
  const recentRegistrations = useMemo(
    () =>
      [...users]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [users]
  );
  const avgOrderInr = paidOrders.length ? Math.round(totalRevenueInr / paidOrders.length) : 0;
  const unreadMessages = useMemo(() => messages.filter((m) => m.status === 'new').length, [messages]);

  const revenueTimeline = useMemo(() => {
    const map = new Map<string, { label: string; revenue: number; orders: number }>();
    const sorted = [...paidOrders].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    for (const o of sorted) {
      const label = new Date(o.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      const existing = map.get(label) || { label, revenue: 0, orders: 0 };
      existing.revenue += o.amountInr;
      existing.orders += 1;
      map.set(label, existing);
    }
    return Array.from(map.values());
  }, [paidOrders]);

  const revenueByCourse = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of paidOrders) {
      map.set(o.courseTitle, (map.get(o.courseTitle) || 0) + o.amountInr);
    }
    return Array.from(map.entries())
      .map(([name, revenue]) => ({ name: name.replace(' PRO', ''), revenue }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [paidOrders]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, { method: string; count: number; total: number }>();
    for (const o of paidOrders) {
      const entry = map.get(o.paymentMethod) || { method: o.paymentMethod, count: 0, total: 0 };
      entry.count += 1;
      entry.total += o.amountInr;
      map.set(o.paymentMethod, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [paidOrders]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((c) => {
      const matchCat = courseCatFilter === 'all' || c.categoryId === courseCatFilter;
      const matchQ =
        !q || c.title.toLowerCase().includes(q) || c.instructorName.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [courses, courseSearch, courseCatFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
      const matchQ =
        !q || u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      return matchRole && matchQ;
    });
  }, [users, userSearch, userRoleFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const matchQ =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.userName.toLowerCase().includes(q) ||
        o.courseTitle.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const chartColors = ['#7B1FFE', '#9333EA', '#6366F1', '#10B981', '#F59E0B', '#A855F7'];

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const topicsList = newCatTopics
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (editingCat) {
      await updateCategory(editingCat.id, newCatName, newCatDesc, topicsList);
      setEditingCat(null);
    } else {
      await createCategory(newCatName, newCatDesc, topicsList);
    }
    setNewCatName('');
    setNewCatDesc('');
    setNewCatTopics('');
  };

  const handleExportOrders = () => {
    downloadCsv(
      'skillflix-orders.csv',
      filteredOrders.map((o) => ({
        OrderNumber: o.orderNumber,
        Learner: o.userName,
        Email: o.userEmail,
        Course: o.courseTitle,
        AmountINR: o.amountInr,
        Method: o.paymentMethod,
        Reference: o.transactionRef,
        Status: o.status,
        Date: o.createdAt,
      }))
    );
    notify('CSV exported', `${filteredOrders.length} orders downloaded.`);
  };

  const cardSurface =
    'rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121829]';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070912] text-slate-900 dark:text-slate-100 flex">
      {/* Sidebar Overlay for Mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar (70% SkillsBazzar/Skote Admin structure) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D111E] transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-5">
          <Link to="/">
            <Logo variant={isDark ? 'dark' : 'light'} size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded p-1 text-slate-500 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-brand-gradient text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'messages' && unreadMessages > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-white' : 'text-[#7B1FFE]'
                    }`}
                  >
                    {unreadMessages}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-white/[0.08] p-4 space-y-2">
          <Link
            to="/"
            className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            View Live Storefront
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#0D111E]/90 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-lg border border-slate-200 dark:border-white/10 p-2 text-slate-600 dark:text-slate-200 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="truncate text-sm">
              <span className="text-slate-400">Admin</span>
              <span className="mx-2 text-slate-400">/</span>
              <span className="font-display font-semibold text-slate-900 dark:text-white">
                {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((p) => !p)}
              aria-label="Toggle Light/Dark theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCourse(null);
                setCourseModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-brand-gradient px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Course
            </button>
            <div className="hidden md:block text-right text-xs leading-tight">
              <p className="font-semibold text-slate-900 dark:text-white">{currentUser?.displayName}</p>
              <p className="text-slate-500">Administrator</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 space-y-6">
          {/* ---- OVERVIEW TAB ---- */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {[
                  {
                    label: 'Registered Students',
                    value: `${totalStudents}`,
                    sub: `${users.length} total accounts`,
                  },
                  {
                    label: 'Published Courses',
                    value: `${publishedCount} / ${courses.length}`,
                    sub: `${categories.length} categories`,
                  },
                  {
                    label: 'Course Purchases',
                    value: `${paidOrders.length}`,
                    sub: `${orders.length} total orders`,
                  },
                  {
                    label: 'Affiliate Partners',
                    value: `${affiliatePartners.length}`,
                    sub: `₹${totalAffiliateEarningsInr.toLocaleString('en-IN')} credited`,
                  },
                  {
                    label: 'Total Revenue',
                    value: formatMoney(totalRevenueInr, totalRevenueUsd, currency),
                    sub: `${unreadMessages} open inquiries`,
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className={`${cardSurface} p-5`}>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                    <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className={`${cardSurface} p-6 xl:col-span-7`}>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Revenue Trend (INR)
                    </h2>
                    <span className="text-xs text-slate-500">Paid orders from database</span>
                  </div>
                  <div className="mt-5 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenueTimeline}>
                        <defs>
                          <linearGradient id="sfRevFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#7B1FFE" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#7B1FFE" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0D111E' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#7B1FFE"
                          strokeWidth={2}
                          fill="url(#sfRevFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={`${cardSurface} p-6 xl:col-span-5`}>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Sales by Course
                  </h2>
                  <div className="mt-5 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={revenueByCourse} layout="vertical" margin={{ left: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                        <YAxis
                          dataKey="name"
                          type="category"
                          width={96}
                          tick={{ fontSize: 11, fill: '#94A3B8' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0D111E' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="revenue" radius={[0, 6, 6, 0]}>
                          {revenueByCourse.map((_, idx) => (
                            <Cell key={idx} fill={chartColors[idx % chartColors.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Recent Orders */}
              <div className={`${cardSurface} overflow-hidden`}>
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-6 py-4">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Recent Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-[#7B1FFE] dark:text-[#C084FC] hover:underline"
                  >
                    Manage All Orders →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.07] text-xs text-slate-500">
                      <tr>
                        <th className="px-6 py-3 font-medium">Order</th>
                        <th className="px-6 py-3 font-medium">Learner</th>
                        <th className="px-6 py-3 font-medium">Course</th>
                        <th className="px-6 py-3 font-medium">Method</th>
                        <th className="px-6 py-3 font-medium">Status</th>
                        <th className="px-6 py-3 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {orders.slice(0, 6).map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                          <td className="px-6 py-3 font-mono text-xs tabular-nums">{o.orderNumber}</td>
                          <td className="px-6 py-3">{o.userName}</td>
                          <td className="px-6 py-3 font-medium">{o.courseTitle}</td>
                          <td className="px-6 py-3 text-slate-500">{o.paymentMethod}</td>
                          <td className="px-6 py-3 capitalize text-xs font-semibold">
                            <span
                              className={
                                o.status === 'paid'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : o.status === 'pending'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-rose-600 dark:text-rose-400'
                              }
                            >
                              {o.status}
                            </span>
                          </td>
                          <td className="px-6 py-3 text-right font-mono tabular-nums">
                            {formatMoney(o.amountInr, o.amountUsd, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Registrations */}
              <div className={`${cardSurface} overflow-hidden`}>
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-6 py-4">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Recent Registrations
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="text-xs font-semibold text-[#7B1FFE] dark:text-[#C084FC] hover:underline"
                  >
                    Manage Users →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.07] text-xs text-slate-500">
                      <tr>
                        <th className="px-6 py-3 font-medium">Name</th>
                        <th className="px-6 py-3 font-medium">Email</th>
                        <th className="px-6 py-3 font-medium">Referral Code</th>
                        <th className="px-6 py-3 font-medium">Joined</th>
                        <th className="px-6 py-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {recentRegistrations.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-6 text-center text-xs text-slate-500">
                            No registrations yet in Firestore.
                          </td>
                        </tr>
                      ) : (
                        recentRegistrations.map((u) => (
                          <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                            <td className="px-6 py-3 font-medium">{u.displayName}</td>
                            <td className="px-6 py-3 text-slate-500">{u.email}</td>
                            <td className="px-6 py-3 font-mono text-xs">{u.referralCode}</td>
                            <td className="px-6 py-3 text-xs text-slate-500 tabular-nums">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-6 py-3 capitalize text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              {u.status}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ---- ANALYTICS TAB ---- */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={`${cardSurface} p-5`}>
                  <p className="text-xs text-slate-500">Average Order Value</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    ₹{avgOrderInr.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className={`${cardSurface} p-5`}>
                  <p className="text-xs text-slate-500">Paid Order Ratio</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {orders.length ? `${Math.round((paidOrders.length / orders.length) * 100)}%` : '0%'}
                  </p>
                </div>
                <div className={`${cardSurface} p-5`}>
                  <p className="text-xs text-slate-500">Total Enrollments Across Courses</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {users.reduce((acc, u) => acc + u.enrolledCourseIds.length, 0)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className={`${cardSurface} p-6`}>
                  <h2 className="font-display text-base font-bold">Payment Method Revenue</h2>
                  <div className="mt-5 space-y-4">
                    {paymentBreakdown.map((item) => {
                      const pct = totalRevenueInr ? Math.round((item.total / totalRevenueInr) * 100) : 0;
                      return (
                        <div key={item.method}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">{item.method}</span>
                            <span className="font-mono text-xs tabular-nums text-slate-500">
                              ₹{item.total.toLocaleString('en-IN')} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                            <div
                              className="h-full bg-brand-gradient"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={`${cardSurface} p-6`}>
                  <h2 className="font-display text-base font-bold">Revenue by Package</h2>
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {revenueByCourse.map((row) => (
                      <div key={row.name} className="flex items-center justify-between py-3 text-sm">
                        <span className="font-medium">{row.name}</span>
                        <span className="font-mono tabular-nums">
                          ₹{row.revenue.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ---- COURSES MANAGEMENT TAB ---- */}
          {activeTab === 'courses' && (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex flex-1 flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      placeholder="Search courses..."
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] py-2 pl-9 pr-3 text-sm focus:border-[#7B1FFE] focus:outline-none"
                    />
                  </div>
                  <select
                    value={courseCatFilter}
                    onChange={(e) => setCourseCatFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] px-3 py-2 text-sm"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCourse(null);
                    setCourseModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-gradient px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Course
                </button>
              </div>

              <div className={`${cardSurface} overflow-hidden`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-medium">Course</th>
                        <th className="px-5 py-3 font-medium">Category</th>
                        <th className="px-5 py-3 font-medium">Instructor</th>
                        <th className="px-5 py-3 font-medium">Lessons</th>
                        <th className="px-5 py-3 font-medium">Price</th>
                        <th className="px-5 py-3 font-medium">Visibility</th>
                        <th className="px-5 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {filteredCourses.map((course) => (
                        <tr key={course.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                          <td className="px-5 py-3.5 font-semibold">{course.title}</td>
                          <td className="px-5 py-3.5 text-slate-500">{course.categoryName}</td>
                          <td className="px-5 py-3.5 text-slate-500">{course.instructorName}</td>
                          <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{course.videoCount}</td>
                          <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                            {formatMoney(course.priceInr, course.priceUsd, currency)}
                          </td>
                          <td className="px-5 py-3.5">
                            <button
                              type="button"
                              onClick={() => toggleCoursePublish(course.id)}
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                course.published
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {course.published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                              {course.published ? 'Published' : 'Draft'}
                            </button>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCourse(course);
                                  setCourseModalOpen(true);
                                }}
                                aria-label={`Edit ${course.title}`}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              {pendingDeleteId === course.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteCourse(course.id);
                                    setPendingDeleteId(null);
                                  }}
                                  className="rounded-md bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(course.id)}
                                  aria-label={`Delete ${course.title}`}
                                  className="rounded-md p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                >
                                  <Trash2 className="h-4 w-4" />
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
            </div>
          )}

          {/* ---- CATEGORIES TAB ---- */}
          {activeTab === 'categories' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form onSubmit={handleSaveCategory} className={`${cardSurface} p-6 space-y-4 lg:col-span-4 self-start`}>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold">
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
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">Category Name</label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g. Editing"
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">Description</label>
                  <textarea
                    rows={2}
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">
                    Topics / Sub-Skills (comma-separated)
                  </label>
                  <textarea
                    rows={3}
                    value={newCatTopics}
                    onChange={(e) => setNewCatTopics(e.target.value)}
                    placeholder="Video Editing, CapCut, Premiere Pro, After Effects"
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-brand-gradient py-2 text-sm font-semibold text-white"
                >
                  {editingCat ? 'Update Category' : 'Create Category'}
                </button>
              </form>

              <div className={`${cardSurface} overflow-hidden lg:col-span-8`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-medium">Category & Topics</th>
                        <th className="px-5 py-3 font-medium">Courses</th>
                        <th className="px-5 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {categories.map((cat) => (
                        <tr key={cat.id}>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold">{cat.name}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{cat.description}</p>
                            {cat.topics && cat.topics.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {cat.topics.map((t) => (
                                  <span
                                    key={t}
                                    className="rounded-full bg-[#7B1FFE]/10 px-2 py-0.5 text-[11px] font-medium text-[#6D28D9] dark:text-purple-300"
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs tabular-nums align-top">
                            {courses.filter((c) => c.categoryId === cat.id).length}
                          </td>
                          <td className="px-5 py-3.5 text-right align-top">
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
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCategory(cat.id)}
                                aria-label={`Delete ${cat.name}`}
                                className="rounded-md p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-4 w-4" />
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
          )}

          {/* ---- USERS TAB ---- */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search learners or emails..."
                  className="max-w-sm flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] px-3.5 py-2 text-sm"
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as typeof userRoleFilter)}
                  className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] px-3 py-2 text-sm"
                >
                  <option value="all">All Roles</option>
                  <option value="student">Student</option>
                  <option value="instructor">Instructor</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className={`${cardSurface} overflow-hidden`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-medium">Name</th>
                        <th className="px-5 py-3 font-medium">Email</th>
                        <th className="px-5 py-3 font-medium">Enrolled</th>
                        <th className="px-5 py-3 font-medium">Role</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {filteredUsers.map((u) => (
                        <tr key={u.uid}>
                          <td className="px-5 py-3.5 font-semibold">{u.displayName}</td>
                          <td className="px-5 py-3.5 text-slate-500">{u.email}</td>
                          <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                            {u.enrolledCourseIds.length}
                          </td>
                          <td className="px-5 py-3.5">
                            {isAuthorizedAdminEmail(u.email) ? (
                              <span className="text-xs font-semibold text-[#7B1FFE] dark:text-purple-300">
                                Verified Admin
                              </span>
                            ) : (
                              <select
                                value={u.role}
                                onChange={(e) => updateUserRole(u.uid, e.target.value as UserRole)}
                                className="rounded-md border border-slate-200 dark:border-white/10 bg-transparent px-2 py-1 text-xs"
                              >
                                <option value="student">Student</option>
                                <option value="instructor">Instructor</option>
                              </select>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <button
                              type="button"
                              disabled={isAuthorizedAdminEmail(u.email)}
                              onClick={() =>
                                updateUserStatus(u.uid, u.status === 'active' ? 'suspended' : 'active')
                              }
                              className={`text-xs font-semibold capitalize disabled:opacity-50 ${
                                u.status === 'active'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-500'
                              }`}
                            >
                              {u.status}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---- AFFILIATES TAB ---- */}
          {activeTab === 'affiliates' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={`${cardSurface} p-5`}>
                  <p className="text-xs text-slate-500">Total Affiliate Partners</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {affiliatePartners.length}
                  </p>
                </div>
                <div className={`${cardSurface} p-5`}>
                  <p className="text-xs text-slate-500">Total Affiliate Earnings Credited</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    ₹{totalAffiliateEarningsInr.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className={`${cardSurface} p-5`}>
                  <p className="text-xs text-slate-500">Active Earners</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {affiliatePartners.filter((u) => (u.referralEarningsInr || 0) > 0).length}
                  </p>
                </div>
              </div>

              <div className={`${cardSurface} overflow-hidden`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-medium">Partner</th>
                        <th className="px-5 py-3 font-medium">Email</th>
                        <th className="px-5 py-3 font-medium">Referral Code</th>
                        <th className="px-5 py-3 font-medium">Earnings (INR)</th>
                        <th className="px-5 py-3 text-right font-medium">Update</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {affiliatePartners.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                            No affiliate partners registered yet.
                          </td>
                        </tr>
                      ) : (
                        affiliatePartners.map((p) => {
                          const draftVal =
                            affiliateDrafts[p.uid] ?? String(p.referralEarningsInr || 0);
                          return (
                            <tr key={p.uid}>
                              <td className="px-5 py-3.5 font-semibold">{p.displayName}</td>
                              <td className="px-5 py-3.5 text-slate-500">{p.email}</td>
                              <td className="px-5 py-3.5 font-mono text-xs">{p.referralCode}</td>
                              <td className="px-5 py-3.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setAffiliateDrafts((prev) => ({
                                      ...prev,
                                      [p.uid]: e.target.value,
                                    }))
                                  }
                                  className="w-32 rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-2.5 py-1.5 text-xs font-mono tabular-nums"
                                />
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => updateAffiliateEarnings(p.uid, Number(draftVal))}
                                  className="rounded-md bg-brand-gradient px-3 py-1.5 text-xs font-semibold text-white"
                                >
                                  Save
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---- ORDERS TAB ---- */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex flex-1 flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search order #, learner, course..."
                    className="max-w-sm flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] px-3.5 py-2 text-sm"
                  />
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value as typeof orderStatusFilter)}
                    className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] px-3 py-2 text-sm"
                  >
                    <option value="all">All Statuses</option>
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="refunded">Refunded</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleExportOrders}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export CSV
                </button>
              </div>

              <div className={`${cardSurface} overflow-hidden`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-medium">Order</th>
                        <th className="px-5 py-3 font-medium">Learner</th>
                        <th className="px-5 py-3 font-medium">Course</th>
                        <th className="px-5 py-3 font-medium">Date</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {filteredOrders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{ord.orderNumber}</td>
                          <td className="px-5 py-3.5">
                            <p className="font-medium">{ord.userName}</p>
                            <p className="text-xs text-slate-500">{ord.userEmail}</p>
                          </td>
                          <td className="px-5 py-3.5 font-medium">{ord.courseTitle}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                            {new Date(ord.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-3.5">
                            <select
                              value={ord.status}
                              onChange={(e) => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                              className="rounded-md border border-slate-200 dark:border-white/10 bg-transparent px-2 py-1 text-xs capitalize"
                            >
                              <option value="paid">Paid</option>
                              <option value="pending">Pending</option>
                              <option value="refunded">Refunded</option>
                              <option value="failed">Failed</option>
                            </select>
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                            {formatMoney(ord.amountInr, ord.amountUsd, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---- PAYMENTS TAB ---- */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {paymentBreakdown.map((item) => (
                  <div key={item.method} className={`${cardSurface} p-5`}>
                    <p className="text-xs text-slate-500">{item.method}</p>
                    <p className="mt-2 font-display text-xl font-bold tabular-nums">
                      ₹{item.total.toLocaleString('en-IN')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {item.count} completed transactions
                    </p>
                  </div>
                ))}
              </div>
              <div className={`${cardSurface} overflow-hidden`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-medium">Reference</th>
                        <th className="px-5 py-3 font-medium">Order</th>
                        <th className="px-5 py-3 font-medium">Method</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {orders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{ord.transactionRef}</td>
                          <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{ord.orderNumber}</td>
                          <td className="px-5 py-3.5">{ord.paymentMethod}</td>
                          <td className="px-5 py-3.5 capitalize text-xs font-semibold">{ord.status}</td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                            {formatMoney(ord.amountInr, ord.amountUsd, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---- MESSAGES TAB ---- */}
          {activeTab === 'messages' && (
            <div className="space-y-4">
              {messages.length === 0 ? (
                <div className={`${cardSurface} p-12 text-center text-sm text-slate-500`}>
                  No contact inquiries received yet.
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className={`${cardSurface} p-6`}>
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <h3 className="font-display text-base font-bold">{msg.subject}</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {msg.name} · {msg.email} {msg.phone ? `· ${msg.phone}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleMessageStatus(msg.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                          msg.status === 'new'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {msg.status === 'new' ? 'Mark Resolved' : 'Resolved'}
                      </button>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {msg.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ---- SETTINGS TAB ---- */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await updateSettings(settingsDraft);
                }}
                className={`${cardSurface} space-y-5 p-6 xl:col-span-7`}
              >
                <h2 className="font-display text-lg font-bold">Platform Settings</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Site Name</label>
                    <input
                      type="text"
                      value={settingsDraft.siteName}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, siteName: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Default Currency</label>
                    <select
                      value={settingsDraft.defaultCurrency}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, defaultCurrency: e.target.value as 'INR' | 'USD' })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Support Email</label>
                    <input
                      type="email"
                      value={settingsDraft.supportEmail}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">WhatsApp Number</label>
                    <input
                      type="text"
                      value={settingsDraft.whatsappNumber}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">Office Address</label>
                  <input
                    type="text"
                    value={settingsDraft.officeAddress}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, officeAddress: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">Announcement Banner</label>
                  <input
                    type="text"
                    value={settingsDraft.announcementBanner}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementBanner: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-gradient px-6 py-2.5 text-sm font-semibold text-white"
                >
                  Save Settings
                </button>
              </form>

              <div className={`${cardSurface} space-y-5 p-6 xl:col-span-5 self-start`}>
                <div>
                  <h2 className="font-display text-lg font-bold">Firebase Connection</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {isFirebaseLive
                      ? `Live & connected to Firebase project "${configuredProjectId}". Admin writes are strictly enforced by Firestore Security Rules for verified Google Sign-In sessions.`
                      : 'Firebase is not configured.'}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300 space-y-1">
                  <p className="font-semibold">Authorized Admin Accounts (Google Sign-In Only)</p>
                  <p className="font-mono">editpeakstudio@gmail.com</p>
                  <p className="font-mono">ravi.editco8@gmail.com</p>
                </div>

                <div className="border-t border-slate-200 dark:border-white/[0.08] pt-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Database className="h-4 w-4 text-[#7B1FFE]" aria-hidden="true" />
                    Non-Destructive Starter Setup
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    If your Firestore database is empty, click below to add the three main categories (Editing, Content Creation, Founder Mentorship) and starter courses without overwriting any existing documents.
                  </p>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={async () => {
                      setSeeding(true);
                      try {
                        await seedStarterCatalog();
                      } catch (err) {
                        notify(
                          'Initialization failed',
                          err instanceof Error ? err.message : 'Unable to write starter catalog.',
                          'error'
                        );
                      } finally {
                        setSeeding(false);
                      }
                    }}
                    className="w-full rounded-lg border border-[#7B1FFE]/40 bg-[#7B1FFE]/10 py-2.5 text-xs font-semibold text-[#6D28D9] dark:text-purple-200 hover:bg-[#7B1FFE]/20 disabled:opacity-60"
                  >
                    {seeding ? 'Initializing missing items...' : 'Initialize Missing Categories & Courses'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <AdminCourseModal
        open={courseModalOpen}
        editingCourse={editingCourse}
        onClose={() => setCourseModalOpen(false)}
      />
    </div>
  );
};
