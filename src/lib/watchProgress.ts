export interface EpisodeWatchRecord {
  currentTime: number;
  duration: number;
  updatedAt: string;
}

export interface CourseWatchProgress {
  lastEpisodeId: string;
  episodes: Record<string, EpisodeWatchRecord>;
}

function getStorageKey(uid: string, courseId: string): string {
  return `skillflix_watch_progress_v1_${uid}_${courseId}`;
}

function getLegacyLastLessonKey(uid: string): string {
  return `skillflix_last_lesson_v1_${uid}`;
}

export function readCourseWatchProgress(uid: string, courseId: string): CourseWatchProgress {
  if (!uid || !courseId || typeof window === 'undefined') {
    return { lastEpisodeId: '', episodes: {} };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid, courseId));
    if (!raw) return { lastEpisodeId: '', episodes: {} };
    const parsed = JSON.parse(raw) as Partial<CourseWatchProgress>;
    return {
      lastEpisodeId: typeof parsed.lastEpisodeId === 'string' ? parsed.lastEpisodeId : '',
      episodes:
        parsed.episodes && typeof parsed.episodes === 'object' ? parsed.episodes : {},
    };
  } catch {
    return { lastEpisodeId: '', episodes: {} };
  }
}

export function saveLastWatchedEpisode(uid: string, courseId: string, episodeId: string): void {
  if (!uid || !courseId || !episodeId || typeof window === 'undefined') return;
  try {
    const current = readCourseWatchProgress(uid, courseId);
    current.lastEpisodeId = episodeId;
    window.localStorage.setItem(getStorageKey(uid, courseId), JSON.stringify(current));

    // Keep legacy key in sync so My Courses Resume button stays aligned
    const rawLegacy = window.localStorage.getItem(getLegacyLastLessonKey(uid));
    const legacyMap = rawLegacy ? (JSON.parse(rawLegacy) as Record<string, string>) : {};
    legacyMap[courseId] = episodeId;
    window.localStorage.setItem(getLegacyLastLessonKey(uid), JSON.stringify(legacyMap));
  } catch {
    // ignore storage quota errors
  }
}

export function saveEpisodeWatchTime(
  uid: string,
  courseId: string,
  episodeId: string,
  currentTime: number,
  duration: number
): void {
  if (!uid || !courseId || !episodeId || typeof window === 'undefined') return;
  if (!Number.isFinite(currentTime) || currentTime < 0) return;
  try {
    const current = readCourseWatchProgress(uid, courseId);
    current.lastEpisodeId = episodeId;
    current.episodes[episodeId] = {
      currentTime: Math.floor(currentTime),
      duration: Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : 0,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(getStorageKey(uid, courseId), JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export function getSavedEpisodeTime(uid: string, courseId: string, episodeId: string): number {
  const progress = readCourseWatchProgress(uid, courseId);
  const rec = progress.episodes[episodeId];
  if (!rec || !Number.isFinite(rec.currentTime)) return 0;
  // Restart cleanly if user finished within the last 5 seconds
  if (rec.duration > 10 && rec.currentTime >= rec.duration - 5) return 0;
  return rec.currentTime;
}

export function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
