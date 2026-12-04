import { useId } from 'react';
import type { MediaItem } from '../types/media';
import { resolveMediaAwards } from '../utils/awards';

interface AwardLaurelBadgeProps {
  media: MediaItem;
  className?: string;
}

/**
 * Official Best Film / Series of the Year & Awards golden laurel seal plaque.
 * Rendered exclusively inside movie/series detail views (MediaInfoModal & WatchView).
 */
export function AwardLaurelBadge({ media, className = '' }: AwardLaurelBadgeProps) {
  const uid = useId().replace(/:/g, '');
  const awards = media.awards ?? resolveMediaAwards(media);
  if (!awards) return null;

  const winsUnit = awards.wins === 1 ? 'Win' : 'Wins';
  const winsText = `${awards.wins} ${winsUnit}`;
  const recognitionText = awards.ceremony
    ? `${awards.ceremony} · ${awards.label}`
    : awards.label;

  const goldGradId = `reflix-gold-${uid}`;
  const goldRimId = `reflix-rim-${uid}`;
  const sheenGradId = `reflix-sheen-${uid}`;

  return (
    <div
      data-testid="award-laurel-badge"
      aria-label={`Premiação oficial: ${winsText}, ${recognitionText}`}
      title={`${recognitionText} (${winsText})`}
      className={`group/award relative inline-flex h-16 w-[74px] shrink-0 items-center justify-center sm:h-[68px] sm:w-[80px] ${className}`}
    >
      <svg
        viewBox="0 0 64 56"
        className="h-full w-full drop-shadow-[0_2px_10px_rgba(218,162,52,0.28)] dark:drop-shadow-[0_2px_12px_rgba(244,198,92,0.34)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff3c4" />
            <stop offset="42%" stopColor="#f0bd59" />
            <stop offset="78%" stopColor="#c98829" />
            <stop offset="100%" stopColor="#8d5812" />
          </linearGradient>
          <linearGradient id={goldRimId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9f671a" />
            <stop offset="50%" stopColor="#fce39e" />
            <stop offset="100%" stopColor="#d49635" />
          </linearGradient>
          <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fff6d4" />
            <stop offset="100%" stopColor="#dfa43c" />
          </linearGradient>
        </defs>

        {/* Crown Triad Stars */}
        <path
          d="M32 3.8L32.9 6L35.2 6.2L33.4 7.6L34 9.8L32 8.6L30 9.8L30.6 7.6L28.8 6.2L31.1 6Z"
          fill={`url(#${sheenGradId})`}
        />
        <circle cx="25.2" cy="7.6" r="1.1" fill={`url(#${goldGradId})`} opacity="0.85" />
        <circle cx="38.8" cy="7.6" r="1.1" fill={`url(#${goldGradId})`} opacity="0.85" />

        {/* Left Laurel Stem & Outer/Inner Leaves */}
        <path
          d="M27.2 46.2C15.8 44.2 8.4 36.2 7.4 25.4C6.7 18.2 9.4 11.8 14.8 7.4"
          fill="none"
          stroke={`url(#${goldRimId})`}
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M14.8 7.4C11.7 9.6 11 13.2 13.5 15.1C15.9 13 16.3 9.5 14.8 7.4Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M9.8 14.2C6.5 16.8 6.3 20.6 9.3 22.3C11.6 19.7 11.8 16.3 9.8 14.2Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M7.4 22.4C4.1 25.4 4.7 29.4 8.2 30.3C10 27.5 9.7 24.1 7.4 22.4Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M8.8 31C6.2 34.6 7.7 38.4 11.5 38.4C12.5 35.3 11.3 32.2 8.8 31Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M13.8 38.6C12.3 42.3 14.7 45.2 18.5 44.3C18.5 41.2 16.5 39.1 13.8 38.6Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M20.6 43.6C20.2 46.7 23 48.6 26 46.9C25.2 44.5 22.9 43.4 20.6 43.6Z"
          fill={`url(#${goldGradId})`}
        />
        {/* Inner Left Leaves */}
        <path
          d="M14.8 15.2C16.2 12.6 18.4 12.1 19 14.3C18.3 16.5 16.3 16.9 14.8 15.2Z"
          fill={`url(#${sheenGradId})`}
        />
        <path
          d="M11.8 22.6C13.5 20.1 15.9 19.8 16.3 22.1C15.4 24.1 13.2 24.4 11.8 22.6Z"
          fill={`url(#${sheenGradId})`}
        />
        <path
          d="M12.3 30.7C14.3 28.5 16.6 28.6 16.7 30.9C15.6 32.8 13.5 32.7 12.3 30.7Z"
          fill={`url(#${sheenGradId})`}
        />
        <path
          d="M16.2 38.2C18.3 36.6 20.5 37.2 20.2 39.3C18.8 40.7 17 40.2 16.2 38.2Z"
          fill={`url(#${sheenGradId})`}
        />

        {/* Right Laurel Stem & Outer/Inner Leaves */}
        <path
          d="M36.8 46.2C48.2 44.2 55.6 36.2 56.6 25.4C57.3 18.2 54.6 11.8 49.2 7.4"
          fill="none"
          stroke={`url(#${goldRimId})`}
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M49.2 7.4C52.3 9.6 53 13.2 50.5 15.1C48.1 13 47.7 9.5 49.2 7.4Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M54.2 14.2C57.5 16.8 57.7 20.6 54.7 22.3C52.4 19.7 52.2 16.3 54.2 14.2Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M56.6 22.4C59.9 25.4 59.3 29.4 55.8 30.3C54 27.5 54.3 24.1 56.6 22.4Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M55.2 31C57.8 34.6 56.3 38.4 52.5 38.4C51.5 35.3 52.7 32.2 55.2 31Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M50.2 38.6C51.7 42.3 49.3 45.2 45.5 44.3C45.5 41.2 47.5 39.1 50.2 38.6Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M43.4 43.6C43.8 46.7 41 48.6 38 46.9C38.8 44.5 41.1 43.4 43.4 43.6Z"
          fill={`url(#${goldGradId})`}
        />
        {/* Inner Right Leaves */}
        <path
          d="M49.2 15.2C47.8 12.6 45.6 12.1 45 14.3C45.7 16.5 47.7 16.9 49.2 15.2Z"
          fill={`url(#${sheenGradId})`}
        />
        <path
          d="M52.2 22.6C50.5 20.1 48.1 19.8 47.7 22.1C48.6 24.1 50.8 24.4 52.2 22.6Z"
          fill={`url(#${sheenGradId})`}
        />
        <path
          d="M51.7 30.7C49.7 28.5 47.4 28.6 47.3 30.9C48.4 32.8 50.5 32.7 51.7 30.7Z"
          fill={`url(#${sheenGradId})`}
        />
        <path
          d="M47.8 38.2C45.7 36.6 43.5 37.2 43.8 39.3C45.2 40.7 47 40.2 47.8 38.2Z"
          fill={`url(#${sheenGradId})`}
        />

        {/* Bottom Satin Ribbon Knot */}
        <path d="M27.6 46.2L32 48.1L28.2 51.1L26 49.1Z" fill={`url(#${goldRimId})`} />
        <path d="M36.4 46.2L32 48.1L35.8 51.1L38 49.1Z" fill={`url(#${goldRimId})`} />
        <circle cx="32" cy="48.1" r="1.75" fill="#fff3c4" />
      </svg>

      {/* Centered Embossed Wins Counter Inside Wreath */}
      <div className="pointer-events-none absolute inset-0 flex -translate-y-[2px] flex-col items-center justify-center leading-none">
        <span className="font-display text-[17px] font-extrabold tracking-tight text-[#7a4d09] tabular-nums dark:text-[#fff4d1] dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
          {awards.wins}
        </span>
        <span className="mt-[2px] font-brand text-[7px] font-bold uppercase tracking-[0.16em] text-[#9b6512] dark:text-[#f3ca6b] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
          {winsUnit}
        </span>
      </div>
    </div>
  );
}
