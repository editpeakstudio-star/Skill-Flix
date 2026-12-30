import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ArrowRight, BarChart3, Crown, RefreshCw, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { adminSyncAllLeaderboardEntries } from '../lib/affiliateService';
import { db, isFirebaseConfigured } from '../lib/firebase';
import type { LeaderboardEntry } from '../types';

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'SF'
  );
}

interface RankAvatarProps {
  entry: LeaderboardEntry;
  sizeClass: string;
  ringClass: string;
  initialsClass: string;
}

const RankAvatar: React.FC<RankAvatarProps> = ({
  entry,
  sizeClass,
  ringClass,
  initialsClass,
}) => {
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [entry.avatarUrl, entry.id]);

  if (entry.avatarUrl && !imgErr) {
    return (
      <img
        src={entry.avatarUrl}
        alt={entry.displayName}
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        className={`${sizeClass} rounded-full object-cover ${ringClass}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex items-center justify-center rounded-full bg-gradient-to-br from-[#2B1F4A] via-[#1C1830] to-[#13111F] font-display font-bold text-white ${ringClass} ${initialsClass}`}
    >
      {getInitials(entry.displayName)}
    </div>
  );
};

interface PodiumSpotProps {
  entry: LeaderboardEntry;
  rank: 1 | 2 | 3;
}

const PodiumSpot: React.FC<PodiumSpotProps> = ({ entry, rank }) => {
  const isFirst = rank === 1;
  const isSecond = rank === 2;

  const crownStyle = isFirst
    ? 'text-[#FBBF24] drop-shadow-[0_0_12px_rgba(251,191,36,0.75)] h-7 w-7 sm:h-9 sm:w-9'
    : isSecond
      ? 'text-[#CBD5E1] drop-shadow-[0_0_10px_rgba(203,213,225,0.55)] h-5 w-5 sm:h-7 sm:w-7'
      : 'text-[#D97742] drop-shadow-[0_0_10px_rgba(217,119,66,0.6)] h-5 w-5 sm:h-7 sm:w-7';

  const avatarSize = isFirst
    ? 'h-[82px] w-[82px] sm:h-[112px] sm:w-[112px]'
    : 'h-[62px] w-[62px] sm:h-[86px] sm:w-[86px]';

  const ringClass = isFirst
    ? 'border-[3px] border-[#FBBF24] shadow-[0_0_26px_rgba(251,191,36,0.38)]'
    : isSecond
      ? 'border-[2.5px] border-[#CBD5E1] shadow-[0_0_18px_rgba(203,213,225,0.25)]'
      : 'border-[2.5px] border-[#CD7F32] shadow-[0_0_18px_rgba(205,127,50,0.28)]';

  const badgeClass = isFirst
    ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1A1002] shadow-[0_4px_12px_rgba(245,158,11,0.5)] h-6 min-w-[24px] text-xs sm:h-7 sm:min-w-[28px]'
    : isSecond
      ? 'bg-gradient-to-b from-[#F1F5F9] to-[#94A3B8] text-[#0F172A] shadow-[0_4px_12px_rgba(148,163,184,0.4)] h-5 min-w-[20px] text-[11px] sm:h-6 sm:min-w-[24px]'
      : 'bg-gradient-to-b from-[#FDBA74] to-[#B45309] text-[#1A0D04] shadow-[0_4px_12px_rgba(205,127,50,0.45)] h-5 min-w-[20px] text-[11px] sm:h-6 sm:min-w-[24px]';

  const nameClass = isFirst
    ? 'text-[#FDE68A] text-xs sm:text-base'
    : isSecond
      ? 'text-slate-100 text-[11px] sm:text-sm'
      : 'text-orange-100 text-[11px] sm:text-sm';

  const pillClass = isFirst
    ? 'border-[#FBBF24]/45 bg-[#2A1F0A]/90 text-[#FDE047] shadow-[0_8px_22px_rgba(245,158,11,0.24)]'
    : isSecond
      ? 'border-emerald-400/35 bg-[#0C2119]/90 text-emerald-300 shadow-[0_6px_16px_rgba(16,185,129,0.16)]'
      : 'border-[#CD7F32]/40 bg-[#23150C]/90 text-[#FDBA74] shadow-[0_6px_16px_rgba(205,127,50,0.18)]';

  return (
    <div
      className={`flex min-w-0 flex-1 flex-col items-center text-center animate-fade-slide ${
        isFirst ? 'pb-4 sm:pb-6' : 'pt-4 sm:pt-7'
      }`}
    >
      {/* Crown */}
      <Crown className={`${crownStyle} mb-1.5`} fill="currentColor" strokeWidth={1.6} aria-hidden="true" />

      {/* Avatar frame + anchored rank badge */}
      <div className="relative">
        <RankAvatar
          entry={entry}
          sizeClass={avatarSize}
          ringClass={ringClass}
          initialsClass={isFirst ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'}
        />
        <span
          className={`absolute -bottom-2.5 left-1/2 flex -translate-x-1/2 items-center justify-center rounded-md px-1.5 font-mono font-extrabold leading-none tabular-nums ${badgeClass}`}
        >
          {rank}
        </span>
      </div>

      {/* Username */}
      <p
        className={`mt-5 w-full truncate px-1 font-display font-bold tracking-tight ${nameClass}`}
        title={entry.displayName}
      >
        {entry.displayName}
      </p>

      {/* Earnings pill */}
      <div
        className={`mt-2 inline-flex items-center justify-center rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums sm:px-3.5 sm:py-1.5 sm:text-sm ${pillClass}`}
      >
        {formatInr(entry.verifiedEarningsInr)}
      </div>

      {/* Subtle floor glow beneath rank 1 */}
      {isFirst && (
        <div
          aria-hidden="true"
          className="mt-2 h-2 w-20 rounded-full bg-[#FBBF24]/25 blur-md sm:w-28"
        />
      )}
    </div>
  );
};

