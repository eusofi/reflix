import type { ProfileDataUsageTier, UserProfile } from '../types/media';

export const OWNER_EMAIL = 'sofiasorteios1@gmail.com';
export const OWNER_EMAILS = [
  'pedrogabrielsoarez88@gmail.com',
  'sofiasorteios1@gmail.com',
  'sofiasorteios14@gmail.com',
] as const;

// Synchronized verbatim with firebase-blueprint.json schema boundaries
export const EMAIL_MAX_LENGTH = 160;
export const DISPLAY_NAME_MAX_LENGTH = 80;
export const PLAN_LABEL_MAX_LENGTH = 60;
export const PROFILE_NAME_MAX_LENGTH = 32;
export const AVATAR_ID_MAX_LENGTH = 64;
export const AVATAR_URL_MAX_LENGTH = 500;
export const MAX_PROFILES_PER_ACCOUNT = 5;

export const EMAIL_PATTERN = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;
export const AVATAR_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const OFFICIAL_CHARACTER_AVATAR_URL_PATTERN =
  /^https:\/\/(image\.tmdb\.org\/t\/p\/(w185|w300|w500|original)\/|static\.tvmaze\.com\/uploads\/images\/|static\.wikia\.nocookie\.net\/[a-zA-Z0-9_\-]+\/images\/|s4\.anilist\.co\/file\/anilistcdn\/character\/)[a-zA-Z0-9_./%\-?=&~]+$/;
export const TMDB_AVATAR_URL_PATTERN = OFFICIAL_CHARACTER_AVATAR_URL_PATTERN;
export const PROFILE_PIN_PATTERN = /^[0-9]{4}$/;
export const PIN_HASH_PATTERN = /^[a-f0-9]{64}$/;
export const LANGUAGE_CODE_PATTERN = /^[a-z]{2}(-[A-Z]{2})?$/;
export const SUBTITLE_CODE_PATTERN = /^(off|[a-z]{2}(-[A-Z]{2})?)$/;

export function normalizeEmail(raw: string | null | undefined): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmailAddress(raw: string | null | undefined): boolean {
  const clean = normalizeEmail(raw);
  return (
    clean.length >= 5 &&
    clean.length <= EMAIL_MAX_LENGTH &&
    EMAIL_PATTERN.test(clean)
  );
}

export function isOwnerAccount(
  email: string | null | undefined,
  emailVerified: boolean | null | undefined,
  providerIds: readonly string[] = []
): boolean {
  const clean = normalizeEmail(email);
  const isConfiguredOwner = (OWNER_EMAILS as readonly string[]).includes(clean);
  const isGoogleAuthenticated = providerIds.includes('google.com');

  // Google OAuth verifies the email with Google; do not reject the configured
  // owner solely because Firebase's emailVerified flag is stale or inconsistent.
  return isConfiguredOwner && (emailVerified === true || isGoogleAuthenticated);
}

export function sanitizeProfileName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, PROFILE_NAME_MAX_LENGTH);
}

export function sanitizeDisplayName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, DISPLAY_NAME_MAX_LENGTH);
}

export function sanitizePlanLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, PLAN_LABEL_MAX_LENGTH);
}

export function isVipAccount(input: {
  isOwner: boolean;
  vipRecordActive: boolean;
}): boolean {
  return Boolean(input.isOwner || input.vipRecordActive);
}

export function isValidAvatarId(avatarId: string): boolean {
  return (
    typeof avatarId === 'string' &&
    avatarId.length >= 1 &&
    avatarId.length <= AVATAR_ID_MAX_LENGTH &&
    AVATAR_ID_PATTERN.test(avatarId)
  );
}

export function isValidCharacterAvatarUrl(
  url: string | null | undefined
): url is string {
  return (
    typeof url === 'string' &&
    url.length >= 30 &&
    url.length <= AVATAR_URL_MAX_LENGTH &&
    OFFICIAL_CHARACTER_AVATAR_URL_PATTERN.test(url)
  );
}

export const isValidTmdbAvatarUrl = isValidCharacterAvatarUrl;

export function isValidProfilePin(pin: string): boolean {
  return typeof pin === 'string' && PROFILE_PIN_PATTERN.test(pin);
}

export async function hashProfilePin(
  pin: string,
  salt = 'reflix-pin-v1'
): Promise<string> {
  if (!isValidProfilePin(pin)) {
    throw new Error('O PIN do perfil deve ter exatamente 4 dígitos numéricos.');
  }
  const encoded = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyProfilePin(
  pin: string,
  expectedHash: string | null | undefined,
  salt = 'reflix-pin-v1'
): Promise<boolean> {
  if (!isValidProfilePin(pin) || !expectedHash || !PIN_HASH_PATTERN.test(expectedHash)) {
    return false;
  }
  const actual = await hashProfilePin(pin, salt);
  return actual === expectedHash;
}

export interface ResolvedProfileSettings {
  isLocked: boolean;
  pinHash: string | null;
  displayLanguage: string;
  subtitleLanguage: string;
  autoplayNextEpisode: boolean;
  autoplayPreviews: boolean;
  autoSkipIntro: boolean;
  dataUsage: ProfileDataUsageTier;
}

export const DEFAULT_PROFILE_SETTINGS: ResolvedProfileSettings = {
  isLocked: false,
  pinHash: null,
  displayLanguage: 'pt-BR',
  subtitleLanguage: 'pt-BR',
  autoplayNextEpisode: true,
  autoplayPreviews: true,
  autoSkipIntro: false,
  dataUsage: 'high',
};

export function resolveProfileSettings(
  profile: Partial<UserProfile> | null | undefined
): ResolvedProfileSettings {
  const displayLanguage =
    typeof profile?.displayLanguage === 'string' &&
    LANGUAGE_CODE_PATTERN.test(profile.displayLanguage)
      ? profile.displayLanguage
      : DEFAULT_PROFILE_SETTINGS.displayLanguage;

  const subtitleLanguage =
    typeof profile?.subtitleLanguage === 'string' &&
    SUBTITLE_CODE_PATTERN.test(profile.subtitleLanguage)
      ? profile.subtitleLanguage
      : DEFAULT_PROFILE_SETTINGS.subtitleLanguage;

  const dataUsage: ProfileDataUsageTier =
    profile?.dataUsage === 'low' ||
    profile?.dataUsage === 'medium' ||
    profile?.dataUsage === 'high'
      ? profile.dataUsage
      : DEFAULT_PROFILE_SETTINGS.dataUsage;

  const pinHash =
    typeof profile?.pinHash === 'string' && PIN_HASH_PATTERN.test(profile.pinHash)
      ? profile.pinHash
      : null;

  return {
    isLocked: Boolean(profile?.isLocked && pinHash),
    pinHash,
    displayLanguage,
    subtitleLanguage,
    autoplayNextEpisode: profile?.autoplayNextEpisode ?? true,
    autoplayPreviews: profile?.autoplayPreviews ?? true,
    autoSkipIntro: profile?.autoSkipIntro ?? false,
    dataUsage,
  };
}

export function sanitizeProfileDocId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
  return clean || `profile_${Date.now()}`;
}

export function getScopedStorageKey(
  baseKey: string,
  uid: string,
  profileId?: string
): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '');
  if (!profileId) {
    return `reflix:u:${safeUid}:${baseKey}`;
  }
  const safeProfile = profileId.replace(/[^a-zA-Z0-9_\-]/g, '');
  return `reflix:u:${safeUid}:p:${safeProfile}:${baseKey}`;
}
