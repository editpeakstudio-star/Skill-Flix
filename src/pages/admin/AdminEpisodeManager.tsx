import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Film,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { uploadThumbnailAsset } from '../../lib/dataService';
import { isSafeUrl } from '../../lib/firebase';
import {
  type FlattenedEpisode,
  countLessonsInModules,
  flattenCourseEpisodes,
  formatEpisodeNumber,
  getEpisodeThumbnail,
} from '../../lib/videoUtils';
import type { Course, CourseLesson, CourseModule } from '../../types';

interface AdminEpisodeManagerProps {
  selectedCourseId: string;
  onSelectCourseId: (courseId: string) => void;
}

function cloneModules(modules: CourseModule[]): CourseModule[] {
  return (modules || []).map((mod) => ({
    ...mod,
    lessons: (mod.lessons || []).map((l) => ({ ...l })),
  }));
}

function flattenWithSingleModuleFallback(course: Course, lessons: CourseLesson[]): CourseModule[] {
  const firstMod = course.modules?.[0];
  return [
    {
      id: firstMod?.id || `mod-${course.id}-main`,
      title: firstMod?.title || 'Course Episodes',
      lessons,
    },
  ];
}

export const AdminEpisodeManager: React.FC<AdminEpisodeManagerProps> = ({
  selectedCourseId,
  onSelectCourseId,
}) => {
  const { courses, updateCourse, notify } = useApp();

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0] || null,
    [courses, selectedCourseId]
  );

  // Sync default selection if selectedCourseId is missing/invalid
  useEffect(() => {
    if (!selectedCourseId && courses[0]?.id) {
      onSelectCourseId(courses[0].id);
    }
  }, [selectedCourseId, courses, onSelectCourseId]);

  const episodes = useMemo(
    () => (selectedCourse ? flattenCourseEpisodes(selectedCourse) : []),
    [selectedCourse]
  );

  // Add Episode Form state
  const [newTitle, setNewTitle] = useState('');
  const [newDuration, setNewDuration] = useState('12:00');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newThumbnailUrl, setNewThumbnailUrl] = useState('');
  const [newIsPreview, setNewIsPreview] = useState(false);
  const [uploadingNewThumb, setUploadingNewThumb] = useState(false);
  const [saving, setSaving] = useState(false);

  // Inline Edit Episode state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [editThumbnailUrl, setEditThumbnailUrl] = useState('');
  const [editIsPreview, setEditIsPreview] = useState(false);
  const [uploadingEditThumb, setUploadingEditThumb] = useState(false);

  // Confirm delete state
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Reset edit state when switching package
  useEffect(() => {
    setEditingId(null);
    setPendingDeleteId(null);
  }, [selectedCourse?.id]);

  const persistModules = async (nextModules: CourseModule[], successTitle: string) => {
    if (!selectedCourse) return;
    setSaving(true);
    try {
      const nextCount = countLessonsInModules(nextModules);
      await updateCourse(selectedCourse.id, {
        modules: nextModules,
        videoCount: nextCount,
      });
      notify(successTitle, `Saved to ${selectedCourse.title} (${nextCount} episodes).`);
    } catch (err) {
      notify(
        'Failed to save episodes',
        err instanceof Error ? err.message : 'Unable to update course package.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUploadThumb = async (
    file: File,
    target: 'new' | 'edit'
  ) => {
    if (!selectedCourse) return;
    if (target === 'new') setUploadingNewThumb(true);
    else setUploadingEditThumb(true);
    try {
      const url = await uploadThumbnailAsset(file, `${selectedCourse.id}-ep-${Date.now()}`);
      if (target === 'new') setNewThumbnailUrl(url);
      else setEditThumbnailUrl(url);
      notify('Episode thumbnail uploaded', 'Stored in Firebase Storage.');
    } catch (err) {
      notify('Upload failed', err instanceof Error ? err.message : 'Unable to upload thumbnail.', 'error');
    } finally {
      if (target === 'new') setUploadingNewThumb(false);
      else setUploadingEditThumb(false);
    }
  };

  const handleAddEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (!newTitle.trim()) {
      notify('Episode title required', 'Please enter a title for the episode.', 'error');
      return;
    }
    if (newVideoUrl.trim() && !isSafeUrl(newVideoUrl.trim())) {
      notify('Invalid video URL', 'Video URL must start with https:// or http://', 'error');
      return;
    }
    if (newThumbnailUrl.trim() && !isSafeUrl(newThumbnailUrl.trim())) {
      notify('Invalid thumbnail URL', 'Thumbnail URL must start with https://, http://, or /', 'error');
      return;
    }

    const newLesson: CourseLesson = {
      id: `ep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: newTitle.trim(),
      duration: newDuration.trim() || '10:00',
      videoUrl: newVideoUrl.trim(),
      thumbnailUrl: newThumbnailUrl.trim(),
      isPreview: newIsPreview,
    };

    const nextModules = cloneModules(selectedCourse.modules);
    if (nextModules.length === 0) {
      nextModules.push({
        id: `mod-${selectedCourse.id}-main`,
        title: 'Course Episodes',
        lessons: [newLesson],
      });
    } else {
      nextModules[nextModules.length - 1].lessons.push(newLesson);
    }

    await persistModules(nextModules, 'Episode added');
    setNewTitle('');
    setNewDuration('12:00');
    setNewVideoUrl('');
    setNewThumbnailUrl('');
    setNewIsPreview(false);
  };

  const startEdit = (ep: FlattenedEpisode) => {
    setEditingId(ep.id);
    setEditTitle(ep.title);
    setEditDuration(ep.duration);
    setEditVideoUrl(ep.videoUrl);
    setEditThumbnailUrl(ep.thumbnailUrl);
    setEditIsPreview(ep.isPreview);
    setPendingDeleteId(null);
  };

  const handleSaveEdit = async (lessonId: string) => {
    if (!selectedCourse) return;
    if (!editTitle.trim()) {
      notify('Title required', 'Episode title cannot be empty.', 'error');
      return;
    }
    if (editVideoUrl.trim() && !isSafeUrl(editVideoUrl.trim())) {
      notify('Invalid video URL', 'Video URL must start with https:// or http://', 'error');
      return;
    }
    if (editThumbnailUrl.trim() && !isSafeUrl(editThumbnailUrl.trim())) {
      notify('Invalid thumbnail URL', 'Thumbnail URL must start with https://, http://, or /', 'error');
      return;
    }

    const nextModules = cloneModules(selectedCourse.modules).map((mod) => ({
      ...mod,
      lessons: mod.lessons.map((l) =>
        l.id === lessonId
          ? {
              ...l,
              title: editTitle.trim(),
              duration: editDuration.trim() || '10:00',
              videoUrl: editVideoUrl.trim(),
              thumbnailUrl: editThumbnailUrl.trim(),
              isPreview: editIsPreview,
            }
          : l
      ),
    }));

    await persistModules(nextModules, 'Episode updated');
    setEditingId(null);
  };

  const handleDeleteEpisode = async (lessonId: string) => {
    if (!selectedCourse) return;
    const nextModules = cloneModules(selectedCourse.modules)
      .map((mod) => ({
        ...mod,
        lessons: mod.lessons.filter((l) => l.id !== lessonId),
      }))
      .filter((mod) => mod.lessons.length > 0);

    await persistModules(nextModules, 'Episode deleted');
    setPendingDeleteId(null);
  };

  const handleMoveEpisode = async (index: number, direction: -1 | 1) => {
    if (!selectedCourse) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= episodes.length) return;

    const allLessons: CourseLesson[] = (selectedCourse.modules || []).flatMap((m) =>
      (m.lessons || []).map((l) => ({ ...l }))
    );
    if (allLessons.length !== episodes.length) return;

    const [moved] = allLessons.splice(index, 1);
    allLessons.splice(targetIdx, 0, moved);

    // If package had multiple modules, keep lesson slots balanced cleanly; otherwise single list
    let nextModules: CourseModule[];
    if ((selectedCourse.modules || []).length <= 1) {
      nextModules = flattenWithSingleModuleFallback(selectedCourse, allLessons);
    } else {
      let cursor = 0;
      nextModules = cloneModules(selectedCourse.modules).map((mod) => {
        const count = mod.lessons.length;
        const slice = allLessons.slice(cursor, cursor + count);
        cursor += count;
        return { ...mod, lessons: slice };
      });
    }

    await persistModules(nextModules, 'Episode order updated');
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#070B14] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1';

  if (courses.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] p-10 text-center">
        <Film className="mx-auto h-10 w-10 text-cyan-400" aria-hidden="true" />
        <p className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
          No course packages found
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Create a course package first, then add episodes to it here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Package Selector Header */}
      <div className="rounded-2xl border border-cyan-500/25 bg-white dark:bg-[#0C1424] p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 max-w-md">
            <label htmlFor="episode-package-select" className="block text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              Select Course Package
            </label>
            <select
              id="episode-package-select"
              value={selectedCourse?.id || ''}
              onChange={(e) => onSelectCourseId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-cyan-400/30 bg-white dark:bg-[#070B14] px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-cyan-400 focus:outline-none"
            >
              {courses.map((course) => {
                const count = countLessonsInModules(course.modules);
                return (
                  <option key={course.id} value={course.id}>
                    {course.title} ({count} {count === 1 ? 'episode' : 'episodes'})
                  </option>
                );
              })}
            </select>
          </div>

          {selectedCourse && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-xs">
                <span className="text-slate-600 dark:text-slate-300">Active Package: </span>
                <strong className="text-slate-900 dark:text-white">{selectedCourse.title}</strong>
                <span className="ml-2 font-mono font-bold text-cyan-600 dark:text-cyan-300 tabular-nums">
                  {episodes.length} {episodes.length === 1 ? 'EP' : 'EPs'}
                </span>
              </div>
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Episodes added or edited here belong strictly to <strong>{selectedCourse?.title}</strong> and never appear inside other packages.
        </p>
      </div>

      {/* Add New Episode Form */}
      {selectedCourse && (
        <form
          onSubmit={handleAddEpisode}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              <Plus className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              Add Episode to {selectedCourse.title}
            </h3>
            <span className="font-mono text-xs font-semibold text-cyan-500 tabular-nums">
              Next: Episode {formatEpisodeNumber(episodes.length + 1)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className={labelCls}>Episode Title *</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Timeline Workflow & Fast Cuts"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Duration</label>
              <input
                type="text"
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                placeholder="12:30"
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div className="sm:col-span-4 flex items-end">
              <label className="inline-flex h-[38px] w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070B14] px-3 text-xs font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={newIsPreview}
                  onChange={(e) => setNewIsPreview(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
                Free Preview Episode
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Video URL (YouTube, Vimeo, Google Drive, or MP4)</label>
              <input
                type="text"
                value={newVideoUrl}
                onChange={(e) => setNewVideoUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=... or https://.../video.mp4"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Thumbnail URL (optional — auto-detects YouTube)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newThumbnailUrl}
                  onChange={(e) => setNewThumbnailUrl(e.target.value)}
                  placeholder="https://... or upload image"
                  className={`${inputCls} flex-1`}
                />
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {uploadingNewThumb ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadThumb(f, 'new');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-[0_6px_18px_rgba(6,182,212,0.28)] hover:brightness-110 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Saving...' : `Add Episode ${formatEpisodeNumber(episodes.length + 1)}`}
            </button>
          </div>
        </form>
      )}

      {/* Episode List */}
      {selectedCourse && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-5 py-3.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {selectedCourse.title} Episodes ({episodes.length})
            </h3>
            <span className="text-[11px] text-slate-500">Use arrows to reorder</span>
          </div>

          {episodes.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No episodes in {selectedCourse.title} yet. Use the form above to add Episode 01.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {episodes.map((ep, idx) => {
                const isEditing = editingId === ep.id;
                const thumb = getEpisodeThumbnail(ep, selectedCourse);

                return (
                  <li key={ep.id} className="p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    {isEditing ? (
                      <div className="space-y-3 rounded-xl border border-cyan-400/35 bg-cyan-500/[0.04] p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-cyan-500">
                            Editing {ep.episodeLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded p-1 text-slate-400 hover:bg-white/10"
                            aria-label="Cancel editing"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <div className="sm:col-span-7">
                            <label className={labelCls}>Title</label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className={inputCls}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className={labelCls}>Duration</label>
                            <input
                              type="text"
                              value={editDuration}
                              onChange={(e) => setEditDuration(e.target.value)}
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                          <div className="sm:col-span-3 flex items-end">
                            <label className="inline-flex h-[38px] w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070B14] px-3 text-xs font-medium text-slate-700 dark:text-slate-200">
                              <input
                                type="checkbox"
                                checked={editIsPreview}
                                onChange={(e) => setEditIsPreview(e.target.checked)}
                                className="h-4 w-4 accent-cyan-500"
                              />
                              Free Preview
                            </label>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className={labelCls}>Video URL</label>
                            <input
                              type="text"
                              value={editVideoUrl}
                              onChange={(e) => setEditVideoUrl(e.target.value)}
                              placeholder="https://..."
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Thumbnail URL</label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={editThumbnailUrl}
                                onChange={(e) => setEditThumbnailUrl(e.target.value)}
                                placeholder="https://..."
                                className={`${inputCls} flex-1`}
                              />
                              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                {uploadingEditThumb ? '...' : 'Upload'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) void handleUploadThumb(f, 'edit');
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-slate-300 dark:border-white/15 px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSaveEdit(ep.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {saving ? 'Saving...' : 'Save Episode'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        {/* Thumbnail preview */}
                        <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-white/10 bg-[#070B14]">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={ep.title}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-cyan-400/70">
                              <Video className="h-5 w-5" aria-hidden="true" />
                            </div>
                          )}
                          <span className="absolute left-1 top-1 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-300">
                            {formatEpisodeNumber(ep.episodeNumber)}
                          </span>
                        </div>

                        {/* Info */}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                              {ep.episodeLabel}
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {ep.duration || '—'}
                            </span>
                            {ep.isPreview && (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                                Free Preview
                              </span>
                            )}
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                ep.videoUrl
                                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {ep.videoUrl ? 'Video Linked' : 'No Video URL'}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {ep.title}
                          </p>
                        </div>

                        {/* Reorder + Edit + Delete Actions */}
                        <div className="flex items-center gap-1 self-end sm:self-center">
                          <button
                            type="button"
                            disabled={idx === 0 || saving}
                            onClick={() => void handleMoveEpisode(idx, -1)}
                            aria-label={`Move ${ep.episodeLabel} up`}
                            className="rounded-md border border-slate-200 dark:border-white/10 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === episodes.length - 1 || saving}
                            onClick={() => void handleMoveEpisode(idx, 1)}
                            aria-label={`Move ${ep.episodeLabel} down`}
                            className="rounded-md border border-slate-200 dark:border-white/10 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(ep)}
                            aria-label={`Edit ${ep.episodeLabel}`}
                            className="rounded-md p-1.5 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {pendingDeleteId === ep.id ? (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleDeleteEpisode(ep.id)}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(ep.id)}
                              aria-label={`Delete ${ep.episodeLabel}`}
                              className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