export const LeaderboardPage: React.FC = () => {
  const { currentUser, isVerifiedAdmin, notify } = useApp();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'leaderboard'),
      orderBy('verifiedEarningsInr', 'desc'),
      limit(7)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as LeaderboardEntry), id: d.id }))
          .filter((item) => item.verifiedEarningsInr > 0)
          .sort((a, b) => b.verifiedEarningsInr - a.verifiedEarningsInr)
          .slice(0, 7);
        setEntries(list);
        setLoading(false);
      },
      (err) => {
        console.warn('Leaderboard listener error:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const handleAdminSync = async () => {
    setSyncing(true);
    try {
      const count = await adminSyncAllLeaderboardEntries();
      notify('Leaderboard synced', `Updated rankings from ${count} verified affiliate record(s).`);
    } catch (err) {
      notify('Sync failed', err instanceof Error ? err.message : 'Unable to sync rankings.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3, 7);

  // Visual podium ordering: [Rank 2 (left), Rank 1 (center), Rank 3 (right)]
  const rank1 = top3[0] || null;
  const rank2 = top3[1] || null;
  const rank3 = top3[2] || null;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#090711] pb-20 pt-8 text-slate-100 sm:pt-12">
      {/* Ambient dark gradient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-80 w-[540px] -translate-x-1/2 rounded-full bg-[#7C3AED]/[0.15] blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-24 h-72 w-72 rounded-full bg-[#F59E0B]/[0.08] blur-[110px]"
      />

      <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6">
        {/* Title Row */}
        <div className="mb-6 flex items-center justify-center gap-3 text-center sm:mb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F97316]/25 via-[#EC4899]/20 to-[#7C3AED]/25 ring-1 ring-orange-300/25">
            <BarChart3 className="h-5 w-5 text-[#FB923C]" strokeWidth={2.3} aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Leaderboard
          </h1>
          {isVerifiedAdmin && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleAdminSync()}
              title="Sync verified commissions to leaderboard"
              className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-purple-200 transition-colors hover:bg-white/[0.12] disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">Sync</span>
            </button>
          )}
        </div>

        {/* Single Top 7 Leaderboard Card */}
        <section
          aria-label="Top 7 verified earners"
          className="relative overflow-hidden rounded-[26px] border border-white/[0.08] bg-gradient-to-b from-[#161222]/95 via-[#110F1B]/95 to-[#0D0B14]/95 shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
        >
          {/* Sleek top accent gradient bar */}
          <div
            aria-hidden="true"
            className="h-[3px] w-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#F59E0B]"
          />

          <div className="px-4 pb-6 pt-7 sm:px-8 sm:pb-8 sm:pt-9">
            {/* Heading */}
            <div className="text-center">
              <h2 className="font-display text-xl font-extrabold uppercase tracking-[0.06em] text-white sm:text-2xl">
                Top Earners
              </h2>
              <p className="mt-1.5 bg-gradient-to-r from-[#C084FC] via-[#F472B6] to-[#FB923C] bg-clip-text text-[11px] font-bold uppercase tracking-[0.16em] text-transparent sm:text-xs">
                Verified Affiliate Earnings
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-400">
                Top 7 · Skill Flix Pro
              </p>
            </div>

            {loading ? (
              <div className="py-16 text-center text-sm text-slate-400">
                <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-purple-400/30 border-t-purple-400" />
                Loading verified rankings...
              </div>
            ) : entries.length === 0 ? (
              <div className="py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/20 bg-amber-500/10 text-amber-300">
                  <Trophy className="h-7 w-7" aria-hidden="true" />
                </div>
                <p className="mt-4 font-display text-base font-bold text-white">
                  No Verified Earnings Yet
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
                  Rankings update automatically here as soon as Skill Flix affiliate commissions are verified and approved.
                </p>
              </div>
            ) : (
              <>
                {/* Top 3 Podium (always side-by-side without horizontal scroll) */}
                <div className="mt-7 flex items-end justify-center gap-2 sm:mt-9 sm:gap-5">
                  {rank2 ? (
                    <PodiumSpot entry={rank2} rank={2} />
                  ) : (
                    <div className="min-w-0 flex-1" aria-hidden="true" />
                  )}

                  {rank1 && <PodiumSpot entry={rank1} rank={1} />}

                  {rank3 ? (
                    <PodiumSpot entry={rank3} rank={3} />
                  ) : (
                    <div className="min-w-0 flex-1" aria-hidden="true" />
                  )}
                </div>

                {/* Positions 4–7 Horizontal Ranking Cards */}
                {rest.length > 0 && (
                  <div className="mt-7 space-y-2.5 sm:mt-8 sm:space-y-3">
                    {rest.map((entry, idx) => {
                      const rank = idx + 4;
                      return (
                        <div
                          key={entry.id}
                          style={{ animationDelay: `${(idx + 3) * 60}ms` }}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.035] px-4 py-3 backdrop-blur-md transition-all duration-200 hover:border-purple-300/20 hover:bg-white/[0.06] animate-fade-slide sm:px-5 sm:py-3.5"
                        >
                          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
                            <span className="w-5 shrink-0 text-center font-mono text-sm font-bold text-slate-400 tabular-nums sm:text-base">
                              {rank}
                            </span>
                            <RankAvatar
                              entry={entry}
                              sizeClass="h-10 w-10 shrink-0 sm:h-11 sm:w-11"
                              ringClass="border border-white/15 shadow-sm"
                              initialsClass="text-xs sm:text-sm"
                            />
                            <p className="truncate font-display text-sm font-semibold text-slate-100 sm:text-[15px]">
                              {entry.displayName}
                            </p>
                          </div>

                          <span className="shrink-0 font-mono text-sm font-bold text-emerald-400 tabular-nums sm:text-base">
                            {formatInr(entry.verifiedEarningsInr)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Subtle CTA Footer */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {currentUser ? (
            <Link
              to="/affiliate/dashboard"
              className="inline-flex items-center gap-2 rounded-full border border-indigo-300/30 bg-gradient-to-r from-[#6D28D9] to-[#2563EB] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(99,102,241,0.32)] transition-transform hover:-translate-y-0.5 sm:text-sm"
            >
              View My Earnings
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full border border-indigo-300/30 bg-gradient-to-r from-[#6D28D9] to-[#2563EB] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(99,102,241,0.32)] transition-transform hover:-translate-y-0.5 sm:text-sm"
            >
              Join Skill Flix Free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};
