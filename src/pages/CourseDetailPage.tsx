import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  PlayCircle,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../lib/dataService';
import type { PaymentMethod } from '../types';
import { CourseArtwork } from '../components/CourseArtwork';

export const CourseDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { courses, currency, currentUser, createOrder, notify } = useApp();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [submitting, setSubmitting] = useState(false);

  const course = useMemo(
    () => courses.find((c) => c.slug === slug || c.id === slug),
    [courses, slug]
  );

  if (!course) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[#070912] px-6 text-center">
        <h1 className="font-display text-3xl font-bold text-white">Course Not Found</h1>
        <p className="mt-2 text-sm text-slate-400">This course may have been unpublished or removed.</p>
        <Link to="/courses" className="mt-6 rounded-lg bg-brand-gradient px-5 py-2.5 text-sm font-semibold text-white">
          Browse All Courses
        </Link>
      </div>
    );
  }

  const isEnrolled = Boolean(currentUser?.enrolledCourseIds.includes(course.id));
  const displayPrice = formatMoney(course.priceInr, course.priceUsd, currency);
  const displayOriginal = formatMoney(course.originalPriceInr, course.originalPriceUsd, currency);

  const handleEnrollClick = () => {
    if (isEnrolled) {
      navigate('/dashboard');
      return;
    }
    if (!currentUser) {
      notify('Sign in required', 'Please sign in or create an account to enroll.', 'info');
      navigate('/login', { state: { from: `/courses/${course.slug}` } });
      return;
    }
    setCheckoutOpen(true);
  };

  const handleConfirmPayment = async () => {
    setSubmitting(true);
    try {
      await createOrder(course, paymentMethod, currency);
      setCheckoutOpen(false);
      navigate('/dashboard');
    } catch (err) {
      notify('Checkout failed', err instanceof Error ? err.message : 'Unable to complete order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070912] pb-20 pt-10">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Link
          to="/courses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Courses
        </Link>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: Details & Curriculum */}
          <div className="lg:col-span-8 space-y-10">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="text-[#FF6B35] font-medium">{course.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span>{course.level}</span>
                <span aria-hidden="true">·</span>
                <span>{course.incomeTrack}</span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
                {course.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-slate-300">{course.description}</p>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-400 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
                  <Star className="h-4 w-4 fill-amber-400" aria-hidden="true" />
                  {course.rating.toFixed(1)} rating
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  {course.studentsCount.toLocaleString()} learners
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PlayCircle className="h-4 w-4" aria-hidden="true" />
                  {course.videoCount} lessons
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  {course.durationHours} hours
                </span>
              </div>
            </div>

            {/* What You'll Learn */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#121829] p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-white">What You Will Learn</h2>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {course.highlights.map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-sm text-slate-300">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Course Curriculum */}
            <div>
              <h2 className="font-display text-xl font-bold text-white">Course Curriculum</h2>
              <div className="mt-5 space-y-4">
                {course.modules.map((mod, idx) => (
                  <div
                    key={mod.id}
                    className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121829]"
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-white/[0.07] px-6 py-4">
                      <div>
                        <span className="font-mono text-xs text-[#FF6B35] tabular-nums">
                          Module {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="font-display text-base font-semibold text-white">
                          {mod.title}
                        </h3>
                      </div>
                      <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                        {mod.lessons.length} lessons
                      </span>
                    </div>
                    <ul className="divide-y divide-white/[0.05]">
                      {mod.lessons.map((lesson) => (
                        <li
                          key={lesson.id}
                          className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm"
                        >
                          <span className="flex items-center gap-3 text-slate-300">
                            <PlayCircle className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>{lesson.title}</span>
                          </span>
                          <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                            {lesson.isPreview ? 'Preview · ' : ''}
                            {lesson.duration}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            {/* Instructor */}
            <div className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#121829] p-6">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-gradient/15 font-display text-lg font-bold text-[#FF6B35]">
                {course.instructorName
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div>
                <p className="text-xs text-slate-400">Lead Instructor</p>
                <p className="font-display text-lg font-bold text-white">{course.instructorName}</p>
                <p className="text-sm text-slate-400">{course.instructorRole}</p>
              </div>
            </div>
          </div>

          {/* Right: Sticky Purchase Module */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#121829]">
              <CourseArtwork course={course} className="aspect-[4/3] w-full" />
              <div className="p-6">
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="font-display text-3xl font-bold text-white">{displayPrice}</span>
                  <span className="text-sm text-slate-500 line-through">{displayOriginal}</span>
                </div>
                <p className="mt-1 text-xs text-emerald-400">One-time payment · Lifetime access</p>

                <button
                  type="button"
                  onClick={handleEnrollClick}
                  className="mt-6 w-full rounded-lg bg-brand-gradient px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-92"
                >
                  {isEnrolled ? 'Go to Enrolled Course' : `Enroll Now · ${displayPrice}`}
                </button>

                <ul className="mt-6 space-y-2.5 border-t border-white/[0.07] pt-5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    Self-paced HD video streaming
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    Downloadable completion certificate
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    Recorded directly inside your Order History
                  </li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#121829] p-6 animate-fade-slide">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-lg font-bold text-white">Complete Enrollment</h2>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
                className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-xl bg-[#0D111E] p-4">
              <p className="text-xs text-slate-400">Selected Package</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="font-display text-base font-bold text-white">{course.title}</p>
                <p className="font-mono text-base font-semibold text-white tabular-nums">{displayPrice}</p>
              </div>
              <p className="mt-1 text-xs text-slate-500">Enrolling as {currentUser?.email}</p>
            </div>

            <div className="mt-5">
              <p className="text-xs font-medium text-slate-300">Payment Method</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(['UPI', 'Card', 'NetBanking', 'Wallet'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      paymentMethod === method
                        ? 'border-[#FF6B35] bg-[#FF6B35]/10 text-white'
                        : 'border-white/10 text-slate-400 hover:bg-white/[0.04]'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Creates a real enrollment order linked to your account and updates Admin Sales Analytics immediately. Connect Razorpay/Stripe webhook when going live for real charges.
            </p>

            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmPayment}
              className="mt-6 w-full rounded-lg bg-brand-gradient px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Confirming Order...' : `Confirm & Unlock · ${displayPrice}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
