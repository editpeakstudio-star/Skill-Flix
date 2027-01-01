import React, { useEffect, useState } from 'react';
import {
  Database,
  HelpCircle,
  Image as ImageIcon,
  Megaphone,
  MessageSquareQuote,
  Plus,
  Settings as SettingsIcon,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { configuredProjectId, isSafeUrl } from '../../lib/firebase';
import { FAQ_ITEMS, TESTIMONIALS } from '../../data/seedData';
import type { FaqItem, PromoBanner, Testimonial } from '../../types';

type ContentSubTab = 'general' | 'banners' | 'testimonials' | 'faqs';

interface AdminWebsiteContentProps {
  onActivity?: (title: string, detail: string) => void;
}

export const AdminWebsiteContent: React.FC<AdminWebsiteContentProps> = ({ onActivity }) => {
  const { settings, updateSettings, isFirebaseLive, seedStarterCatalog, notify } = useApp();

  const [subTab, setSubTab] = useState<ContentSubTab>('general');
  const [settingsDraft, setSettingsDraft] = useState(settings);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);

  // Banner draft
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCtaLabel, setBannerCtaLabel] = useState('Explore Packages');
  const [bannerCtaUrl, setBannerCtaUrl] = useState('/courses');

  // Testimonial draft
  const [testName, setTestName] = useState('');
  const [testLocation, setTestLocation] = useState('');
  const [testCourse, setTestCourse] = useState('');
  const [testQuote, setTestQuote] = useState('');
  const [testRating, setTestRating] = useState(5);

  // FAQ draft
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const banners: PromoBanner[] = settings.banners || [];
  const testimonials: Testimonial[] =
    settings.testimonials && settings.testimonials.length > 0 ? settings.testimonials : TESTIMONIALS;
  const faqs: FaqItem[] =
    settings.faqs && settings.faqs.length > 0
      ? settings.faqs
      : FAQ_ITEMS.map((item, idx) => ({ id: `faq-seed-${idx}`, q: item.q, a: item.a }));

  const cardCls =
    'rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0E172B]';
  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#070C18] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1';

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        siteName: settingsDraft.siteName.trim(),
        defaultCurrency: settingsDraft.defaultCurrency,
        supportEmail: settingsDraft.supportEmail.trim(),
        whatsappNumber: settingsDraft.whatsappNumber.trim(),
        officeAddress: settingsDraft.officeAddress.trim(),
        announcementBanner: settingsDraft.announcementBanner.trim(),
      });
      onActivity?.('Updated website settings', `Saved general settings & announcement banner.`);
    } catch (err) {
      notify('Save failed', err instanceof Error ? err.message : 'Unable to save website settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle.trim()) return;
    if (bannerCtaUrl.trim() && !isSafeUrl(bannerCtaUrl.trim())) {
      notify('Invalid URL', 'CTA URL must start with /, https://, or http://', 'error');
      return;
    }
    const nextBanner: PromoBanner = {
      id: `bnr-${Date.now()}`,
      title: bannerTitle.trim(),
      subtitle: bannerSubtitle.trim(),
      ctaLabel: bannerCtaLabel.trim(),
      ctaUrl: bannerCtaUrl.trim() || '/courses',
      active: true,
    };
    const nextList = [...banners, nextBanner].slice(0, 10);
    try {
      await updateSettings({ banners: nextList });
      onActivity?.('Added promo banner', nextBanner.title);
      setBannerTitle('');
      setBannerSubtitle('');
      setBannerCtaLabel('Explore Packages');
      setBannerCtaUrl('/courses');
    } catch (err) {
      notify('Banner save failed', err instanceof Error ? err.message : 'Unable to add banner.', 'error');
    }
  };

  const handleToggleBanner = async (id: string) => {
    const nextList = banners.map((b) => (b.id === id ? { ...b, active: !b.active } : b));
    try {
      await updateSettings({ banners: nextList });
      onActivity?.('Toggled banner visibility', `Updated promotional banner status.`);
    } catch (err) {
      notify('Banner update failed', err instanceof Error ? err.message : 'Unable to update banner.', 'error');
    }
  };

  const handleDeleteBanner = async (id: string) => {
    const nextList = banners.filter((b) => b.id !== id);
    try {
      await updateSettings({ banners: nextList });
      onActivity?.('Removed promo banner', `Deleted promotional banner.`);
    } catch (err) {
      notify('Banner delete failed', err instanceof Error ? err.message : 'Unable to remove banner.', 'error');
    }
  };

  const handleAddTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim() || !testQuote.trim()) return;
    const initials = testName
      .trim()
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('')
      .slice(0, 2);
    const nextItem: Testimonial = {
      id: `test-${Date.now()}`,
      name: testName.trim(),
      location: testLocation.trim() || 'India',
      role: 'Verified Learner',
      quote: testQuote.trim(),
      courseTitle: testCourse.trim() || 'Skill Flix Package',
      rating: Math.min(5, Math.max(1, Number(testRating) || 5)),
      initials: initials || 'SF',
    };
    const nextList = [...testimonials, nextItem].slice(0, 20);
    try {
      await updateSettings({ testimonials: nextList });
      onActivity?.('Added testimonial', nextItem.name);
      setTestName('');
      setTestLocation('');
      setTestCourse('');
      setTestQuote('');
      setTestRating(5);
    } catch (err) {
      notify('Testimonial save failed', err instanceof Error ? err.message : 'Unable to add testimonial.', 'error');
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    const nextList = testimonials.filter((t) => t.id !== id);
    try {
      await updateSettings({ testimonials: nextList });
      onActivity?.('Deleted testimonial', `Updated student stories list.`);
    } catch (err) {
      notify('Delete failed', err instanceof Error ? err.message : 'Unable to remove testimonial.', 'error');
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqQ.trim() || !faqA.trim()) return;
    const nextItem: FaqItem = {
      id: `faq-${Date.now()}`,
      q: faqQ.trim(),
      a: faqA.trim(),
    };
    const nextList = [...faqs, nextItem].slice(0, 30);
    try {
      await updateSettings({ faqs: nextList });
      onActivity?.('Added FAQ item', nextItem.q);
      setFaqQ('');
      setFaqA('');
    } catch (err) {
      notify('FAQ save failed', err instanceof Error ? err.message : 'Unable to add FAQ item.', 'error');
    }
  };

  const handleDeleteFaq = async (id: string) => {
    const nextList = faqs.filter((f) => f.id !== id);
    try {
      await updateSettings({ faqs: nextList });
      onActivity?.('Deleted FAQ item', `Updated homepage FAQ list.`);
    } catch (err) {
      notify('Delete failed', err instanceof Error ? err.message : 'Unable to remove FAQ item.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'general' as ContentSubTab, label: 'General & Announcement', icon: Megaphone },
          { id: 'banners' as ContentSubTab, label: `Banners (${banners.length})`, icon: ImageIcon },
          { id: 'testimonials' as ContentSubTab, label: `Testimonials (${testimonials.length})`, icon: MessageSquareQuote },
          { id: 'faqs' as ContentSubTab, label: `FAQs (${faqs.length})`, icon: HelpCircle },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === t.id
                ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-sm'
                : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0E172B] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>

      {/* ---- GENERAL & ANNOUNCEMENTS ---- */}
      {subTab === 'general' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <form onSubmit={handleSaveGeneral} className={`${cardCls} space-y-4 p-5 xl:col-span-7`}>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <SettingsIcon className="h-4 w-4 text-blue-400" aria-hidden="true" />
              Platform Settings &amp; Announcement Bar
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Site Name</label>
                <input
                  type="text"
                  value={settingsDraft.siteName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, siteName: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Default Currency</label>
                <select
                  value={settingsDraft.defaultCurrency}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      defaultCurrency: e.target.value as 'INR' | 'USD',
                    })
                  }
                  className={inputCls}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Support Email</label>
                <input
                  type="email"
                  value={settingsDraft.supportEmail}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>WhatsApp Number</label>
                <input
                  type="text"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Office Address</label>
              <input
                type="text"
                value={settingsDraft.officeAddress}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, officeAddress: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Top Announcement Banner</label>
              <input
                type="text"
                value={settingsDraft.announcementBanner}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, announcementBanner: e.target.value })
                }
                placeholder="Shown on top of the live storefront..."
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Website Settings'}
            </button>
          </form>

          <div className={`${cardCls} space-y-4 p-5 xl:col-span-5 self-start`}>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Firebase Connection
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {isFirebaseLive
                  ? `Connected to Firebase project "${configuredProjectId}". Admin writes are enforced by Firestore Security Rules for authorized admin emails.`
                  : 'Firebase is not configured.'}
              </p>
            </div>

            <div className="rounded-lg border border-blue-500/25 bg-blue-500/10 p-3.5 text-xs text-blue-700 dark:text-blue-200 space-y-1">
              <p className="font-semibold">Authorized Admin Accounts</p>
              <p className="font-mono">editpeakstudio@gmail.com</p>
              <p className="font-mono">ravi.editco8@gmail.com</p>
            </div>

            <div className="border-t border-slate-200 dark:border-white/[0.08] pt-4 space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Database className="h-4 w-4 text-violet-400" aria-hidden="true" />
                Non-Destructive Starter Setup
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Adds any missing starter categories or packages without overwriting existing Firestore records.
              </p>
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await seedStarterCatalog();
                    onActivity?.('Initialized starter catalog', 'Added missing starter categories/courses.');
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
                className="w-full rounded-lg border border-violet-500/40 bg-violet-500/10 py-2 text-xs font-semibold text-violet-700 dark:text-violet-200 hover:bg-violet-500/20 disabled:opacity-60"
              >
                {seeding ? 'Checking catalog...' : 'Initialize Missing Categories & Courses'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---- PROMO BANNERS ---- */}
      {subTab === 'banners' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleAddBanner} className={`${cardCls} p-5 space-y-3 lg:col-span-5 self-start`}>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Add Storefront Promo Banner
            </h3>
            <div>
              <label className={labelCls}>Banner Title *</label>
              <input
                type="text"
                required
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="e.g. Weekend Upgrade Offer — 20% Off Pro Packages"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Subtitle</label>
              <input
                type="text"
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="Short supporting line"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Button Label</label>
                <input
                  type="text"
                  value={bannerCtaLabel}
                  onChange={(e) => setBannerCtaLabel(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Button Link</label>
                <input
                  type="text"
                  value={bannerCtaUrl}
                  onChange={(e) => setBannerCtaUrl(e.target.value)}
                  placeholder="/courses"
                  className={inputCls}
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Banner
            </button>
          </form>

          <div className={`${cardCls} p-5 space-y-3 lg:col-span-7`}>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Active Banners ({banners.length})
            </h3>
            {banners.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No promotional banners added yet. Use the form to display a promo banner on the homepage.
              </p>
            ) : (
              <div className="space-y-2.5">
                {banners.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#070C18] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {b.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {b.subtitle || b.ctaUrl}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleBanner(b.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                          b.active
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-white/10 text-slate-500'
                        }`}
                      >
                        {b.active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBanner(b.id)}
                        aria-label={`Delete banner ${b.title}`}
                        className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---- TESTIMONIALS ---- */}
      {subTab === 'testimonials' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleAddTestimonial} className={`${cardCls} p-5 space-y-3 lg:col-span-5 self-start`}>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Add Student Testimonial
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Student Name *</label>
                <input
                  type="text"
                  required
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>City / State</label>
                <input
                  type="text"
                  value={testLocation}
                  onChange={(e) => setTestLocation(e.target.value)}
                  placeholder="Mumbai, MH"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Course Package</label>
                <input
                  type="text"
                  value={testCourse}
                  onChange={(e) => setTestCourse(e.target.value)}
                  placeholder="EDITING PRO"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Rating</label>
                <select
                  value={testRating}
                  onChange={(e) => setTestRating(Number(e.target.value))}
                  className={inputCls}
                >
                  {[5, 4, 3].map((r) => (
                    <option key={r} value={r}>{r} ★</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Review Quote *</label>
              <textarea
                rows={3}
                required
                value={testQuote}
                onChange={(e) => setTestQuote(e.target.value)}
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Testimonial
            </button>
          </form>

          <div className={`${cardCls} p-5 space-y-3 lg:col-span-7`}>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Published Testimonials ({testimonials.length})
            </h3>
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {testimonials.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#070C18] p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {t.name} <span className="font-normal text-slate-500">· {t.location} · {t.courseTitle}</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      “{t.quote}”
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteTestimonial(t.id)}
                    aria-label={`Delete testimonial by ${t.name}`}
                    className="shrink-0 rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ---- FAQs ---- */}
      {subTab === 'faqs' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleAddFaq} className={`${cardCls} p-5 space-y-3 lg:col-span-5 self-start`}>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Add Homepage FAQ
            </h3>
            <div>
              <label className={labelCls}>Question *</label>
              <input
                type="text"
                required
                value={faqQ}
                onChange={(e) => setFaqQ(e.target.value)}
                placeholder="e.g. How long do I have access to my package?"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Answer *</label>
              <textarea
                rows={4}
                required
                value={faqA}
                onChange={(e) => setFaqA(e.target.value)}
                placeholder="Clear, concise answer shown to visitors."
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add FAQ
            </button>
          </form>

          <div className={`${cardCls} p-5 space-y-3 lg:col-span-7`}>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Homepage FAQs ({faqs.length})
            </h3>
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {faqs.map((f) => (
                <div
                  key={f.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#070C18] p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{f.q}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{f.a}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteFaq(f.id)}
                    aria-label={`Delete FAQ ${f.q}`}
                    className="shrink-0 rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
