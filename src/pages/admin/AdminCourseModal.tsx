import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload, Video, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { uploadThumbnailAsset } from '../../lib/dataService';
import { isSafeUrl } from '../../lib/firebase';
import { formatEpisodeNumber } from '../../lib/videoUtils';
import type { Course, CourseLesson, CourseLevel, CourseModule } from '../../types';

interface AdminCourseModalProps {
  open: boolean;
  editingCourse: Course | null;
  onClose: () => void;
}

export const AdminCourseModal: React.FC<AdminCourseModalProps> = ({
  open,
  editingCourse,
  onClose,
}) => {
  const { categories, createCourse, updateCourse, notify } = useApp();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priceInr, setPriceInr] = useState(2999);
  const [originalPriceInr, setOriginalPriceInr] = useState(5999);
  const [priceUsd, setPriceUsd] = useState(39);
  const [originalPriceUsd, setOriginalPriceUsd] = useState(78);
  const [videoCount, setVideoCount] = useState(20);
  const [durationHours, setDurationHours] = useState(12);
  const [level, setLevel] = useState<CourseLevel>('Beginner');
  const [incomeTrack, setIncomeTrack] = useState('Editing & Client Work');
  const [instructorName, setInstructorName] = useState('SKILL FLIX Faculty');
  const [instructorRole, setInstructorRole] = useState('Industry Practitioner');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [published, setPublished] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingCourse) {
      setTitle(editingCourse.title);
      setSubtitle(editingCourse.subtitle);
      setDescription(editingCourse.description);
      setCategoryId(editingCourse.categoryId);
      setPriceInr(editingCourse.priceInr);
      setOriginalPriceInr(editingCourse.originalPriceInr);
      setPriceUsd(editingCourse.priceUsd);
      setOriginalPriceUsd(editingCourse.originalPriceUsd);
      setVideoCount(editingCourse.videoCount);
      setDurationHours(editingCourse.durationHours);
      setLevel(editingCourse.level);
      setIncomeTrack(editingCourse.incomeTrack);
      setInstructorName(editingCourse.instructorName);
      setInstructorRole(editingCourse.instructorRole);
      setThumbnailUrl(editingCourse.thumbnailUrl);
      setHighlightsText(editingCourse.highlights.join('\n'));
      setPublished(editingCourse.published);
      setFeatured(editingCourse.featured);
      setModules(editingCourse.modules);
    } else {
      setTitle('');
      setSubtitle('');
      setDescription('');
      setCategoryId(categories[0]?.id || 'cat-editing');
      setPriceInr(2999);
      setOriginalPriceInr(5999);
      setPriceUsd(39);
      setOriginalPriceUsd(78);
      setVideoCount(1);
      setDurationHours(10);
      setLevel('Beginner');
      setIncomeTrack('Editing Track');
      setInstructorName('SKILL FLIX Faculty');
      setInstructorRole('Industry Practitioner');
      setThumbnailUrl('');
      setHighlightsText(
        'Self-paced HD video lessons\nPractical templates & projects\nCertificate of completion'
      );
      setPublished(true);
      setFeatured(false);
      setModules([
        {
          id: `mod-${Date.now()}`,
          title: 'Getting Started',
          lessons: [
            {
              id: `les-${Date.now()}`,
              title: 'Course overview and roadmap',
              duration: '12:00',
              videoUrl: '',
              isPreview: true,
            },
          ],
        },
      ]);
    }
  }, [open, editingCourse, categories]);

  if (!open) return null;

  const totalLessonsCount = modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const discountPct =
    originalPriceInr > priceInr && originalPriceInr > 0
      ? Math.round(((originalPriceInr - priceInr) / originalPriceInr) * 100)
      : 0;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadThumbnailAsset(file, editingCourse?.id || `draft-${Date.now()}`);
      setThumbnailUrl(url);
      notify('Thumbnail uploaded', 'Stored securely in Firebase Storage.');
    } catch (err) {
      notify('Upload failed', err instanceof Error ? err.message : 'Unable to upload file.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const addModule = () => {
    setModules((prev) => [
      ...prev,
      {
        id: `mod-${Date.now()}-${prev.length}`,
        title: `Module ${prev.length + 1}`,
        lessons: [
          {
            id: `les-${Date.now()}-${prev.length}`,
            title: 'New Video Lesson',
            duration: '15:00',
            videoUrl: '',
            isPreview: false,
          },
        ],
      },
    ]);
  };

  const removeModule = (modId: string) => {
    setModules((prev) => prev.filter((m) => m.id !== modId));
  };

  const addLesson = (modId: string) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === modId
          ? {
              ...m,
              lessons: [
                ...m.lessons,
                {
                  id: `les-${Date.now()}-${m.lessons.length}`,
                  title: `Lesson ${m.lessons.length + 1}`,
                  duration: '10:00',
                  videoUrl: '',
                  isPreview: false,
                },
              ],
            }
          : m
      )
    );
  };

  const updateLesson = (modId: string, lessonId: string, patch: Partial<CourseLesson>) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === modId
          ? {
              ...m,
              lessons: m.lessons.map((l) => (l.id === lessonId ? { ...l, ...patch } : l)),
            }
          : m
      )
    );
  };

  const removeLesson = (modId: string, lessonId: string) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === modId ? { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) } : m
      )
    );
  };

  const moveLesson = (modId: string, lessonIndex: number, direction: -1 | 1) => {
    setModules((prev) =>
      prev.map((m) => {
        if (m.id !== modId) return m;
        const target = lessonIndex + direction;
        if (target < 0 || target >= m.lessons.length) return m;
        const next = [...m.lessons];
        const [moved] = next.splice(lessonIndex, 1);
        next.splice(target, 0, moved);
        return { ...m, lessons: next };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Title required', 'Please enter a course title.', 'error');
      return;
    }
    if (!isSafeUrl(thumbnailUrl)) {
      notify('Invalid URL', 'Thumbnail URL must start with https://, http://, or /', 'error');
      return;
    }
    const unsafeLesson = modules.some((m) =>
      m.lessons.some(
        (l) =>
          (l.videoUrl && !isSafeUrl(l.videoUrl)) ||
          (l.thumbnailUrl && !isSafeUrl(l.thumbnailUrl))
      )
    );
    if (unsafeLesson) {
      notify(
        'Invalid episode URL',
        'Episode video and thumbnail URLs must start with https://, http://, or /',
        'error'
      );
      return;
    }

    setSaving(true);
    const cat = categories.find((c) => c.id === categoryId);
    const payload = {
      title: title.trim(),
      subtitle: subtitle.trim(),
      description: description.trim(),
      categoryId,
      categoryName: cat?.name || 'General',
      priceInr: Math.max(0, Number(priceInr) || 0),
      originalPriceInr: Math.max(0, Number(originalPriceInr) || Number(priceInr) || 0),
      priceUsd: Math.max(0, Number(priceUsd) || 0),
      originalPriceUsd: Math.max(0, Number(originalPriceUsd) || Number(priceUsd) || 0),
      videoCount: Math.max(totalLessonsCount, Number(videoCount) || 1),
      durationHours: Math.max(1, Number(durationHours) || 1),
      rating: editingCourse?.rating ?? 5.0,
      studentsCount: editingCourse?.studentsCount ?? 0,
      level,
      incomeTrack: incomeTrack.trim(),
      instructorName: instructorName.trim(),
      instructorRole: instructorRole.trim(),
      highlights: highlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      thumbnailUrl: thumbnailUrl.trim(),
      artworkVariant: editingCourse?.artworkVariant || 'custom',
      modules,
      published,
      featured,
    };

    try {
      if (editingCourse) {
        await updateCourse(editingCourse.id, payload);
      } else {
        await createCourse(payload);
      }
      onClose();
    } catch (err) {
      notify('Save failed', err instanceof Error ? err.message : 'Unable to save course.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'mt-1 w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#7B1FFE] focus:outline-none';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-sm sm:py-10">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121829] shadow-2xl animate-fade-slide">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-6 py-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {editingCourse ? `Edit Course: ${editingCourse.title}` : 'Create New Course'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Course Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. PREMIERE PRO MASTERY"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Category *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={inputCls}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Short Subtitle / Skills Covered</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="CapCut · Premiere Pro · After Effects · Color Grading"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Full Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Pricing + Live Discount Indicator */}
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Pricing & Discount
              </p>
              {discountPct > 0 && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {discountPct}% OFF
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <label className={labelCls}>Discounted Price (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={priceInr}
                  onChange={(e) => setPriceInr(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Original Price / MRP (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={originalPriceInr}
                  onChange={(e) => setOriginalPriceInr(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Discounted Price (USD)</label>
                <input
                  type="number"
                  min={0}
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Original Price (USD)</label>
                <input
                  type="number"
                  min={0}
                  value={originalPriceUsd}
                  onChange={(e) => setOriginalPriceUsd(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Total Videos ({totalLessonsCount} in modules)</label>
              <input
                type="number"
                min={1}
                value={videoCount}
                onChange={(e) => setVideoCount(Number(e.target.value))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Duration (Hours)</label>
              <input
                type="number"
                min={1}
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Difficulty Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as CourseLevel)}
                className={inputCls}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="All Levels">All Levels</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Outcome Track</label>
              <input
                type="text"
                value={incomeTrack}
                onChange={(e) => setIncomeTrack(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Instructor Name</label>
              <input
                type="text"
                value={instructorName}
                onChange={(e) => setInstructorName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Instructor Role</label>
              <input
                type="text"
                value={instructorRole}
                onChange={(e) => setInstructorRole(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* Thumbnail upload & preview */}
          <div>
            <label className={labelCls}>Course Thumbnail (Firebase Storage or HTTPS URL)</label>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="Paste https:// image URL or upload image"
                className="flex-1 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#7B1FFE] focus:outline-none"
              />
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 whitespace-nowrap shrink-0">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? 'Uploading...' : 'Upload Thumbnail'}
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>
            {thumbnailUrl && isSafeUrl(thumbnailUrl) && (
              <img
                src={thumbnailUrl}
                alt="Course thumbnail preview"
                className="mt-3 h-28 w-48 rounded-lg border border-slate-200 dark:border-white/10 object-cover"
              />
            )}
          </div>

          <div>
            <label className={labelCls}>Course Highlights (one per line)</label>
            <textarea
              rows={3}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Full Modules & Video Lessons Builder */}
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Modules & Video Lessons ({modules.length} modules · {totalLessonsCount} lessons)
              </p>
              <button
                type="button"
                onClick={addModule}
                className="inline-flex items-center gap-1 rounded-md bg-[#7B1FFE]/15 px-3 py-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Module
              </button>
            </div>

            <div className="space-y-4">
              {modules.map((mod, idx) => (
                <div
                  key={mod.id}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B1020] p-3.5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={mod.title}
                      onChange={(e) =>
                        setModules((prev) =>
                          prev.map((m) => (m.id === mod.id ? { ...m, title: e.target.value } : m))
                        )
                      }
                      placeholder={`Module ${idx + 1} title`}
                      className="flex-1 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-[#7B1FFE] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addLesson(mod.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-purple-300/60 dark:border-white/15 px-2.5 py-1.5 text-xs font-medium text-[#6D28D9] dark:text-purple-300 whitespace-nowrap shrink-0"
                    >
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Lesson
                    </button>
                    <button
                      type="button"
                      onClick={() => removeModule(mod.id)}
                      aria-label="Remove module"
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 pl-1">
                    {mod.lessons.map((lesson, lessonIdx) => {
                      const epOffset = modules
                        .slice(0, idx)
                        .reduce((sum, prevMod) => sum + prevMod.lessons.length, 0);
                      const epNum = epOffset + lessonIdx + 1;
                      return (
                        <div
                          key={lesson.id}
                          className="space-y-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121829] p-2.5"
                        >
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
                            <span className="sm:col-span-1 font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400 tabular-nums">
                              EP {formatEpisodeNumber(epNum)}
                            </span>
                            <input
                              type="text"
                              value={lesson.title}
                              onChange={(e) =>
                                updateLesson(mod.id, lesson.id, { title: e.target.value })
                              }
                              placeholder="Episode title"
                              className="sm:col-span-5 rounded-md border border-slate-200 dark:border-white/10 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-cyan-400 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={lesson.duration}
                              onChange={(e) =>
                                updateLesson(mod.id, lesson.id, { duration: e.target.value })
                              }
                              placeholder="12:00"
                              className="sm:col-span-2 rounded-md border border-slate-200 dark:border-white/10 bg-transparent px-2 py-1.5 text-xs text-slate-900 dark:text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                            />
                            <div className="sm:col-span-4 flex items-center justify-end gap-1.5">
                              <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer mr-1">
                                <input
                                  type="checkbox"
                                  checked={Boolean(lesson.isPreview)}
                                  onChange={(e) =>
                                    updateLesson(mod.id, lesson.id, { isPreview: e.target.checked })
                                  }
                                  className="h-3.5 w-3.5 accent-cyan-500"
                                />
                                Free
                              </label>
                              <button
                                type="button"
                                disabled={lessonIdx === 0}
                                onClick={() => moveLesson(mod.id, lessonIdx, -1)}
                                aria-label="Move episode up"
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={lessonIdx === mod.lessons.length - 1}
                                onClick={() => moveLesson(mod.id, lessonIdx, 1)}
                                aria-label="Move episode down"
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeLesson(mod.id, lesson.id)}
                                aria-label="Remove episode"
                                className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={lesson.videoUrl || ''}
                              onChange={(e) =>
                                updateLesson(mod.id, lesson.id, { videoUrl: e.target.value })
                              }
                              placeholder="Video URL (YouTube / Vimeo / Drive / MP4)"
                              className="rounded-md border border-slate-200 dark:border-white/10 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-cyan-400 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={lesson.thumbnailUrl || ''}
                              onChange={(e) =>
                                updateLesson(mod.id, lesson.id, { thumbnailUrl: e.target.value })
                              }
                              placeholder="Episode thumbnail URL (optional)"
                              className="rounded-md border border-slate-200 dark:border-white/10 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-cyan-400 focus:outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="h-4 w-4 accent-[#7B1FFE]"
              />
              Published (visible on public storefront)
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#7B1FFE]"
              />
              Featured on homepage
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-white/[0.08] pt-5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand-gradient px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingCourse ? 'Update Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
