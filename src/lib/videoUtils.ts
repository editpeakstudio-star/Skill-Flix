import { isSafeUrl } from './firebase';
import type { Course, CourseLesson, CourseModule } from '../types';

export interface ParsedVideoSource {
  kind: 'iframe' | 'video' | 'none';
  src: string;
  provider: 'youtube' | 'vimeo' | 'drive' | 'direct' | 'embed' | 'none';
  youtubeId?: string;
  vimeoId?: string;
  vimeoHash?: string;
}

export interface FlattenedEpisode {
  id: string;
  episodeNumber: number;
  episodeLabel: string;
  moduleId: string;
  moduleTitle: string;
  title: string;
  duration: string;
  videoUrl: string;
  thumbnailUrl: string;
  isPreview: boolean;
}

export function formatEpisodeNumber(num: number): string {
  return String(num).padStart(2, '0');
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /[?&]v=([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

export function extractVimeoId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /player\.vimeo\.com\/video\/(\d{6,12})/,
    /vimeo\.com\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/|video\/|manage\/videos\/|)(\d{6,12})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function extractVimeoHash(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const queryMatch = trimmed.match(/[?&]h=([A-Za-z0-9]+)/);
  if (queryMatch?.[1]) return queryMatch[1];
  const pathMatch = trimmed.match(/vimeo\.com\/\d{6,12}\/([A-Za-z0-9]{6,})/);
  return pathMatch?.[1] || null;
}

export function extractGoogleDriveId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/);
  if (fileMatch?.[1]) return fileMatch[1];
  const openMatch = trimmed.match(/drive\.google\.com\/open\?id=([A-Za-z0-9_-]{10,})/);
  return openMatch?.[1] || null;
}

function isDirectVideoFile(url: string): boolean {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  if (/\.(mp4|webm|ogg|m4v|mov)$/.test(clean)) return true;
  if (url.includes('firebasestorage.googleapis.com') && /\.(mp4|webm|ogg|m4v|mov)/i.test(url)) {
    return true;
  }
  return false;
}

export function parseVideoSource(rawUrl?: string, startSeconds = 0): ParsedVideoSource {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || !isSafeUrl(trimmed)) {
    return { kind: 'none', src: '', provider: 'none' };
  }

  const youtubeId = extractYouTubeId(trimmed);
  if (youtubeId) {
    const startParam = startSeconds >= 5 ? `&start=${Math.floor(startSeconds)}` : '';
    return {
      kind: 'iframe',
      src: `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1&playsinline=1${startParam}`,
      provider: 'youtube',
      youtubeId,
    };
  }

  const vimeoId = extractVimeoId(trimmed);
  if (vimeoId) {
    const vimeoHash = extractVimeoHash(trimmed) || undefined;
    const params = new URLSearchParams({
      controls: '0',
      title: '0',
      byline: '0',
      portrait: '0',
      badge: '0',
      vimeo_logo: '0',
      dnt: '1',
      playsinline: '1',
      pip: '0',
      keyboard: '0',
      transparent: '0',
      autopause: '0',
    });
    if (vimeoHash) {
      params.set('h', vimeoHash);
    }
    return {
      kind: 'iframe',
      src: `https://player.vimeo.com/video/${vimeoId}?${params.toString()}`,
      provider: 'vimeo',
      vimeoId,
      vimeoHash,
    };
  }

  const driveId = extractGoogleDriveId(trimmed);
  if (driveId) {
    return {
      kind: 'iframe',
      src: `https://drive.google.com/file/d/${driveId}/preview`,
      provider: 'drive',
    };
  }

  if (isDirectVideoFile(trimmed)) {
    return {
      kind: 'video',
      src: trimmed,
      provider: 'direct',
    };
  }

  return {
    kind: 'iframe',
    src: trimmed,
    provider: 'embed',
  };
}

export function getEpisodeThumbnail(
  lesson: Pick<CourseLesson, 'thumbnailUrl' | 'videoUrl'>,
  course?: Pick<Course, 'thumbnailUrl'> | null
): string {
  const custom = (lesson.thumbnailUrl || '').trim();
  if (custom && isSafeUrl(custom)) return custom;

  const youtubeId = extractYouTubeId(lesson.videoUrl || '');
  if (youtubeId) {
    return `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
  }

  const courseThumb = (course?.thumbnailUrl || '').trim();
  if (courseThumb && isSafeUrl(courseThumb)) return courseThumb;

  return '';
}

export function flattenCourseEpisodes(course: Course): FlattenedEpisode[] {
  const episodes: FlattenedEpisode[] = [];
  let counter = 1;

  for (const mod of course.modules || []) {
    for (const lesson of mod.lessons || []) {
      episodes.push({
        id: lesson.id,
        episodeNumber: counter,
        episodeLabel: `Episode ${formatEpisodeNumber(counter)}`,
        moduleId: mod.id,
        moduleTitle: mod.title,
        title: lesson.title,
        duration: lesson.duration || '',
        videoUrl: lesson.videoUrl || '',
        thumbnailUrl: lesson.thumbnailUrl || '',
        isPreview: Boolean(lesson.isPreview),
      });
      counter += 1;
    }
  }

  return episodes;
}

export function countLessonsInModules(modules: CourseModule[]): number {
  return (modules || []).reduce((sum, mod) => sum + (mod.lessons?.length || 0), 0);
}
