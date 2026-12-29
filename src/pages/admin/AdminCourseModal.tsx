import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { uploadThumbnailAsset } from '../../lib/dataService';
import type { Course, CourseLevel, CourseModule } from '../../types';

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
  const [incomeTrack, setIncomeTrack] = useState('Freelancing Business Track');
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
      setCategoryId(categories[0]?.id || 'cat-soft-skills');
      setPriceInr(2999);
      setOriginalPriceInr(5999);
      setPriceUsd(39);
      setOriginalPriceUsd(78);
      setVideoCount(20);
      setDurationHours(12);
      setLevel('Beginner');
      setIncomeTrack('Freelancing Track');
      setInstructorName('SKILL FLIX Faculty');
      setInstructorRole('Industry Practitioner');
      setThumbnailUrl('');
      setHighlightsText('Self-paced HD video lessons\nPractical templates & projects\nCertificate of completion');
      setPublished(true);
      setFeatured(false);
      setModules([
        {
          id: `mod-${Date.now()}`,
          title: 'Getting Started',
          lessons: [{ id: `les-${Date.now()}`, title: 'Course overview and roadmap', duration: '12:00', isPreview: true }],
        },
      ]);
    }
  }, [open, editingCourse, categories]);

  if (!open) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadThumbnailAsset(file, editingCourse?.id || 'draft');
      setThumbnailUrl(url);
      notify('Thumbnail uploaded', 'Image attached to this course.');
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
        lessons: [{ id: `les-${Date.now()}`, title: 'New Lesson', duration: '15:00' }],
      },
    ]);
  };

  const removeModule = (modId: string) => {
    setModules((prev) => prev.filter((m) => m.id !== modId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Title required', 'Please enter a course title.', 'error');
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
      priceInr: Number(priceInr) || 0,
      originalPriceInr: Number(originalPriceInr) || Number(priceInr) || 0,
      priceUsd: Number(priceUsd) || 0,
      originalPriceUsd: Number(originalPriceUsd) || Number(priceUsd) || 0,
      videoCount: Number(videoCount) || 1,
      durationHours: Number(durationHours) || 1,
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
    'mt-1 w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#FF6B35] focus:outline-none';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-sm sm:py-10">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121829] shadow-2xl animate-fade-slide">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-6 py-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {editingCourse ? `Edit Course: ${editingCourse.title}` : 'Add New Course'}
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
                placeholder="e.g. DATA ANALYTICS PRO"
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
            <label className={labelCls}>Short Subtitle / Topic List</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="SQL · Python · Dashboards · Client Analytics"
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

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Price (INR)</label>
              <input type="number" min={0} value={priceInr} onChange={(e) => setPriceInr(Number(e.target.value))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>MRP (INR)</label>
              <input type="number" min={0} value={originalPriceInr} onChange={(e) => setOriginalPriceInr(Number(e.target.value))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Price (USD)</label>
              <input type="number" min={0} value={priceUsd} onChange={(e) => setPriceUsd(Number(e.target.value))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>MRP (USD)</label>
              <input type="number" min={0} value={originalPriceUsd} onChange={(e) => setOriginalPriceUsd(Number(e.target.value))} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Videos</label>
              <input type="number" min={1} value={videoCount} onChange={(e) => setVideoCount(Number(e.target.value))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Hours</label>
              <input type="number" min={1} value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Level</label>
              <select value={level} onChange={(e) => setLevel(e.target.value as CourseLevel)} className={inputCls}>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="All Levels">All Levels</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Income Track</label>
              <input type="text" value={incomeTrack} onChange={(e) => setIncomeTrack(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Instructor Name</label>
              <input type="text" value={instructorName} onChange={(e) => setInstructorName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Instructor Role</label>
              <input type="text" value={instructorRole} onChange={(e) => setInstructorRole(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div>
            <label className={labelCls}>Thumbnail URL or Upload (Firebase Storage)</label>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="Paste URL or upload image"
                className="flex-1 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#FF6B35] focus:outline-none"
              />
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 whitespace-nowrap shrink-0">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? 'Uploading...' : 'Upload Image'}
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>
          </div>

          <div>
            <label className={labelCls}>Highlights (one per line)</label>
            <textarea
              rows={3}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Curriculum Modules */}
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Curriculum Modules ({modules.length})
              </p>
              <button
                type="button"
                onClick={addModule}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-white/[0.07] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Module
              </button>
            </div>
            <div className="mt-3 space-y-2.5">
              {modules.map((mod, idx) => (
                <div key={mod.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={mod.title}
                    onChange={(e) =>
                      setModules((prev) =>
                        prev.map((m) => (m.id === mod.id ? { ...m, title: e.target.value } : m))
                      )
                    }
                    placeholder={`Module ${idx + 1} title`}
                    className="flex-1 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-1.5 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeModule(mod.id)}
                    aria-label="Remove module"
                    className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
                className="h-4 w-4 accent-[#FF2E54]"
              />
              Published (visible on public storefront)
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#FF2E54]"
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
