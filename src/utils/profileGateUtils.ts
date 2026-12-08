import type { MediaItem } from '../types/media';
import { upgradeTmdbBackdropToOriginal } from './trailerStream';

export const PROFILE_PIN_LENGTH = 4;

export interface PinCellState {
  index: number;
  filled: boolean;
  isActive: boolean;
  hasError: boolean;
}

export function sanitizePinDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, PROFILE_PIN_LENGTH);
}

export function getPinCellStates(
  pinValue: string,
  options: { focused?: boolean; hasError?: boolean } = {}
): PinCellState[] {
  const clean = sanitizePinDigits(pinValue);
  const focused = options.focused ?? true;
  const hasError = Boolean(options.hasError);
  const activeIdx =
    clean.length >= PROFILE_PIN_LENGTH ? PROFILE_PIN_LENGTH - 1 : clean.length;

  return Array.from({ length: PROFILE_PIN_LENGTH }, (_, index) => ({
    index,
    filled: index < clean.length,
    isActive: focused && index === activeIdx,
    hasError,
  }));
}

export function shouldTriggerPinCompletionAnimation(
  previousPin: string,
  nextPin: string
): boolean {
  const prevClean = sanitizePinDigits(previousPin);
  const nextClean = sanitizePinDigits(nextPin);
  return (
    prevClean.length < PROFILE_PIN_LENGTH &&
    nextClean.length === PROFILE_PIN_LENGTH
  );
}

export function collectUniqueGateBackdrops(
  items: readonly Pick<MediaItem, 'backdropUrl'>[],
  limit = 12
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of items) {
    const raw = item?.backdropUrl;
    if (!raw || typeof raw !== 'string') continue;
    const upgraded = upgradeTmdbBackdropToOriginal(raw) || raw;
    if (!upgraded || seen.has(upgraded)) continue;
    seen.add(upgraded);
    out.push(upgraded);
    if (out.length >= limit) break;
  }

  return out;
}

export function nextCarouselIndex(current: number, total: number): number {
  if (!Number.isFinite(total) || total <= 1) return 0;
  const normalized = Number.isFinite(current) ? Math.floor(current) : 0;
  return ((normalized + 1) % total + total) % total;
}

export function shouldShowProfileLockBadge(
  view: 'grid' | 'pin-prompt',
  isLocked: boolean
): boolean {
  if (view !== 'pin-prompt') return false;
  return Boolean(isLocked);
}

