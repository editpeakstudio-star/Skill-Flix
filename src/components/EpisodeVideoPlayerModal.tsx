import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Player from '@vimeo/player';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Loader2,
  Lock,
  Maximize,
  Minimize,
  Pause,
  Play,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Course } from '../types';
import {
  type FlattenedEpisode,
  formatEpisodeNumber,
  getEpisodeThumbnail,
  parseVideoSource,
} from '../lib/videoUtils';
import {
  formatVideoTime,
  getSavedEpisodeTime,
  readCourseWatchProgress,
  saveEpisodeWatchTime,
  saveLastWatchedEpisode,
} from '../lib/watchProgress';

const SPEED_OPTIONS = [0.5, 1, 1.25, 1.5, 2] as const;

type FullscreenElementWithWebkit = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

type DocumentWithWebkit = Document & {
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'portrait') => Promise<void>;
  unlock?: () => void;
};

function getNativeFullscreenElement(): Element | null {
  const doc = document as DocumentWithWebkit;
  return doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement || null;
}

async function enterNativeFullscreen(el: HTMLElement): Promise<boolean> {
  const target = el as FullscreenElementWithWebkit;
  try {
    if (target.requestFullscreen) {
      try {
        await target.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        await target.requestFullscreen();
      }
      return true;
    }
    if (target.webkitRequestFullscreen) {
      await target.webkitRequestFullscreen();
      return true;
    }
    if (target.msRequestFullscreen) {
      await target.msRequestFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

async function exitNativeFullscreen(): Promise<void> {
  const doc = document as DocumentWithWebkit;
  try {
    if (doc.fullscreenElement && doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    } else if (doc.msFullscreenElement && doc.msExitFullscreen) {
      await doc.msExitFullscreen();
    }
  } catch {
    // ignore exit errors if already exited
  }
}

async function tryLockLandscape(): Promise<void> {
  try {
    const orientation = window.screen?.orientation as LockableOrientation | undefined;
    if (orientation?.lock) {
      try {
        await orientation.lock('landscape');
      } catch {
        await orientation.lock('landscape-primary');
      }
    }
  } catch {
    // Unsupported on iOS Safari / desktop browsers — allow auto-rotate to take over
  }
}

function tryUnlockOrientation(): void {
  try {
    const orientation = window.screen?.orientation as LockableOrientation | undefined;
    orientation?.unlock?.();
  } catch {
    // ignore unsupported unlock
  }
}

function formatVimeoError(err: unknown): string {
  const name = typeof err === 'object' && err && 'name' in err ? String((err as { name: unknown }).name) : '';
  const message =
    typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : '';

  switch (name) {
    case 'PrivacyError':
      return 'This Vimeo video has privacy restrictions that block embedding on this domain.';
    case 'PasswordError':
      return 'This Vimeo video is password-protected and cannot play directly here.';
    case 'NotFoundError':
      return 'This Vimeo video could not be found. Please check the episode video URL.';
    case 'NotAllowedError':
      return 'Tap the play button to start playback.';
    default:
      return message || 'Unable to load this video right now. Please try again.';
  }
}

interface EpisodeVideoPlayerModalProps {
  course: Course;
  episode: FlattenedEpisode | null;
  allEpisodes: FlattenedEpisode[];
  userId?: string;
  completedIds?: Set<string>;
  canAccessAll: boolean;
  isEnrolled: boolean;
  isCompleted: boolean;
  onClose: () => void;
  onSelectEpisode: (episode: FlattenedEpisode) => void;
  onToggleComplete?: (episodeId: string) => Promise<void> | void;
  onRequestEnroll: () => void;
}

interface PlaylistEpisodeRowProps {
  course: Course;
  ep: FlattenedEpisode;
  isActive: boolean;
  isDone: boolean;
  isUnlocked: boolean;
  savedSeconds: number;
  onSelect: () => void;
}

const PlaylistEpisodeRow: React.FC<PlaylistEpisodeRowProps> = ({
  course,
  ep,
  isActive,
  isDone,
  isUnlocked,
  savedSeconds,
  onSelect,
}) => {
  const [imgError, setImgError] = useState(false);
  const thumb = useMemo(() => getEpisodeThumbnail(ep, course), [ep, course]);
  useEffect(() => {
    setImgError(false);
  }, [thumb]);
  const hasThumb = Boolean(thumb) && !imgError;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all duration-200 ${
        isActive
          ? 'border-blue-400/80 bg-gradient-to-r from-blue-600/20 via-cyan-500/10 to-[#0B1222] shadow-[0_0_24px_-4px_rgba(59,130,246,0.38)] ring-1 ring-blue-400/30'
          : 'border-white/[0.07] bg-[#0B1222]/90 hover:border-cyan-400/35 hover:bg-[#101A30]'
      }`}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-xl bg-[#050811] sm:w-28">
        {hasThumb ? (
          <img
            src={thumb}
            alt={`${ep.episodeLabel} — ${ep.title}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition-transform duration-300 ${
              isUnlocked ? 'group-hover:scale-105' : 'brightness-[0.5] saturate-50'
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0F2442] to-[#060B16]">
            <span className="font-mono text-xs font-bold text-cyan-300/75">
              EP {formatEpisodeNumber(ep.episodeNumber)}
            </span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20"
        />

        <span
          className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold tabular-nums backdrop-blur-sm ${
            isActive ? 'bg-blue-600 text-white' : 'bg-black/75 text-cyan-200'
          }`}
        >
          {formatEpisodeNumber(ep.episodeNumber)}
        </span>

        {!isUnlocked && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/45">
            <Lock className="h-4 w-4 text-slate-200" aria-hidden="true" />
          </span>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`font-mono text-[10px] font-bold uppercase tracking-wide tabular-nums ${
              isActive ? 'text-cyan-300' : 'text-slate-400'
            }`}
          >
            {ep.episodeLabel}
          </span>
          {isActive && (
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-200">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 animate-pulse" aria-hidden="true" />
              Playing
            </span>
          )}
          {!isActive && isDone && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-400">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Done
            </span>
          )}
          {!isActive && !isDone && savedSeconds >= 5 && isUnlocked && (
            <span className="font-mono text-[10px] text-blue-300 tabular-nums">
              {formatVideoTime(savedSeconds)}
            </span>
          )}
        </div>

        <p
          className={`mt-1 line-clamp-2 font-display text-xs font-bold leading-snug sm:text-[13px] ${
            isActive ? 'text-white' : isDone ? 'text-slate-300' : 'text-slate-200 group-hover:text-white'
          }`}
        >
          {ep.title}
        </p>

        <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400 tabular-nums">
          {isDone && isActive && (
            <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-400">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Completed
            </span>
          )}
          {!isUnlocked && <span className="text-slate-400">Locked</span>}
        </div>
      </div>

      {/* Right arrow */}
      <ChevronRight
        className={`h-4 w-4 shrink-0 transition-transform ${
          isActive
            ? 'translate-x-0.5 text-cyan-300'
            : 'text-slate-500 group-hover:translate-x-0.5 group-hover:text-cyan-300'
        }`}
        aria-hidden="true"
      />
    </button>
  );
};

export const EpisodeVideoPlayerModal: React.FC<EpisodeVideoPlayerModalProps> = ({
  course,
  episode,
  allEpisodes,
  userId = '',
  completedIds,
  canAccessAll,
  isEnrolled,
  isCompleted,
  onClose,
  onSelectEpisode,
  onToggleComplete,
  onRequestEnroll,
}) => {
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const vimeoIframeRef = useRef<HTMLIFrameElement>(null);
  const vimeoPlayerRef = useRef<Player | null>(null);
  const activeRowRef = useRef<HTMLDivElement>(null);

  const lastSavedRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(0);
  const durationRef = useRef<number>(0);
  const episodeIdRef = useRef<string>(episode?.id || '');
  const isSeekingRef = useRef<boolean>(false);
  const isTogglingPlayRef = useRef<boolean>(false);
  const hideControlsTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'center' | 'right' }>({
    time: 0,
    side: 'center',
  });
  const singleTapTimerRef = useRef<number | null>(null);
  const seekFeedbackTimerRef = useRef<number | null>(null);
  const isNativeFsRef = useRef<boolean>(false);

  // Playback state (synced with real Vimeo Player SDK or HTML5 <video>)
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [seekFeedback, setSeekFeedback] = useState<'back' | 'forward' | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [resumeBannerSec, setResumeBannerSec] = useState<number>(0);
  const [watchTick, setWatchTick] = useState(0);
  const [retrySeed, setRetrySeed] = useState(0);

  // Saved start time strictly for the active student + course + episode
  const savedStartTime = useMemo(() => {
    if (!episode || !userId) return 0;
    return getSavedEpisodeTime(userId, course.id, episode.id);
  }, [episode?.id, userId, course.id]);

  const parsed = useMemo(
    () => parseVideoSource(episode?.videoUrl, savedStartTime),
    [episode?.videoUrl, savedStartTime]
  );

  const isVimeo = parsed.kind === 'iframe' && parsed.provider === 'vimeo';
  const isDirectVideo = parsed.kind === 'video';
  const hasCustomControls = isVimeo || isDirectVideo;

  const poster = useMemo(
    () => (episode ? getEpisodeThumbnail(episode, course) : ''),
    [episode, course]
  );

  // Read full course progress map for showing resume badges in playlist
  const progressMap = useMemo(
    () => readCourseWatchProgress(userId, course.id),
    [userId, course.id, episode?.id, watchTick]
  );

  const showInlineNotice = useCallback((msg: string) => {
    setInlineNotice(msg);
    window.setTimeout(() => {
      setInlineNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
      hideControlsTimerRef.current = null;
    }
  }, []);

  const scheduleHideControls = useCallback(() => {
    clearHideTimer();
    hideControlsTimerRef.current = window.setTimeout(() => {
      if (!speedMenuOpen && !isSeekingRef.current) {
        setControlsVisible(false);
      }
    }, 3200);
  }, [clearHideTimer, speedMenuOpen]);

  const revealControls = useCallback(
    (autoHide = true) => {
      setControlsVisible(true);
      if (autoHide && isPlaying && !speedMenuOpen) {
        scheduleHideControls();
      } else {
        clearHideTimer();
      }
    },
    [isPlaying, speedMenuOpen, scheduleHideControls, clearHideTimer]
  );

  const persistCurrentWatchTime = useCallback(() => {
    const epId = episodeIdRef.current;
    if (!epId || !userId) return;
    const t = currentTimeRef.current;
    const d = durationRef.current;
    if (!Number.isFinite(t) || t <= 0) return;
    saveEpisodeWatchTime(userId, course.id, epId, t, d);
    setWatchTick((n) => n + 1);
  }, [userId, course.id]);

  // Keep refs synced
  useEffect(() => {
    episodeIdRef.current = episode?.id || '';
  }, [episode?.id]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  // Auto-hide timer lifecycle based on playing state & speed menu
  useEffect(() => {
    if (!hasCustomControls) return;
    if (isPlaying && !speedMenuOpen && controlsVisible) {
      scheduleHideControls();
    } else if (!isPlaying || speedMenuOpen) {
      clearHideTimer();
      setControlsVisible(true);
    }
    return () => clearHideTimer();
  }, [hasCustomControls, isPlaying, speedMenuOpen, controlsVisible, scheduleHideControls, clearHideTimer]);

  // Track last watched episode & reset transient player states when episode changes
  useEffect(() => {
    if (!episode) return;
    if (userId) {
      saveLastWatchedEpisode(userId, course.id, episode.id);
    }
    setIsPlaying(false);
    setIsBuffering(isVimeo);
    setIsReady(false);
    setCurrentTime(savedStartTime);
    currentTimeRef.current = savedStartTime;
    setDuration(0);
    durationRef.current = 0;
    setBufferedPct(0);
    setSpeedMenuOpen(false);
    setControlsVisible(true);
    setPlayerError(null);
    setInlineNotice(null);
    setResumeBannerSec(savedStartTime >= 5 ? savedStartTime : 0);
    lastSavedRef.current = 0;

    if (savedStartTime >= 5) {
      const t = window.setTimeout(() => setResumeBannerSec(0), 4000);
      return () => window.clearTimeout(t);
    }
  }, [episode?.id, userId, course.id, savedStartTime, isVimeo, retrySeed]);

  // Attach official Vimeo Player SDK instance when playing a Vimeo episode
  useEffect(() => {
    if (!episode || !isVimeo || !vimeoIframeRef.current) {
      vimeoPlayerRef.current = null;
      return;
    }

    let cancelled = false;
    const player = new Player(vimeoIframeRef.current);
    vimeoPlayerRef.current = player;

    const syncMetadata = async () => {
      try {
        const [dur, vol, isMut, rate, paused] = await Promise.all([
          player.getDuration().catch(() => 0),
          player.getVolume().catch(() => 1),
          player.getMuted().catch(() => false),
          player.getPlaybackRate().catch(() => 1),
          player.getPaused().catch(() => true),
        ]);
        if (cancelled) return;
        if (dur > 0) {
          setDuration(dur);
          durationRef.current = dur;
        }
        setVolume(vol);
        setMuted(isMut);
        if (rate > 0) setPlaybackRate(rate);
        setIsPlaying(!paused);
        setIsReady(true);
        setIsBuffering(false);

        if (savedStartTime >= 5 && (dur === 0 || savedStartTime < dur - 5)) {
          player.setCurrentTime(savedStartTime).catch(() => {
            // ignore seek rejection before metadata completes
          });
        }
      } catch (err) {
        if (!cancelled) {
          setIsBuffering(false);
          setPlayerError(formatVimeoError(err));
        }
      }
    };

    const onLoaded = () => {
      if (!cancelled) void syncMetadata();
    };
    const onPlay = () => {
      if (cancelled) return;
      setIsPlaying(true);
      setIsBuffering(false);
      setPlayerError(null);
    };
    const onPause = () => {
      if (cancelled) return;
      setIsPlaying(false);
      setControlsVisible(true);
      persistCurrentWatchTime();
    };
    const onEnded = () => {
      if (cancelled) return;
      setIsPlaying(false);
      setControlsVisible(true);
      persistCurrentWatchTime();
    };
    const onTimeUpdate = (data: { seconds: number; duration: number; percent: number }) => {
      if (cancelled) return;
      if (Number.isFinite(data.duration) && data.duration > 0) {
        setDuration(data.duration);
        durationRef.current = data.duration;
      }
      if (!isSeekingRef.current && Number.isFinite(data.seconds)) {
        setCurrentTime(data.seconds);
        currentTimeRef.current = data.seconds;
      }
      if (Math.abs(data.seconds - lastSavedRef.current) >= 3) {
        lastSavedRef.current = data.seconds;
        if (userId) {
          saveEpisodeWatchTime(userId, course.id, episode.id, data.seconds, data.duration);
        }
      }
    };
    const onProgress = (data: { percent: number }) => {
      if (cancelled) return;
      if (Number.isFinite(data.percent)) {
        setBufferedPct(Math.max(0, Math.min(100, data.percent * 100)));
      }
    };
    const onBufferStart = () => {
      if (!cancelled) setIsBuffering(true);
    };
    const onBufferEnd = () => {
      if (!cancelled) setIsBuffering(false);
    };
    const onDurationChange = (data: { duration: number }) => {
      if (!cancelled && Number.isFinite(data.duration) && data.duration > 0) {
        setDuration(data.duration);
        durationRef.current = data.duration;
      }
    };
    const onVolumeChange = (data: { volume: number; muted?: boolean }) => {
      if (cancelled) return;
      if (typeof data.volume === 'number') setVolume(data.volume);
      if (typeof data.muted === 'boolean') setMuted(data.muted);
      else if (data.volume === 0) setMuted(true);
    };
    const onRateChange = (data: { playbackRate: number }) => {
      if (!cancelled && Number.isFinite(data.playbackRate)) {
        setPlaybackRate(data.playbackRate);
      }
    };
    const onError = (err: { name?: string; message?: string }) => {
      if (cancelled) return;
      setIsBuffering(false);
      setIsPlaying(false);
      setPlayerError(formatVimeoError(err));
    };

    player.on('loaded', onLoaded);
    player.on('play', onPlay);
    player.on('pause', onPause);
    player.on('ended', onEnded);
    player.on('timeupdate', onTimeUpdate);
    player.on('progress', onProgress);
    player.on('bufferstart', onBufferStart);
    player.on('bufferend', onBufferEnd);
    player.on('durationchange', onDurationChange);
    player.on('volumechange', onVolumeChange);
    player.on('playbackratechange', onRateChange);
    player.on('error', onError);

    player
      .ready()
      .then(() => {
        if (!cancelled) void syncMetadata();
      })
      .catch((err) => {
        if (!cancelled) {
          setIsBuffering(false);
          setPlayerError(formatVimeoError(err));
        }
      });

    return () => {
      cancelled = true;
      persistCurrentWatchTime();
      player.off('loaded', onLoaded);
      player.off('play', onPlay);
      player.off('pause', onPause);
      player.off('ended', onEnded);
      player.off('timeupdate', onTimeUpdate);
      player.off('progress', onProgress);
      player.off('bufferstart', onBufferStart);
      player.off('bufferend', onBufferEnd);
      player.off('durationchange', onDurationChange);
      player.off('volumechange', onVolumeChange);
      player.off('playbackratechange', onRateChange);
      player.off('error', onError);
      void player.destroy().catch(() => {});
      if (vimeoPlayerRef.current === player) {
        vimeoPlayerRef.current = null;
      }
    };
  }, [episode?.id, isVimeo, parsed.src, retrySeed, savedStartTime, userId, course.id, persistCurrentWatchTime]);

  // Smoothly keep the active episode row visible inside the playlist
  useEffect(() => {
    if (!episode || !activeRowRef.current || isFullscreen) return;
    const t = window.setTimeout(() => {
      activeRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
    return () => window.clearTimeout(t);
  }, [episode?.id, isFullscreen]);

  // Sync fullscreen exit from browser chrome / Android Back button
  useEffect(() => {
    const onFsChange = () => {
      const nativeEl = getNativeFullscreenElement();
      if (nativeEl) {
        isNativeFsRef.current = true;
        setIsFullscreen(true);
      } else if (isNativeFsRef.current) {
        isNativeFsRef.current = false;
        setIsFullscreen(false);
        tryUnlockOrientation();
      }
    };

    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    document.addEventListener('MSFullscreenChange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      document.removeEventListener('MSFullscreenChange', onFsChange);
    };
  }, []);

  // Cleanup orientation lock & timers on unmount
  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      if (seekFeedbackTimerRef.current) window.clearTimeout(seekFeedbackTimerRef.current);
      clearHideTimer();
      tryUnlockOrientation();
      if (getNativeFullscreenElement()) {
        void exitNativeFullscreen();
      }
    };
  }, [clearHideTimer]);

  // Unified playback actions (real Vimeo Player SDK or direct HTML5 <video>)
  const handleTogglePlay = useCallback(async () => {
    if (isTogglingPlayRef.current) return;
    isTogglingPlayRef.current = true;
    revealControls(true);
    try {
      if (isVimeo) {
        const player = vimeoPlayerRef.current;
        if (!player) return;
        const paused = await player.getPaused();
        if (paused) {
          setIsBuffering(true);
          await player.play();
          setIsPlaying(true);
          setIsBuffering(false);
        } else {
          await player.pause();
          setIsPlaying(false);
        }
        return;
      }

      const vid = videoRef.current;
      if (!vid) return;
      if (vid.paused) {
        await vid.play();
        setIsPlaying(true);
      } else {
        vid.pause();
        setIsPlaying(false);
      }
    } catch (err) {
      setIsBuffering(false);
      showInlineNotice(formatVimeoError(err));
    } finally {
      isTogglingPlayRef.current = false;
    }
  }, [isVimeo, revealControls, showInlineNotice]);

  const handleSkip = useCallback(
    async (deltaSec: number) => {
      revealControls(true);
      setSeekFeedback(deltaSec < 0 ? 'back' : 'forward');
      if (seekFeedbackTimerRef.current) window.clearTimeout(seekFeedbackTimerRef.current);
      seekFeedbackTimerRef.current = window.setTimeout(() => setSeekFeedback(null), 550);

      if (isVimeo) {
        const player = vimeoPlayerRef.current;
        if (!player) return;
        try {
          const cur = await player.getCurrentTime();
          const dur = durationRef.current || (await player.getDuration().catch(() => 0));
          const maxTime = dur > 0 ? dur : cur + Math.abs(deltaSec);
          const nextTime = Math.max(0, Math.min(maxTime, cur + deltaSec));
          const actual = await player.setCurrentTime(nextTime);
          setCurrentTime(actual);
          currentTimeRef.current = actual;
          if (episode && userId) {
            saveEpisodeWatchTime(userId, course.id, episode.id, actual, dur);
          }
        } catch {
          // ignore transient Vimeo range errors
        }
        return;
      }

      const vid = videoRef.current;
      if (!vid) return;
      const maxTime = vid.duration || Infinity;
      const nextTime = Math.max(0, Math.min(maxTime, vid.currentTime + deltaSec));
      vid.currentTime = nextTime;
      setCurrentTime(nextTime);
      currentTimeRef.current = nextTime;
      persistCurrentWatchTime();
    },
    [isVimeo, episode, userId, course.id, revealControls, persistCurrentWatchTime]
  );

  const handleToggleMute = useCallback(async () => {
    revealControls(true);
    const nextMuted = !muted;
    if (isVimeo) {
      const player = vimeoPlayerRef.current;
      if (!player) return;
      try {
        await player.setMuted(nextMuted);
        setMuted(nextMuted);
        if (!nextMuted && volume === 0) {
          await player.setVolume(0.75);
          setVolume(0.75);
        }
      } catch {
        showInlineNotice('Audio level is controlled by your device.');
      }
      return;
    }

    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted && volume === 0) {
        setVolume(0.75);
        videoRef.current.volume = 0.75;
      }
    }
  }, [isVimeo, muted, volume, revealControls, showInlineNotice]);

  const handleVolumeChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      revealControls(true);
      const val = Math.max(0, Math.min(1, Number(e.target.value)));
      setVolume(val);
      setMuted(val === 0);
      if (isVimeo) {
        const player = vimeoPlayerRef.current;
        if (!player) return;
        try {
          await player.setMuted(val === 0);
          await player.setVolume(val);
        } catch {
          showInlineNotice('Volume is controlled by your device buttons on this browser.');
        }
        return;
      }

      if (videoRef.current) {
        videoRef.current.volume = val;
        videoRef.current.muted = val === 0;
      }
    },
    [isVimeo, revealControls, showInlineNotice]
  );

  const handleSpeedSelect = useCallback(
    async (rate: number) => {
      setSpeedMenuOpen(false);
      revealControls(true);
      if (isVimeo) {
        const player = vimeoPlayerRef.current;
        if (!player) return;
        try {
          const applied = await player.setPlaybackRate(rate);
          setPlaybackRate(applied);
        } catch {
          const current = await player.getPlaybackRate().catch(() => 1);
          setPlaybackRate(current);
          showInlineNotice('Playback speed control is restricted for this Vimeo video plan.');
        }
        return;
      }

      setPlaybackRate(rate);
      if (videoRef.current) {
        videoRef.current.playbackRate = rate;
      }
    },
    [isVimeo, revealControls, showInlineNotice]
  );

  const handleSeekInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (!Number.isFinite(val)) return;
    isSeekingRef.current = true;
    setCurrentTime(val);
    currentTimeRef.current = val;
    if (videoRef.current && !isVimeo) {
      videoRef.current.currentTime = val;
    }
  }, [isVimeo]);

  const handleSeekCommit = useCallback(
    async (val: number) => {
      if (!Number.isFinite(val)) {
        isSeekingRef.current = false;
        return;
      }
      const clamped = Math.max(0, Math.min(durationRef.current || val, val));
      if (isVimeo) {
        const player = vimeoPlayerRef.current;
        if (player) {
          try {
            const actual = await player.setCurrentTime(clamped);
            setCurrentTime(actual);
            currentTimeRef.current = actual;
            if (episode && userId) {
              saveEpisodeWatchTime(userId, course.id, episode.id, actual, durationRef.current);
            }
          } catch {
            // ignore transient Vimeo range errors
          }
        }
      } else if (videoRef.current) {
        videoRef.current.currentTime = clamped;
        persistCurrentWatchTime();
      }
      isSeekingRef.current = false;
      revealControls(true);
    },
    [isVimeo, episode, userId, course.id, persistCurrentWatchTime, revealControls]
  );

  const handleToggleFullscreen = useCallback(async () => {
    const el = playerContainerRef.current;
    if (!el) return;

    if (isFullscreen) {
      if (getNativeFullscreenElement()) {
        await exitNativeFullscreen();
      }
      isNativeFsRef.current = false;
      setIsFullscreen(false);
      tryUnlockOrientation();
      setControlsVisible(true);
      return;
    }

    // Enter real native fullscreen on playerContainerRef (contains video + custom controls)
    // Falls back gracefully to viewport cinema fullscreen if blocked/unsupported (e.g. iOS Safari).
    const enteredNative = await enterNativeFullscreen(el);
    isNativeFsRef.current = enteredNative;
    setIsFullscreen(true);
    setSpeedMenuOpen(false);
    setControlsVisible(true);
    await tryLockLandscape();
    if (isPlaying) {
      scheduleHideControls();
    }
  }, [isFullscreen, isPlaying, scheduleHideControls]);

  // Tap/double-tap surface handler for mobile & desktop
  const handleStageTap = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!hasCustomControls) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      const side: 'left' | 'center' | 'right' = relX < 0.3 ? 'left' : relX > 0.7 ? 'right' : 'center';
      const now = Date.now();
      const prev = lastTapRef.current;

      if (now - prev.time < 280 && prev.side === side && (side === 'left' || side === 'right')) {
        if (singleTapTimerRef.current) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        lastTapRef.current = { time: 0, side: 'center' };
        void handleSkip(side === 'left' ? -10 : 10);
        return;
      }

      lastTapRef.current = { time: now, side };
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);

      singleTapTimerRef.current = window.setTimeout(() => {
        if (!controlsVisible) {
          revealControls(true);
        } else if (isPlaying) {
          clearHideTimer();
          setSpeedMenuOpen(false);
          setControlsVisible(false);
        } else {
          revealControls(false);
        }
        singleTapTimerRef.current = null;
      }, 220);
    },
    [hasCustomControls, controlsVisible, isPlaying, handleSkip, revealControls, clearHideTimer]
  );

  // Lock body scroll & keyboard shortcuts
  useEffect(() => {
    if (!episode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        if (isFullscreen) {
          void handleToggleFullscreen();
        } else {
          persistCurrentWatchTime();
          onClose();
        }
        return;
      }

      if (!hasCustomControls) return;

      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        void handleSkip(-10);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') {
        e.preventDefault();
        void handleSkip(10);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        void handleToggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void handleToggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    episode,
    hasCustomControls,
    isFullscreen,
    onClose,
    persistCurrentWatchTime,
    handleTogglePlay,
    handleSkip,
    handleToggleMute,
    handleToggleFullscreen,
  ]);

  if (!episode) return null;

  const currentIdx = allEpisodes.findIndex((ep) => ep.id === episode.id);
  const prevEp = currentIdx > 0 ? allEpisodes[currentIdx - 1] : null;
  const nextEp =
    currentIdx >= 0 && currentIdx < allEpisodes.length - 1 ? allEpisodes[currentIdx + 1] : null;
  const canPlayNext = nextEp ? canAccessAll || nextEp.isPreview : false;

  const completedCount = completedIds
    ? allEpisodes.filter((ep) => completedIds.has(ep.id)).length
    : isCompleted
      ? 1
      : 0;
  const coursePct =
    allEpisodes.length > 0 ? Math.round((completedCount / allEpisodes.length) * 100) : 0;

  const handleSwitchEpisode = (target: FlattenedEpisode) => {
    persistCurrentWatchTime();
    if (canAccessAll || target.isPreview) {
      onSelectEpisode(target);
    } else {
      onClose();
      onRequestEnroll();
    }
  };

  const progressPct = duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;

  // Render reusable custom Skill Flix control bar (docked below video in normal mode, overlaid in fullscreen)
  const renderCustomControlBar = () => (
    <div
      onClick={(e) => e.stopPropagation()}
      onPointerDown={() => clearHideTimer()}
      className={
        isFullscreen
          ? `absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/78 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-8 transition-opacity duration-200 sm:px-5 ${
              controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`
          : 'relative z-20 border-t border-white/[0.08] bg-[#080E1B] px-3 pb-3 pt-2.5 sm:px-4'
      }
    >
      {/* Inline non-blocking notice (e.g., restricted playback rate on Vimeo Free plan) */}
      {inlineNotice && (
        <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{inlineNotice}</span>
        </div>
      )}

      {/* Seek / Progress Bar + Current Time / Total Duration (strictly BELOW the video) */}
      <div className="space-y-1.5">
        <div className="group/seek relative flex h-6 w-full items-center touch-none">
          {/* Background track */}
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/18 transition-all group-hover/seek:h-2">
            {/* Buffered track */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-white/25 transition-all duration-150"
              style={{ width: `${bufferedPct}%` }}
            />
            {/* Played progress track */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Visible knob */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.75)] transition-transform group-hover/seek:scale-110"
            style={{ left: `${progressPct}%` }}
          />

          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 0}
            step={0.1}
            value={Math.min(currentTime, duration > 0 ? duration : currentTime)}
            disabled={duration <= 0}
            onChange={handleSeekInput}
            onPointerUp={(e) => void handleSeekCommit(Number(e.currentTarget.value))}
            onPointerCancel={() => {
              isSeekingRef.current = false;
            }}
            onKeyUp={(e) => void handleSeekCommit(Number(e.currentTarget.value))}
            aria-label="Seek video progress"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>

        {/* Time readout directly below seek bar */}
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums sm:text-xs">
          <span className="font-semibold text-cyan-200">{formatVideoTime(currentTime)}</span>
          <span className="text-slate-400">{formatVideoTime(duration)}</span>
        </div>
      </div>

      {/* Main Buttons Row */}
      <div className="mt-2 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: Play/Pause, -10s, +10s, Volume */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => void handleTogglePlay()}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_6px_18px_-4px_rgba(6,182,212,0.55)] transition hover:brightness-110 touch-manipulation sm:h-9 sm:w-9"
          >
            {isBuffering && isPlaying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleSkip(-10)}
            aria-label="Rewind 10 seconds"
            title="Rewind 10s"
            className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 text-[11px] font-bold text-slate-100 transition hover:bg-white/[0.14] touch-manipulation sm:h-9 sm:px-2.5"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>10</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSkip(10)}
            aria-label="Forward 10 seconds"
            title="Forward 10s"
            className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 text-[11px] font-bold text-slate-100 transition hover:bg-white/[0.14] touch-manipulation sm:h-9 sm:px-2.5"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>10</span>
          </button>

          {/* Mute + Volume Slider */}
          <div className="flex items-center gap-1 sm:ml-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => void handleToggleMute()}
              aria-label={muted || volume === 0 ? 'Unmute video' : 'Mute video'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-200 transition hover:bg-white/[0.1] hover:text-white touch-manipulation sm:h-9 sm:w-9"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4 text-slate-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-cyan-200" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => void handleVolumeChange(e)}
              aria-label="Volume"
              className="hidden h-1.5 w-16 cursor-pointer accent-cyan-400 sm:block md:w-20"
            />
          </div>
        </div>

        {/* Right: Playback Speed (0.5x, 1x, 1.25x, 1.5x, 2x) + Fullscreen / Landscape Rotate */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSpeedMenuOpen((p) => !p);
                clearHideTimer();
              }}
              aria-label={`Playback speed ${playbackRate}x`}
              aria-expanded={speedMenuOpen}
              className="inline-flex h-10 min-w-[48px] items-center justify-center rounded-xl border border-white/14 bg-white/[0.06] px-2.5 font-mono text-xs font-bold text-cyan-200 transition hover:bg-white/[0.14] touch-manipulation sm:h-9"
            >
              {playbackRate}x
            </button>
            {speedMenuOpen && (
              <div className="absolute bottom-12 right-0 z-40 flex min-w-[84px] flex-col overflow-hidden rounded-xl border border-cyan-400/25 bg-[#0B1222]/98 shadow-2xl backdrop-blur-md">
                {SPEED_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => void handleSpeedSelect(rate)}
                    className={`flex items-center justify-between px-3.5 py-2.5 font-mono text-xs font-semibold transition hover:bg-white/[0.09] touch-manipulation sm:py-2 ${
                      Math.abs(playbackRate - rate) < 0.01
                        ? 'bg-blue-600/30 text-cyan-200'
                        : 'text-slate-200'
                    }`}
                  >
                    <span>{rate}x</span>
                    {Math.abs(playbackRate - rate) < 0.01 && (
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen and restore layout' : 'Fullscreen and rotate landscape'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen & Landscape'}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/12 px-2.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/22 touch-manipulation sm:h-9 sm:px-3"
          >
            {isFullscreen ? (
              <>
                <Minimize className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Exit</span>
              </>
            ) : (
              <>
                <Maximize className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Fullscreen</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-x-hidden overflow-y-auto bg-[#050811] text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label={`${episode.episodeLabel}: ${episode.title}`}
    >
      {/* Subtle top electric blue glow */}
      {!isFullscreen && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -top-24 left-1/4 h-72 w-96 rounded-full bg-blue-600/[0.14] blur-[120px]"
        />
      )}

      {/* Video starts directly at top — no top title header bar */}

      {/* MAIN BODY: Full-width dominant 16:9 video player + Playlist */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-[100] m-0 h-[100dvh] w-screen max-w-none overflow-hidden bg-black p-0'
            : 'relative z-10 mx-auto grid w-full max-w-[1640px] flex-1 grid-cols-1 gap-4 px-0 pb-6 pt-0 sm:gap-5 sm:px-4 sm:py-4 lg:px-6 xl:grid-cols-[minmax(0,1fr)_350px] xl:items-start 2xl:grid-cols-[minmax(0,1fr)_380px]'
        }
      >
        {/* 2. VIDEO PLAYER COLUMN */}
        <div className={isFullscreen ? 'h-full w-full' : 'min-w-0 space-y-3 sm:space-y-4'}>
          <div
            ref={playerContainerRef}
            onMouseMove={() => {
              if (hasCustomControls) revealControls(true);
            }}
            onMouseLeave={() => {
              if (hasCustomControls && isPlaying && !speedMenuOpen) {
                scheduleHideControls();
              }
            }}
            className={
              isFullscreen
                ? 'fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col justify-center overflow-hidden bg-black'
                : 'relative w-full overflow-hidden border-b border-blue-400/20 bg-black shadow-[0_24px_70px_-22px_rgba(37,99,235,0.45)] sm:rounded-2xl sm:border sm:border-blue-400/25'
            }
          >
            {/* Video Stage: Full width 16:9 in normal mode; full screen in fullscreen mode */}
            <div
              className={
                isFullscreen
                  ? 'relative flex h-full w-full flex-1 items-center justify-center bg-black'
                  : 'relative aspect-video w-full bg-black'
              }
            >
              {isVimeo ? (
                <iframe
                  ref={vimeoIframeRef}
                  key={`${episode.id}-${parsed.src}-${retrySeed}`}
                  src={parsed.src}
                  title={`${episode.episodeLabel}: ${episode.title}`}
                  className="absolute inset-0 h-full w-full border-0"
                  allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media"
                  allowFullScreen
                />
              ) : parsed.kind === 'iframe' ? (
                <iframe
                  key={`${episode.id}-${parsed.src}`}
                  src={parsed.src}
                  title={`${episode.episodeLabel}: ${episode.title}`}
                  className="absolute inset-0 h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : isDirectVideo ? (
                <video
                  ref={videoRef}
                  key={`${episode.id}-${parsed.src}`}
                  src={parsed.src}
                  poster={poster || undefined}
                  playsInline
                  autoPlay
                  onLoadedMetadata={(e) => {
                    const vid = e.currentTarget;
                    const dur = vid.duration || 0;
                    setDuration(dur);
                    durationRef.current = dur;
                    vid.playbackRate = playbackRate;
                    vid.volume = volume;
                    vid.muted = muted;
                    setIsReady(true);
                    setIsBuffering(false);
                    if (savedStartTime >= 5 && (dur === 0 || savedStartTime < dur - 5)) {
                      vid.currentTime = savedStartTime;
                      setCurrentTime(savedStartTime);
                      currentTimeRef.current = savedStartTime;
                    }
                  }}
                  onWaiting={() => setIsBuffering(true)}
                  onCanPlay={() => setIsBuffering(false)}
                  onPlay={() => {
                    setIsPlaying(true);
                    setIsBuffering(false);
                    setPlayerError(null);
                  }}
                  onPause={() => {
                    setIsPlaying(false);
                    setControlsVisible(true);
                    persistCurrentWatchTime();
                  }}
                  onProgress={(e) => {
                    const vid = e.currentTarget;
                    if (vid.duration > 0 && vid.buffered.length > 0) {
                      const end = vid.buffered.end(vid.buffered.length - 1);
                      setBufferedPct(Math.max(0, Math.min(100, (end / vid.duration) * 100)));
                    }
                  }}
                  onTimeUpdate={(e) => {
                    const vid = e.currentTarget;
                    if (!isSeekingRef.current) {
                      setCurrentTime(vid.currentTime);
                      currentTimeRef.current = vid.currentTime;
                    }
                    if (Math.abs(vid.currentTime - lastSavedRef.current) >= 3) {
                      lastSavedRef.current = vid.currentTime;
                      if (userId) {
                        saveEpisodeWatchTime(userId, course.id, episode.id, vid.currentTime, vid.duration);
                      }
                    }
                  }}
                  onEnded={() => {
                    setIsPlaying(false);
                    setControlsVisible(true);
                    persistCurrentWatchTime();
                  }}
                  onError={() => {
                    setIsBuffering(false);
                    setPlayerError('Could not load this video file. Please check the URL or try again.');
                  }}
                  className="h-full w-full bg-black object-contain"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0B152B] via-[#070B16] to-[#081224] px-6 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-500/10 text-cyan-300">
                    <PlayCircle className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <p className="mt-4 font-display text-base font-bold text-white sm:text-lg">
                    Video coming soon
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-400 sm:text-sm">
                    The instructor has not linked a video URL for this episode yet.
                  </p>
                </div>
              )}

              {/* Transparent gesture/tap layer over Vimeo & HTML5 videos to block native Vimeo overlay clicks and enable mobile tap-to-show/hide + double-tap seek */}
              {hasCustomControls && !playerError && (
                <div
                  onClick={handleStageTap}
                  className="absolute inset-0 z-10 cursor-pointer touch-manipulation"
                  aria-hidden="true"
                />
              )}

              {/* Center Video Controls (-10s, Play/Pause, +10s) — non-blocking wrapper, auto-hide after inactivity */}
              {hasCustomControls && !playerError && !isBuffering && (
                <div
                  className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center gap-5 transition-opacity duration-200 sm:gap-8 ${
                    controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleSkip(-10);
                    }}
                    aria-label="Rewind 10 seconds"
                    title="Rewind 10s"
                    className={`${
                      controlsVisible || !isPlaying ? 'pointer-events-auto' : 'pointer-events-none'
                    } flex h-12 w-12 flex-col items-center justify-center rounded-full border border-white/20 bg-black/60 text-white shadow-lg backdrop-blur-sm transition hover:scale-105 hover:bg-black/80 touch-manipulation sm:h-14 sm:w-14`}
                  >
                    <RotateCcw className="h-5 w-5 sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="-mt-0.5 font-mono text-[9px] font-bold leading-none">10</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleTogglePlay();
                    }}
                    aria-label={isPlaying ? 'Pause video' : 'Play video'}
                    className={`${
                      controlsVisible || !isPlaying ? 'pointer-events-auto' : 'pointer-events-none'
                    } flex h-16 w-16 items-center justify-center rounded-full border border-cyan-300/70 bg-gradient-to-br from-blue-600/90 to-cyan-500/90 text-white shadow-[0_0_36px_rgba(6,182,212,0.65)] backdrop-blur-sm transition hover:scale-105 hover:brightness-110 touch-manipulation sm:h-20 sm:w-20`}
                  >
                    {isPlaying ? (
                      <Pause className="h-7 w-7 fill-current sm:h-8 sm:w-8" aria-hidden="true" />
                    ) : (
                      <Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleSkip(10);
                    }}
                    aria-label="Forward 10 seconds"
                    title="Forward 10s"
                    className={`${
                      controlsVisible || !isPlaying ? 'pointer-events-auto' : 'pointer-events-none'
                    } flex h-12 w-12 flex-col items-center justify-center rounded-full border border-white/20 bg-black/60 text-white shadow-lg backdrop-blur-sm transition hover:scale-105 hover:bg-black/80 touch-manipulation sm:h-14 sm:w-14`}
                  >
                    <RotateCw className="h-5 w-5 sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="-mt-0.5 font-mono text-[9px] font-bold leading-none">10</span>
                  </button>
                </div>
              )}

              {/* Buffering spinner */}
              {hasCustomControls && !playerError && isBuffering && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/25">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-cyan-300/35 bg-[#080E1B]/80 backdrop-blur-sm">
                    <Loader2 className="h-7 w-7 animate-spin text-cyan-300" aria-label="Loading video" />
                  </div>
                </div>
              )}

              {/* Double-tap seek visual badge */}
              {seekFeedback && (
                <div
                  className={`pointer-events-none absolute top-1/2 z-20 flex -translate-y-1/2 items-center gap-1 rounded-full bg-black/75 px-3.5 py-2 font-mono text-xs font-bold text-white backdrop-blur-sm ${
                    seekFeedback === 'back' ? 'left-6 sm:left-10' : 'right-6 sm:right-10'
                  }`}
                >
                  {seekFeedback === 'back' ? (
                    <>
                      <RotateCcw className="h-4 w-4 text-cyan-300" />
                      -10s
                    </>
                  ) : (
                    <>
                      +10s
                      <RotateCw className="h-4 w-4 text-cyan-300" />
                    </>
                  )}
                </div>
              )}

              {/* Error overlay with retry */}
              {playerError && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#070C17]/95 px-5 text-center">
                  <AlertCircle className="h-10 w-10 text-amber-400" aria-hidden="true" />
                  <p className="mt-3 max-w-md text-sm font-medium text-slate-100">{playerError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayerError(null);
                      setIsBuffering(true);
                      setRetrySeed((s) => s + 1);
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-xs font-bold text-white hover:brightness-110"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry Video
                  </button>
                </div>
              )}

              {/* Subtle resume indicator pill */}
              {resumeBannerSec >= 5 && !playerError && isReady && (
                <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full border border-blue-400/35 bg-[#060B16]/85 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-200 backdrop-blur-sm">
                  Resumed from {formatVideoTime(resumeBannerSec)}
                </span>
              )}

              {/* In fullscreen mode, custom controls overlay at bottom of video */}
              {hasCustomControls && isFullscreen && renderCustomControlBar()}
            </div>

            {/* In normal mode, custom controls sit strictly BELOW the video */}
            {hasCustomControls && !isFullscreen && renderCustomControlBar()}

            {/* Non-Vimeo embed strip (YouTube / Google Drive) */}
            {parsed.kind === 'iframe' && !isVimeo && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#080E1B] px-3 py-2 text-[11px] text-slate-400 sm:px-4">
                <span>
                  Use the <strong className="capitalize text-cyan-300">{parsed.provider}</strong> player controls above for playback and speed.
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleFullscreen()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.1]"
                >
                  {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
                  {isFullscreen ? 'Exit' : 'Fullscreen'}
                </button>
              </div>
            )}
          </div>

          {/* Episode Metadata & Prev/Next Bar (hidden in fullscreen; no duration display above) */}
          {!isFullscreen && (
            <div className="mx-3 rounded-2xl border border-white/[0.08] bg-[#0B1222]/90 p-4 sm:mx-0 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span className="font-mono font-bold text-cyan-300">{episode.episodeLabel}</span>
                    {isCompleted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Completed
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-white sm:text-xl">
                    {episode.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isEnrolled && onToggleComplete && (
                    <button
                      type="button"
                      onClick={() => void onToggleComplete(episode.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-xs ${
                        isCompleted
                          ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                          : 'border-cyan-400/35 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22'
                      }`}
                    >
                      {isCompleted ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          Completed
                        </>
                      ) : (
                        <>
                          <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark as Completed
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      persistCurrentWatchTime();
                      onClose();
                    }}
                    aria-label="Back to course episodes"
                    className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-white/[0.14] hover:text-white sm:py-2 sm:text-xs"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Close
                  </button>
                </div>
              </div>

              {isEnrolled && allEpisodes.length > 0 && (
                <div className="mt-3 w-full">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 tabular-nums">
                    <span>Package Progress</span>
                    <span className="font-mono text-cyan-300">{coursePct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
                      style={{ width: `${coursePct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Previous / Next Navigation */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  disabled={!prevEp}
                  onClick={() => prevEp && handleSwitchEpisode(prevEp)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {prevEp ? 'Previous Episode' : 'First Episode'}
                </button>

                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {currentIdx + 1} / {allEpisodes.length}
                </span>

                {nextEp ? (
                  <button
                    type="button"
                    onClick={() => handleSwitchEpisode(nextEp)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                      canPlayNext
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_8px_20px_rgba(37,99,235,0.38)] hover:brightness-110'
                        : 'border border-cyan-400/35 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22'
                    }`}
                  >
                    {canPlayNext ? (
                      <>
                        Next Episode
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Unlock Next
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      persistCurrentWatchTime();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Finish Package
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 3. ALL EPISODES PLAYLIST (hidden in fullscreen; beside player on xl, below on mobile/tablet) */}
        {!isFullscreen && (
          <section
            aria-label="All episodes playlist"
            className="mx-3 flex min-w-0 flex-col rounded-2xl border border-white/[0.08] bg-[#080E1B]/95 p-4 sm:mx-0 sm:p-4 xl:max-h-[calc(100vh-92px)] xl:sticky xl:top-20"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-white sm:text-lg">
                  All Episodes
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Continue learning episode by episode.
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-blue-400/30 bg-blue-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-cyan-200 tabular-nums">
                {allEpisodes.length} {allEpisodes.length === 1 ? 'Lesson' : 'Lessons'}
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5 xl:flex-1 xl:overflow-y-auto xl:pr-1">
              {allEpisodes.map((ep) => {
                const isActive = ep.id === episode.id;
                const isDone = completedIds ? completedIds.has(ep.id) : isActive && isCompleted;
                const isUnlocked = canAccessAll || ep.isPreview;
                const savedRec = progressMap.episodes[ep.id];
                const savedSec =
                  savedRec && savedRec.duration > 10 && savedRec.currentTime >= savedRec.duration - 5
                    ? 0
                    : savedRec?.currentTime || 0;

                return (
                  <div key={ep.id} ref={isActive ? activeRowRef : undefined}>
                    <PlaylistEpisodeRow
                      course={course}
                      ep={ep}
                      isActive={isActive}
                      isDone={isDone}
                      isUnlocked={isUnlocked}
                      savedSeconds={savedSec}
                      onSelect={() => handleSwitchEpisode(ep)}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
