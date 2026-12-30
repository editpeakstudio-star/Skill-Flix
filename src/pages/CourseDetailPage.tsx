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
  const [paymentNote, setPaymentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const course = useMemo(
    () => courses.find((c) => c.slug === slug || c.id === slug),
    [courses, slug]
  );

  if (!course) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[#F6F2FF] px-6 text-center">
        <h1 className="font-display text-3xl font-bold text-[#0E0A1F]">Course Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">This course may have been unpublished or removed.</p>
        <Link to="/courses" className="mt-6 rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-white shadow-violet-glow">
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
      await createOrder(course, paymentMethod, currency, paymentNote);
      setPaymentNote('');
      setCheckoutOpen(false);
      navigate('/dashboard');
    } catch (err) {
      notify('Order submission failed', err instanceof Error ? err.message : 'Unable to submit order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F2FF] pb-20">
      {/* Deep royal purple hero header */}
      <section className="bg-hero-royal pb-14 pt-8 text-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-200 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Courses
          </Link>

          <div className="mt-6 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-purple-200">
              <span className="text-white font-semibold">{course.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{course.level}</span>
              <span aria-hidden="true">·</span>
              <span>{course.incomeTrack}</span>
            </div>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-5xl">
              {course.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-purple-100/85">{course.description}</p>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-purple-100/85 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                <Star className="h-4 w-4 fill-amber-300" aria-hidden="true" />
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
        </div>
      </section>

      <div className="mx-auto -mt-8 max-w-7xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Details & Curriculum */}
          <div className="space-y-8 lg:col-span-8">
            <div className="rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft sm:p-8">
              <h2 className="font-display text-xl font-bold text-[#0E0A1F]">What You Will Learn</h2>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {course.highlights.map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple-100 text-[#7B1FFE]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold text-[#0E0A1F]">Course Curriculum</h2>
              <div className="mt-5 space-y-4">
                {course.modules.map((mod, idx) => (
                  <div
                    key={mod.id}
                    className="overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft"
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-purple-900/[0.07] bg-[#FBF9FF] px-6 py-4">
                      <div>
                        <span className="font-mono text-xs font-semibold text-[#7B1FFE] tabular-nums">
                          Module {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="font-display text-base font-bold text-[#0E0A1F]">
                          {mod.title}
                        </h3>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-xs font-medium text-slate-500 tabular-nums">
                        {mod.lessons.length} lessons
                      </span>
                    </div>
                    <ul className="divide-y divide-purple-900/[0.05]">
                      {mod.lessons.map((lesson) => (
                        <li
                          key={lesson.id}
                          className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm"
                        >
                          <span className="flex items-center gap-3 text-slate-700">
                            <PlayCircle className="h-4 w-4 shrink-0 text-[#7B1FFE]" aria-hidden="true" />
                            <span>{lesson.title}</span>
                          </span>
                          <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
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

            <div className="flex items-center gap-4 rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient font-display text-lg font-bold text-white shadow-violet-glow">
                {course.instructorName
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div>
                <p className="text-xs font-medium text-[#7B1FFE]">Lead Instructor</p>
                <p className="font-display text-lg font-bold text-[#0E0A1F]">{course.instructorName}</p>
                <p className="text-sm text-slate-600">{course.instructorRole}</p>
              </div>
            </div>
          </div>

          {/* Right: Sticky Purchase Card */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 overflow-hidden rounded-3xl border border-purple-900/[0.1] bg-white shadow-[0_24px_55px_-20px_rgba(76,29,149,0.28)]">
              <CourseArtwork course={course} className="aspect-[4/3] w-full" />
              <div className="p-6">
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="font-display text-3xl font-bold text-[#0E0A1F]">{displayPrice}</span>
                  <span className="text-sm text-slate-400 line-through">{displayOriginal}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-emerald-600">
                  One-time payment · Lifetime access
                </p>

                <button
                  type="button"
                  onClick={handleEnrollClick}
                  className="mt-6 w-full rounded-full bg-brand-gradient px-5 py-3.5 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5"
                >
                  {isEnrolled ? 'Go to Enrolled Course' : `Enroll Now · ${displayPrice}`}
                </button>

                <ul className="mt-6 space-y-2.5 border-t border-purple-900/[0.08] pt-5 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7B1FFE]" aria-hidden="true" />
                    Self-paced HD video streaming
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7B1FFE]" aria-hidden="true" />
                    Verified completion certificate
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#7B1FFE]" aria-hidden="true" />
                    Saved directly in your Firebase order history
                  </li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0421]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-purple-200 bg-white p-6 shadow-2xl animate-fade-slide">
            <div className="flex items-center justify-between border-b border-purple-100 pb-4">
              <h2 className="font-display text-lg font-bold text-[#0E0A1F]">Complete Enrollment</h2>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
                className="rounded-full p-1.5 text-slate-400 hover:bg-purple-50 hover:text-[#0E0A1F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-2xl bg-[#F6F2FF] p-4">
              <p className="text-xs font-medium text-purple-700">Selected Package</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="font-display text-base font-bold text-[#0E0A1F]">{course.title}</p>
                <p className="font-mono text-base font-bold text-[#0E0A1F] tabular-nums">{displayPrice}</p>
              </div>
              <p className="mt-1 text-xs text-slate-500">Enrolling as {currentUser?.email}</p>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-700">Payment Method</p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {(['UPI', 'Card', 'NetBanking', 'Wallet'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      paymentMethod === method
                        ? 'border-[#7B1FFE] bg-[#7B1FFE]/10 text-[#4C1D95]'
                        : 'border-purple-200 text-slate-600 hover:bg-purple-50'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700">
                Payment Reference / UTR (optional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Enter transaction ID after paying"
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-3.5 py-2.5 text-xs text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>

            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
              No live payment gateway (Razorpay/Stripe) is connected yet. Your order is saved as <strong>Pending Verification</strong> — course access and any eligible affiliate commission are activated only after payment is verified.
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmPayment}
              className="mt-5 w-full rounded-full bg-brand-gradient px-5 py-3.5 text-sm font-bold text-white shadow-violet-glow disabled:opacity-60"
            >
              {submitting ? 'Submitting Order...' : `Submit Order for Verification · ${displayPrice}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
