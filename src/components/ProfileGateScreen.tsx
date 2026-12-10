import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CLASSIC_AVATARS,
  DEFAULT_AVATAR_ID,
  FRANCHISE_AVATAR_GROUPS,
  PROFILE_AVATARS,
} from '../data/profileAvatars';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import type { ProfileDataUsageTier, UserProfile } from '../types/media';
import {
  MAX_PROFILES_PER_ACCOUNT,
  PROFILE_NAME_MAX_LENGTH,
  hashProfilePin,
  isValidAvatarId,
  isValidProfilePin,
  isValidTmdbAvatarUrl,
  resolveProfileSettings,
  sanitizeProfileName,
  verifyProfilePin,
} from '../utils/accessControl';
import {
  PROTECTED_CONTAINER_PROPS,
  PROTECTED_IMAGE_PROPS,
  PROTECTED_MEDIA_STYLE,
} from '../utils/imageProtection';
import {
  PROFILE_PIN_LENGTH,
  getPinCellStates,
  nextCarouselIndex,
  sanitizePinDigits,
  shouldShowProfileLockBadge,
  shouldTriggerPinCompletionAnimation,
} from '../utils/profileGateUtils';
import { ProfileAvatarVisual } from './ProfileAvatarVisual';
import { ProtectedBrandLogo } from './ProtectedBrandLogo';
import { PWAInstallButton } from './PWAInstallPrompt';

export interface SaveProfilePayload {
  id?: string;
  name: string;
  avatarId: string;
  avatarUrl: string | null;
  isKids: boolean;
  isLocked: boolean;
  pinHash: string | null;
  displayLanguage: string;
  subtitleLanguage: string;
  autoplayNextEpisode: boolean;
  autoplayPreviews: boolean;
  autoSkipIntro: boolean;
  dataUsage: ProfileDataUsageTier;
}

interface TmdbAvatarGroup {
  id: string;
  title: string;
  avatars: {
    id: string;
    label: string;
    character: string;
    imageUrl: string;
    fit?: 'cover' | 'contain';
  }[];
}

interface ProfileGateScreenProps {
  profiles: UserProfile[];
  loadingProfiles: boolean;
  initialManageMode?: boolean;
  backdropUrl?: string | null;
  backdropUrls?: string[];
  userEmail: string;
  isOwner: boolean;
  onSelectProfile: (profile: UserProfile) => void;
  onSaveProfile: (input: SaveProfilePayload) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onOpenOwnerUsers: () => void;
  onSignOut: () => void;
}

function getLanguageDisplayLabel(code: string): string {
  if (code === 'off') return 'Desativadas';
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.code === code)?.label ?? code
  );
}

const DATA_USAGE_OPTIONS: {
  value: ProfileDataUsageTier;
  title: string;
  description: string;
}[] = [
  {
    value: 'low',
    title: 'Baixo',
    description: 'Qualidade básica de vídeo e áudio, até 0,3 GB por hora.',
  },
  {
    value: 'medium',
    title: 'Médio',
    description: 'Qualidade padrão de vídeo e áudio, até 0,7 GB por hora.',
  },
  {
    value: 'high',
    title: 'Alto',
    description:
      'Melhor qualidade de vídeo e áudio, até 3 GB por hora em HD e 7 GB por hora em Ultra HD.',
  },
];

function ProfileToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`apple-glass-interactive relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border focus-visible:outline-2 focus-visible:outline-white ${
        checked
          ? 'border-[#e50914] bg-[#e50914]'
          : 'border-white/15 bg-white/15'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function ProfileGateScreen({
  profiles,
  loadingProfiles,
  initialManageMode = false,
  backdropUrl,
  backdropUrls,
  userEmail,
  isOwner,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
  onOpenOwnerUsers,
  onSignOut,
}: ProfileGateScreenProps) {
  const [isManaging, setIsManaging] = useState<boolean>(initialManageMode);
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editorView, setEditorView] = useState<'manage' | 'avatar'>('manage');
  const [editingProfile, setEditingProfile] = useState<UserProfile | null>(null);

  // Sharp backdrop carousel state
  const carouselBackdrops = useMemo(() => {
    const list = (backdropUrls ?? []).filter((url): url is string => Boolean(url));
    if (list.length > 0) return list;
    return backdropUrl ? [backdropUrl] : [];
  }, [backdropUrls, backdropUrl]);

  const [carouselIndex, setCarouselIndex] = useState<number>(0);

  useEffect(() => {
    setCarouselIndex(0);
  }, [carouselBackdrops.length]);

  useEffect(() => {
    if (carouselBackdrops.length <= 1) return;
    const timer = window.setInterval(() => {
      setCarouselIndex((prev) => nextCarouselIndex(prev, carouselBackdrops.length));
    }, 6500);
    return () => window.clearInterval(timer);
  }, [carouselBackdrops.length]);

  const activeBackdropUrl = carouselBackdrops[carouselIndex] ?? null;

  // Manage Profile form state
  const [nameInput, setNameInput] = useState<string>('');
  const [avatarId, setAvatarId] = useState<string>(DEFAULT_AVATAR_ID);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isKids, setIsKids] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [existingPinHash, setExistingPinHash] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [displayLanguage, setDisplayLanguage] = useState<string>('pt-BR');
  const [subtitleLanguage, setSubtitleLanguage] = useState<string>('pt-BR');
  const [autoplayNextEpisode, setAutoplayNextEpisode] = useState<boolean>(true);
  const [autoplayPreviews, setAutoplayPreviews] = useState<boolean>(true);
  const [autoSkipIntro, setAutoSkipIntro] = useState<boolean>(false);
  const [dataUsage, setDataUsage] = useState<ProfileDataUsageTier>('high');

  // Turn on Profile Lock / Change PIN segmented modal state
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);
  const [modalPinValue, setModalPinValue] = useState<string>('');
  const [modalPinFocused, setModalPinFocused] = useState<boolean>(true);
  const modalPinInputRef = useRef<HTMLInputElement>(null);

  const [languagePickerKind, setLanguagePickerKind] = useState<
    'display' | 'subtitle' | null
  >(null);

  // Avatar gallery search state
  const [tmdbSearchOpen, setTmdbSearchOpen] = useState<boolean>(false);
  const [tmdbSearchQuery, setTmdbSearchQuery] = useState<string>('');
  const [searchGroups, setSearchGroups] = useState<TmdbAvatarGroup[]>([]);
  const [searchingTmdb, setSearchingTmdb] = useState<boolean>(false);

  // Fullscreen Enter PIN prompt state when selecting a locked profile
  const [pinPromptProfile, setPinPromptProfile] = useState<UserProfile | null>(
    null
  );
  const [unlockPinValue, setUnlockPinValue] = useState<string>('');
  const [unlockPinFocused, setUnlockPinFocused] = useState<boolean>(true);
  const [unlockPinError, setUnlockPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState<boolean>(false);
  const [pinBorderComplete, setPinBorderComplete] = useState<boolean>(false);
  const [pinShakeKey, setPinShakeKey] = useState<number>(0);
  const unlockPinInputRef = useRef<HTMLInputElement>(null);
  const pinVerifyTimerRef = useRef<number | null>(null);

  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (pinVerifyTimerRef.current !== null) {
        window.clearTimeout(pinVerifyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (pinPromptProfile) {
      const t = window.setTimeout(() => {
        unlockPinInputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(t);
    }
  }, [pinPromptProfile]);

  useEffect(() => {
    if (pinModalOpen) {
      const t = window.setTimeout(() => {
        modalPinInputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(t);
    }
  }, [pinModalOpen]);

  const openCreateEditor = () => {
    setEditingProfile(null);
    setNameInput('');
    setAvatarId(
      PROFILE_AVATARS[profiles.length % PROFILE_AVATARS.length]?.id ??
        DEFAULT_AVATAR_ID
    );
    setAvatarUrl(null);
    setIsKids(false);
    setIsLocked(false);
    setExistingPinHash(null);
    setPinInput('');
    setPinModalOpen(false);
    setModalPinValue('');
    setDisplayLanguage('pt-BR');
    setSubtitleLanguage('pt-BR');
    setAutoplayNextEpisode(true);
    setAutoplayPreviews(true);
    setAutoSkipIntro(false);
    setDataUsage('high');
    setLanguagePickerKind(null);
    setTmdbSearchOpen(false);
    setTmdbSearchQuery('');
    setSearchGroups([]);
    setFormError(null);
    setEditorView('manage');
    setEditorOpen(true);
  };

  const openEditEditor = (profile: UserProfile) => {
    const resolved = resolveProfileSettings(profile);
    setEditingProfile(profile);
    setNameInput(profile.name);
    setAvatarId(profile.avatarId);
    setAvatarUrl(profile.avatarUrl ?? null);
    setIsKids(profile.isKids);
    setIsLocked(resolved.isLocked);
    setExistingPinHash(resolved.pinHash);
    setPinInput('');
    setPinModalOpen(false);
    setModalPinValue('');
    setDisplayLanguage(resolved.displayLanguage);
    setSubtitleLanguage(resolved.subtitleLanguage);
    setAutoplayNextEpisode(resolved.autoplayNextEpisode);
    setAutoplayPreviews(resolved.autoplayPreviews);
    setAutoSkipIntro(resolved.autoSkipIntro);
    setDataUsage(resolved.dataUsage);
    setLanguagePickerKind(null);
    setTmdbSearchOpen(false);
    setTmdbSearchQuery('');
    setSearchGroups([]);
    setFormError(null);
    setEditorView('manage');
    setEditorOpen(true);
  };

  const handleToggleLock = (nextLocked: boolean) => {
    setFormError(null);
    if (nextLocked) {
      setIsLocked(true);
      if (!existingPinHash && pinInput.length < PROFILE_PIN_LENGTH) {
        setModalPinValue('');
        setModalPinFocused(true);
        setPinModalOpen(true);
      }
    } else {
      setIsLocked(false);
      setPinModalOpen(false);
      setModalPinValue('');
      setPinInput('');
    }
  };

  const handleClosePinSetupModal = () => {
    setPinModalOpen(false);
    setModalPinValue('');
    if (!existingPinHash && !isValidProfilePin(pinInput)) {
      setIsLocked(false);
    }
  };

  const handleSavePinSetupModal = (event: FormEvent) => {
    event.preventDefault();
    const clean = sanitizePinDigits(modalPinValue);
    if (!isValidProfilePin(clean)) return;
    setPinInput(clean);
    setIsLocked(true);
    setPinModalOpen(false);
    setModalPinValue('');
    setFormError(null);
  };

  const handleTmdbCharacterSearch = async (event: FormEvent) => {
    event.preventDefault();
    const clean = tmdbSearchQuery.trim();
    if (!clean) return;
    setSearchingTmdb(true);
    try {
      const res = await fetch(
        `/api/tmdb/character-avatars?query=${encodeURIComponent(clean)}&lang=${encodeURIComponent(displayLanguage)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { groups?: TmdbAvatarGroup[] };
        setSearchGroups(data.groups ?? []);
      }
    } catch {
      setSearchGroups([]);
    } finally {
      setSearchingTmdb(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanName = sanitizeProfileName(nameInput);
    if (!cleanName) {
      setFormError('Digite um nome para o perfil.');
      return;
    }

    let finalPinHash: string | null = null;
    if (isLocked) {
      if (pinInput.length > 0) {
        if (!isValidProfilePin(pinInput)) {
          setFormError('O PIN de bloqueio precisa ter exatamente 4 números.');
          return;
        }
        finalPinHash = await hashProfilePin(pinInput);
      } else if (existingPinHash) {
        finalPinHash = existingPinHash;
      } else {
        setModalPinValue('');
        setPinModalOpen(true);
        setFormError('Defina um PIN de 4 dígitos para bloquear o perfil.');
        return;
      }
    }

    const cleanAvatar = isValidAvatarId(avatarId) ? avatarId : DEFAULT_AVATAR_ID;
    const cleanAvatarUrl = isValidTmdbAvatarUrl(avatarUrl) ? avatarUrl : null;

    setSaving(true);
    setFormError(null);
    try {
      await onSaveProfile({
        id: editingProfile?.id,
        name: cleanName,
        avatarId: cleanAvatar,
        avatarUrl: cleanAvatarUrl,
        isKids,
        isLocked,
        pinHash: finalPinHash,
        displayLanguage,
        subtitleLanguage,
        autoplayNextEpisode,
        autoplayPreviews,
        autoSkipIntro,
        dataUsage,
      });
      setEditorOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao salvar perfil.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingProfile || profiles.length <= 1) return;
    setDeleting(true);
    setFormError(null);
    try {
      await onDeleteProfile(editingProfile.id);
      setEditorOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao excluir perfil.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleProfileClick = (profile: UserProfile) => {
    if (isManaging) {
      openEditEditor(profile);
      return;
    }
    const resolved = resolveProfileSettings(profile);
    if (resolved.isLocked && resolved.pinHash) {
      if (pinVerifyTimerRef.current !== null) {
        window.clearTimeout(pinVerifyTimerRef.current);
        pinVerifyTimerRef.current = null;
      }
      setPinPromptProfile(profile);
      setUnlockPinValue('');
      setUnlockPinError(null);
      setPinBorderComplete(false);
      setVerifyingPin(false);
      setUnlockPinFocused(true);
      return;
    }
    onSelectProfile(profile);
  };

  const executeUnlockVerification = async (
    targetProfile: UserProfile,
    pinDigits: string
  ) => {
    setVerifyingPin(true);
    setUnlockPinError(null);
    try {
      const ok = await verifyProfilePin(pinDigits, targetProfile.pinHash);
      if (ok) {
        setPinPromptProfile(null);
        setUnlockPinValue('');
        setPinBorderComplete(false);
        onSelectProfile(targetProfile);
      } else {
        setUnlockPinError('PIN incorreto. Tente novamente.');
        setPinShakeKey((k) => k + 1);
        setPinBorderComplete(false);
        setUnlockPinValue('');
        window.setTimeout(() => {
          unlockPinInputRef.current?.focus();
        }, 40);
      }
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleUnlockPinInputChange = (raw: string) => {
    if (!pinPromptProfile || verifyingPin) return;
    const nextPin = sanitizePinDigits(raw);
    const shouldAnimateBorder = shouldTriggerPinCompletionAnimation(
      unlockPinValue,
      nextPin
    );
    setUnlockPinValue(nextPin);
    if (unlockPinError) setUnlockPinError(null);

    if (shouldAnimateBorder) {
      setPinBorderComplete(true);
      const lockedProfile = pinPromptProfile;
      if (pinVerifyTimerRef.current !== null) {
        window.clearTimeout(pinVerifyTimerRef.current);
      }
      pinVerifyTimerRef.current = window.setTimeout(() => {
        pinVerifyTimerRef.current = null;
        void executeUnlockVerification(lockedProfile, nextPin);
      }, 420);
    } else if (nextPin.length < PROFILE_PIN_LENGTH && pinBorderComplete) {
      setPinBorderComplete(false);
    }
  };

  const handleExitPinPrompt = () => {
    if (pinVerifyTimerRef.current !== null) {
      window.clearTimeout(pinVerifyTimerRef.current);
      pinVerifyTimerRef.current = null;
    }
    setPinPromptProfile(null);
    setUnlockPinValue('');
    setUnlockPinError(null);
    setPinBorderComplete(false);
    setVerifyingPin(false);
  };

  const canAddMore = profiles.length < MAX_PROFILES_PER_ACCOUNT;
  const hasActiveSearchResults = tmdbSearchOpen && searchGroups.length > 0;
  const unlockCells = getPinCellStates(unlockPinValue, {
    focused: unlockPinFocused,
    hasError: Boolean(unlockPinError),
  });
  const setupCells = getPinCellStates(modalPinValue, {
    focused: modalPinFocused,
  });

  return (
    <div
      data-testid="profile-gate-screen"
      className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#07080c] text-[#f5f5f7]"
    >
      {/* Sharp Rotating Movie & Series Backdrop Carousel */}
      {!editorOpen && (
        <div
          {...PROTECTED_CONTAINER_PROPS}
          aria-hidden="true"
          data-testid="profile-gate-backdrop-carousel"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <AnimatePresence mode="sync">
            {activeBackdropUrl && (
              <motion.div
                key={activeBackdropUrl}
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 0.72, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-0 select-none"
              >
                <img
                  {...PROTECTED_IMAGE_PROPS}
                  src={activeBackdropUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pointer-events-none h-full w-full select-none object-cover object-center"
                />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_44%,rgba(7,8,12,0.18)_0%,rgba(7,8,12,0.72)_100%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07080c] via-[#07080c]/28 via-[26%] to-[#07080c]/92" />
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#07080c] via-[#07080c]/75 to-transparent sm:h-44" />
        </div>
      )}

      {/* Top bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          {editorOpen ? (
            <button
              type="button"
              onClick={() => {
                if (editorView === 'avatar') {
                  setEditorView('manage');
                } else {
                  setEditorOpen(false);
                }
              }}
              aria-label="Voltar"
              className="apple-glass-interactive inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3.5 text-xs font-medium text-white backdrop-blur-md hover:bg-white/15"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar</span>
            </button>
          ) : pinPromptProfile ? (
            <button
              type="button"
              data-testid="pin-prompt-back-btn"
              onClick={handleExitPinPrompt}
              aria-label="Voltar para perfis"
              className="apple-glass-interactive inline-flex h-9 items-center gap-2 rounded-full border border-white/20 bg-black/45 px-3.5 text-xs font-medium text-white backdrop-blur-md hover:bg-white/15"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar</span>
            </button>
          ) : (
            <div
              {...PROTECTED_CONTAINER_PROPS}
              className="flex select-none items-center gap-2"
            >
              <ProtectedBrandLogo
                surface="dark"
                className="h-8 w-8 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] sm:h-9 sm:w-9"
              />
              <span className="font-brand text-lg font-bold tracking-[0.09em] text-white sm:text-xl">
                REFLIX
              </span>
            </div>
          )}
        </div>

        {!pinPromptProfile && (
          <div className="flex flex-wrap items-center gap-2">
            {!editorOpen && <PWAInstallButton variant="pill" />}
            {isOwner && !editorOpen && (
              <button
                type="button"
                onClick={onOpenOwnerUsers}
                className="apple-glass-interactive inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 bg-black/45 px-3.5 text-xs font-medium text-white backdrop-blur-md hover:bg-white/15"
              >
                <Shield className="h-3.5 w-3.5 text-[#70b5ff]" aria-hidden="true" />
                <span>Usuários autorizados</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              title={`Sair (${userEmail})`}
              className="apple-glass-interactive inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-black/45 px-3.5 text-xs font-medium text-[#d1d1d6] backdrop-blur-md hover:bg-white/15 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      {!editorOpen && pinPromptProfile ? (
        /* Fullscreen Enter PIN Prompt View */
        <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 pb-12 pt-4">
          <motion.div
            key={pinPromptProfile.id}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="flex w-full flex-col items-center text-center"
          >
            {/* Rounded-square avatar frame with smooth animated white SVG perimeter border & circular lock badge */}
            <div className="relative h-28 w-28 sm:h-32 sm:w-32">
              <div className="h-full w-full overflow-hidden rounded-[24px] bg-black/35 p-2.5 shadow-[0_18px_44px_rgba(0,0,0,0.65)] backdrop-blur-md">
                <div className="h-full w-full overflow-hidden rounded-full">
                  <ProfileAvatarVisual
                    avatarId={pinPromptProfile.avatarId}
                    avatarUrl={pinPromptProfile.avatarUrl}
                    name={pinPromptProfile.name}
                    isKids={pinPromptProfile.isKids}
                  />
                </div>
              </div>

              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              >
                <rect
                  x="2"
                  y="2"
                  width="116"
                  height="116"
                  rx="24"
                  ry="24"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="2.5"
                />
                <motion.rect
                  data-testid="pin-avatar-border-anim"
                  x="2"
                  y="2"
                  width="116"
                  height="116"
                  rx="24"
                  ry="24"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  initial={false}
                  animate={{
                    pathLength: pinBorderComplete ? 1 : 0,
                    opacity: pinBorderComplete ? 1 : 0,
                  }}
                  transition={{
                    pathLength: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
                    opacity: { duration: 0.14 },
                  }}
                  style={{
                    filter: 'drop-shadow(0 0 8px rgba(255,255,255,0.48))',
                  }}
                />
              </svg>

              {shouldShowProfileLockBadge('pin-prompt', true) && (
                <span
                  aria-label="Perfil bloqueado"
                  className="absolute -bottom-1.5 -right-1.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-[#0d0e12] text-white shadow-lg"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>

            <p className="mt-4 text-base font-medium text-white/95">
              {pinPromptProfile.name}
            </p>

            <h1
              className="mt-4 font-display text-2xl font-bold tracking-tight text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.7)] sm:text-[32px]"
              style={{ textWrap: 'balance' }}
            >
              Digite seu PIN para acessar este perfil.
            </h1>

            <p className="mt-2.5 text-sm text-white/55">
              O bloqueio de perfil está ativado.
            </p>

            {/* Interactive 4-box PIN input */}
            <div
              key={pinShakeKey}
              onClick={() => unlockPinInputRef.current?.focus()}
              className={`relative mt-8 cursor-text ${
                pinShakeKey > 0 ? 'animate-pin-shake' : ''
              }`}
            >
              <input
                ref={unlockPinInputRef}
                data-testid="pin-unlock-hidden-input"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                autoFocus
                maxLength={PROFILE_PIN_LENGTH}
                aria-label={`Digite o PIN de 4 dígitos para ${pinPromptProfile.name}`}
                value={unlockPinValue}
                onFocus={() => setUnlockPinFocused(true)}
                onBlur={() => setUnlockPinFocused(false)}
                onChange={(e) => handleUnlockPinInputChange(e.target.value)}
                className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
              />

              <div className="flex items-center justify-center gap-3 sm:gap-3.5">
                {unlockCells.map((cell) => (
                  <div
                    key={cell.index}
                    data-testid={`pin-unlock-cell-${cell.index}`}
                    aria-hidden="true"
                    className={`relative flex h-[68px] w-[58px] items-center justify-center rounded-2xl backdrop-blur-md transition-all duration-200 sm:h-[76px] sm:w-[66px] ${
                      cell.hasError
                        ? 'border-2 border-red-500/85 bg-red-500/12'
                        : cell.isActive
                          ? 'border-2 border-white bg-black/55 shadow-[0_0_0_3px_rgba(255,255,255,0.08)]'
                          : 'border border-white/20 bg-black/45'
                    }`}
                  >
                    {cell.filled ? (
                      <motion.span
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                        className="h-3 w-3 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]"
                      />
                    ) : (
                      cell.isActive && (
                        <span className="absolute bottom-3.5 h-[2px] w-5 rounded-full bg-white/55" />
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>

            {unlockPinError && (
              <p
                role="alert"
                data-testid="pin-unlock-error"
                className="mt-4 text-xs font-medium text-red-400"
              >
                {unlockPinError}
              </p>
            )}

            {verifyingPin && (
              <p className="mt-4 inline-flex items-center gap-2 text-xs text-white/70">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Verificando PIN...</span>
              </p>
            )}
          </motion.div>
        </main>
      ) : !editorOpen ? (
        /* Select / Manage Profiles Rounded-Square Grid */
        <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-5 py-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="flex w-full flex-col items-center text-center"
          >
            <h1
              className="font-display text-3xl font-semibold tracking-tight text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.65)] sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              {isManaging ? 'Gerenciar perfis' : 'Quem está assistindo?'}
            </h1>

            {loadingProfiles ? (
              <div className="mt-12 flex flex-col items-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-white/80" />
                <span className="text-xs text-white/70">Carregando perfis...</span>
              </div>
            ) : (
              <div className="mt-10 flex flex-wrap items-start justify-center gap-6 sm:gap-8">
                {profiles.map((profile) => (
                  <button
                    key={profile.id}
                    type="button"
                    data-testid={`profile-tile-${profile.id}`}
                    onClick={() => handleProfileClick(profile)}
                    aria-label={
                      isManaging
                        ? `Editar perfil ${profile.name}`
                        : `Entrar no perfil ${profile.name}`
                    }
                    className="apple-glass-card group flex flex-col items-center gap-3 focus-visible:outline-none"
                  >
                    <div className="relative h-28 w-28 sm:h-32 sm:w-32">
                      <div
                        className={`relative h-full w-full overflow-hidden rounded-[22px] border bg-black/30 p-2.5 shadow-[0_16px_38px_rgba(0,0,0,0.58)] backdrop-blur-md transition-all duration-200 ${
                          isManaging
                            ? 'border-white/55 group-hover:border-white'
                            : 'border-white/25 group-hover:border-white/90 group-focus-visible:border-[#e50914]'
                        }`}
                      >
                        <div className="h-full w-full overflow-hidden rounded-full">
                          <ProfileAvatarVisual
                            avatarId={profile.avatarId}
                            avatarUrl={profile.avatarUrl}
                            name={profile.name}
                            isKids={profile.isKids}
                          />
                        </div>

                        {isManaging && (
                          <div className="absolute inset-0 flex items-center justify-center rounded-[22px] bg-black/45 backdrop-blur-[1px] transition-colors group-hover:bg-black/55">
                            <Pencil
                              className="h-7 w-7 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
                              aria-hidden="true"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <span className="max-w-[136px] truncate text-sm font-medium text-[#d1d1d6] transition-colors group-hover:text-white sm:text-base">
                      {profile.name}
                    </span>
                  </button>
                ))}

                {canAddMore && (
                  <button
                    type="button"
                    onClick={openCreateEditor}
                    aria-label="Adicionar perfil"
                    className="apple-glass-card group flex flex-col items-center gap-3 focus-visible:outline-none"
                  >
                    <div className="flex h-28 w-28 items-center justify-center rounded-[22px] border border-white/20 bg-black/30 text-white/75 shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-200 group-hover:border-white/60 group-hover:bg-white/[0.1] group-hover:text-white group-focus-visible:border-[#e50914] sm:h-32 sm:w-32">
                      <Plus className="h-9 w-9 stroke-[1.5]" aria-hidden="true" />
                    </div>
                    <span className="text-sm font-medium text-[#98989d] transition-colors group-hover:text-white sm:text-base">
                      Adicionar perfil
                    </span>
                  </button>
                )}
              </div>
            )}

            {!loadingProfiles && (
              <button
                type="button"
                data-testid="toggle-manage-profiles-btn"
                onClick={() => setIsManaging((prev) => !prev)}
                className="apple-glass-interactive mt-12 inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/40 bg-black/40 px-7 text-sm font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-md hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
              >
                {isManaging ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Concluído</span>
                  </>
                ) : (
                  <>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gerenciar perfis</span>
                  </>
                )}
              </button>
            )}
          </motion.div>
        </main>
      ) : editorView === 'manage' ? (
        /* Fullscreen Manage Profile Editor */
        <main className="relative z-10 mx-auto w-full max-w-lg flex-1 px-4 pb-12 pt-2 sm:px-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <h1 className="text-center font-display text-2xl font-bold tracking-tight text-white">
              {editingProfile ? 'Gerenciar Perfil' : 'Novo Perfil'}
            </h1>

            {/* Centered Rounded-Square Avatar with Floating Pencil Edit Button */}
            <div className="flex justify-center">
              <div className="relative">
                <div className="h-28 w-28 overflow-hidden rounded-[24px] border-2 border-white/25 bg-black/35 p-2 shadow-[0_14px_38px_rgba(0,0,0,0.65)] sm:h-32 sm:w-32">
                  <div className="h-full w-full overflow-hidden rounded-full">
                    <ProfileAvatarVisual
                      avatarId={avatarId}
                      avatarUrl={avatarUrl}
                      name={nameInput || 'Perfil'}
                      isKids={isKids}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditorView('avatar')}
                  aria-label="Escolher um avatar"
                  className="apple-glass-interactive absolute -bottom-1.5 -right-1.5 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#14151b]/95 text-white shadow-lg hover:bg-[#1e2029]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Profile Name Input */}
            <div>
              <label
                htmlFor="profile-name-input"
                className="mb-2 block text-xs font-semibold text-[#e5e7eb]"
              >
                Nome do Perfil
              </label>
              <div className="relative flex items-center">
                <input
                  id="profile-name-input"
                  type="text"
                  maxLength={PROFILE_NAME_MAX_LENGTH}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Digite o nome do perfil"
                  className="h-12 w-full rounded-xl border border-white/[0.12] bg-[#14151b]/90 pl-4 pr-11 text-sm font-medium text-white placeholder-[#71717a] focus:border-white/40 focus:outline-none"
                />
                {nameInput.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setNameInput('')}
                    aria-label="Limpar nome do perfil"
                    className="absolute right-3 inline-flex h-7 w-7 items-center justify-center rounded-full text-[#a1a1aa] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Profile Settings Section */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[#e5e7eb]">
                Configurações do Perfil
              </h2>

              <div className="space-y-2.5">
                {/* Lock Profile + Segmented Modal Trigger */}
                <div className="rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-3.5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">
                        Bloquear Perfil
                      </p>
                      <p className="mt-0.5 text-xs text-[#9ca3af]">
                        Exigir um PIN do perfil para entrar neste perfil.
                      </p>
                    </div>
                    <ProfileToggleSwitch
                      checked={isLocked}
                      onChange={handleToggleLock}
                      label="Bloquear Perfil"
                    />
                  </div>

                  {isLocked && (
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-emerald-400">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isValidProfilePin(pinInput)
                            ? 'Novo PIN de 4 dígitos definido'
                            : 'PIN de 4 dígitos ativo'}
                        </span>
                      </span>
                      <button
                        type="button"
                        data-testid="open-change-pin-modal-btn"
                        onClick={() => {
                          setModalPinValue('');
                          setModalPinFocused(true);
                          setPinModalOpen(true);
                        }}
                        className="font-medium text-white/85 underline-offset-2 hover:text-white hover:underline"
                      >
                        Alterar PIN
                      </button>
                    </div>
                  )}
                </div>

                {/* Display Language */}
                <button
                  type="button"
                  onClick={() => setLanguagePickerKind('display')}
                  className="apple-glass-interactive flex w-full items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-4 text-left hover:bg-[#1a1c24]"
                >
                  <span className="text-sm font-semibold text-white">
                    Idioma de Exibição
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#a1a1aa]">
                    <span>{getLanguageDisplayLabel(displayLanguage)}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>

                {/* Subtitle Language */}
                <button
                  type="button"
                  onClick={() => setLanguagePickerKind('subtitle')}
                  className="apple-glass-interactive flex w-full items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-4 text-left hover:bg-[#1a1c24]"
                >
                  <span className="text-sm font-semibold text-white">
                    Idioma das Legendas
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#a1a1aa]">
                    <span>{getLanguageDisplayLabel(subtitleLanguage)}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>

                {/* Autoplay Next Episode */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">
                      Reprodução Automática de Próximo Episódio
                    </p>
                    <p className="mt-0.5 text-xs text-[#9ca3af]">
                      Reproduzir o próximo episódio automaticamente.
                    </p>
                  </div>
                  <ProfileToggleSwitch
                    checked={autoplayNextEpisode}
                    onChange={setAutoplayNextEpisode}
                    label="Reprodução Automática de Próximo Episódio"
                  />
                </div>

                {/* Autoplay Previews */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">
                      Reprodução Automática de Prévias
                    </p>
                    <p className="mt-0.5 text-xs text-[#9ca3af]">
                      Reproduzir trailers enquanto navega pelo catálogo.
                    </p>
                  </div>
                  <ProfileToggleSwitch
                    checked={autoplayPreviews}
                    onChange={setAutoplayPreviews}
                    label="Reprodução Automática de Prévias"
                  />
                </div>

                {/* Auto Skip Intro */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">
                      Pular Introdução Automaticamente
                    </p>
                    <p className="mt-0.5 text-xs text-[#9ca3af]">
                      Pular a abertura automaticamente quando detectada. Quando
                      desativado, o botão Pular continua disponível.
                    </p>
                  </div>
                  <ProfileToggleSwitch
                    checked={autoSkipIntro}
                    onChange={setAutoSkipIntro}
                    label="Pular Introdução Automaticamente"
                  />
                </div>

                {/* Kids Profile Toggle */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">
                      Perfil Infantil (Kids)
                    </p>
                    <p className="mt-0.5 text-xs text-[#9ca3af]">
                      Exibe o selo Kids no avatar deste perfil e filtra o catálogo para títulos infantis.
                    </p>
                  </div>
                  <ProfileToggleSwitch
                    checked={isKids}
                    onChange={setIsKids}
                    label="Perfil Infantil"
                  />
                </div>
              </div>
            </div>

            {/* Data Usage Radio Section */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[#e5e7eb]">
                Uso de Dados
              </h2>

              <div role="radiogroup" aria-label="Uso de Dados" className="space-y-2.5">
                {DATA_USAGE_OPTIONS.map((opt) => {
                  const selected = dataUsage === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setDataUsage(opt.value)}
                      className={`apple-glass-interactive flex w-full items-center justify-between gap-4 rounded-xl border px-4 py-3.5 text-left ${
                        selected
                          ? 'border-white/20 bg-[#191a22]'
                          : 'border-white/[0.08] bg-[#14151b]/90 hover:bg-[#1a1c24]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">
                          {opt.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#9ca3af]">
                          {opt.description}
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                          selected
                            ? 'border-[#e50914]'
                            : 'border-[#52525b]'
                        }`}
                      >
                        {selected && (
                          <span className="h-2.5 w-2.5 rounded-full bg-[#e50914]" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-red-500/35 bg-red-500/12 px-4 py-2.5 text-xs font-medium text-red-300"
              >
                {formError}
              </p>
            )}

            {/* Footer Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving || deleting}
                  className="apple-glass-interactive inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-8 text-sm font-semibold text-[#0b0c10] shadow-lg hover:bg-white/90 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Concluir</span>
                </button>
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={() => setEditorOpen(false)}
                  className="apple-glass-interactive inline-flex h-11 items-center rounded-full border border-white/15 bg-white/[0.06] px-5 text-xs font-medium text-[#d1d1d6] hover:bg-white/[0.12]"
                >
                  Cancelar
                </button>
              </div>

              {editingProfile && profiles.length > 1 && (
                <button
                  type="button"
                  disabled={deleting || saving}
                  onClick={handleDelete}
                  className="apple-glass-interactive inline-flex h-10 items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-4 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Excluir</span>
                </button>
              )}
            </div>
          </form>
        </main>
      ) : (
        /* Choose an Avatar Gallery Screen */
        <main className="relative z-10 mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-2 sm:px-6">
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              Escolher um Avatar
            </h1>

            {!hasActiveSearchResults ? (
              <>
                <section className="space-y-3" data-testid="avatar-group-classics">
                  <h2 className="text-xs font-semibold text-[#d1d5db]">
                    Clássicos REFLIX
                  </h2>
                  <div className="grid grid-cols-5 gap-3 sm:grid-cols-6">
                    {CLASSIC_AVATARS.map((opt) => {
                      const selected = !avatarUrl && avatarId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setAvatarId(opt.id);
                            setAvatarUrl(null);
                          }}
                          aria-label={opt.label}
                          title={opt.label}
                          aria-pressed={selected}
                          className={`apple-glass-card relative aspect-square overflow-hidden rounded-full ${
                            selected
                              ? 'ring-2 ring-[#e50914] ring-offset-2 ring-offset-[#050507]'
                              : 'ring-1 ring-white/15 opacity-90 hover:opacity-100'
                          }`}
                        >
                          <ProfileAvatarVisual avatarId={opt.id} />
                        </button>
                      );
                    })}
                  </div>
                </section>

                {FRANCHISE_AVATAR_GROUPS.map((group) => (
                  <section
                    key={group.id}
                    data-testid={`avatar-group-${group.id}`}
                    className="space-y-3"
                  >
                    <h2 className="text-xs font-semibold text-[#d1d5db]">
                      {group.title}
                    </h2>
                    <div className="grid grid-cols-5 gap-3 sm:grid-cols-6">
                      {group.avatars.map((opt) => {
                        const selected = !avatarUrl && avatarId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setAvatarId(opt.id);
                              setAvatarUrl(null);
                            }}
                            aria-label={opt.label}
                            title={opt.label}
                            aria-pressed={selected}
                            className={`apple-glass-card relative aspect-square overflow-hidden rounded-full ${
                              selected
                                ? 'ring-2 ring-[#e50914] ring-offset-2 ring-offset-[#050507]'
                                : 'ring-1 ring-white/15 opacity-90 hover:opacity-100'
                            }`}
                          >
                            <ProfileAvatarVisual avatarId={opt.id} />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </>
            ) : (
              searchGroups.map((group) => (
                <section key={group.id} className="space-y-3">
                  <h2 className="text-xs font-semibold text-[#d1d5db]">
                    {group.title}
                  </h2>
                  <div className="grid grid-cols-5 gap-3 sm:grid-cols-6">
                    {group.avatars.map((char) => {
                      const selected = avatarUrl === char.imageUrl;
                      const isContain = char.fit === 'contain';
                      return (
                        <button
                          {...PROTECTED_CONTAINER_PROPS}
                          key={char.id}
                          type="button"
                          onClick={() => setAvatarUrl(char.imageUrl)}
                          aria-label={char.label}
                          title={char.label}
                          aria-pressed={selected}
                          className={`apple-glass-card relative aspect-square overflow-hidden rounded-full bg-[#12141c] ${
                            selected
                              ? 'ring-2 ring-[#e50914] ring-offset-2 ring-offset-[#050507]'
                              : 'ring-1 ring-white/15 opacity-90 hover:opacity-100'
                          }`}
                        >
                          <img
                            {...PROTECTED_IMAGE_PROPS}
                            style={PROTECTED_MEDIA_STYLE}
                            src={char.imageUrl}
                            alt={char.label}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className={
                              isContain
                                ? 'h-full w-full object-contain object-center p-1.5'
                                : 'h-full w-full object-cover object-top'
                            }
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))
            )}

            <div className="space-y-4 border-t border-white/[0.08] pt-5 text-center">
              {!tmdbSearchOpen ? (
                <button
                  type="button"
                  onClick={() => setTmdbSearchOpen(true)}
                  className="text-xs font-medium text-[#d1d5db] underline underline-offset-4 transition-colors hover:text-white"
                >
                  Procurar personagens de séries e filmes
                </button>
              ) : (
                <form
                  onSubmit={handleTmdbCharacterSearch}
                  className="mx-auto flex max-w-md items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={tmdbSearchQuery}
                      onChange={(e) => setTmdbSearchQuery(e.target.value)}
                      placeholder="Ex: Breaking Bad, Batman, Wandinha, Naruto..."
                      className="h-10 w-full rounded-full border border-white/15 bg-[#14151b] pl-9 pr-4 text-xs text-white placeholder-[#71717a] focus:border-white/40 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searchingTmdb}
                    className="apple-glass-interactive inline-flex h-10 items-center rounded-full bg-white/15 px-4 text-xs font-medium text-white hover:bg-white/25"
                  >
                    {searchingTmdb ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      'Buscar'
                    )}
                  </button>
                  {searchGroups.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTmdbSearchOpen(false);
                        setSearchGroups([]);
                        setTmdbSearchQuery('');
                      }}
                      className="inline-flex h-10 items-center rounded-full border border-white/15 px-3 text-xs text-[#9ca3af] hover:text-white"
                    >
                      Limpar
                    </button>
                  )}
                </form>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setEditorView('manage')}
                  className="apple-glass-interactive inline-flex h-11 min-w-[160px] items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-[#0b0c10] shadow-lg hover:bg-white/90"
                >
                  {avatarUrl ? 'Concluir' : 'Pular'}
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Turn on Profile Lock / Change PIN Modal (Segmented Red-Border Square Boxes) */}
      <AnimatePresence>
        {pinModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-md"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleClosePinSetupModal();
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="turn-on-profile-lock-title"
              data-testid="turn-on-profile-lock-modal"
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="relative w-full max-w-[390px] rounded-[22px] border border-white/12 bg-[#0d0e12]/96 p-6 text-center shadow-[0_26px_70px_rgba(0,0,0,0.86),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:p-7"
            >
              <button
                type="button"
                aria-label="Fechar"
                onClick={handleClosePinSetupModal}
                className="apple-glass-interactive absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <h2
                id="turn-on-profile-lock-title"
                className="font-display text-lg font-bold tracking-tight text-white"
              >
                {existingPinHash ? 'Alterar PIN do Perfil' : 'Ativar bloqueio de perfil'}
              </h2>

              <p className="mt-2.5 text-[13px] leading-relaxed text-white/60">
                Perfil:{' '}
                <strong className="font-semibold text-white">
                  {nameInput.trim() || editingProfile?.name || 'Perfil'}
                </strong>
                . Digite um PIN de 4 dígitos. Ele será solicitado sempre que você alternar para este perfil.
              </p>

              <form onSubmit={handleSavePinSetupModal} className="mt-6 space-y-6">
                <div
                  onClick={() => modalPinInputRef.current?.focus()}
                  className="relative mx-auto w-[228px] cursor-text"
                >
                  <input
                    ref={modalPinInputRef}
                    data-testid="turn-on-lock-pin-input"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={PROFILE_PIN_LENGTH}
                    aria-label="Digite um PIN de 4 dígitos"
                    value={modalPinValue}
                    onFocus={() => setModalPinFocused(true)}
                    onBlur={() => setModalPinFocused(false)}
                    onChange={(e) => setModalPinValue(sanitizePinDigits(e.target.value))}
                    className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
                  />

                  <div className="grid grid-cols-4 overflow-hidden rounded-xl border border-white/15 bg-black/55">
                    {setupCells.map((cell, idx) => (
                      <div
                        key={cell.index}
                        data-testid={`setup-pin-cell-${cell.index}`}
                        aria-hidden="true"
                        className={`relative flex h-12 items-center justify-center transition-all duration-150 ${
                          idx > 0 ? 'border-l border-white/15' : ''
                        } ${
                          cell.isActive
                            ? 'z-10 rounded-[10px] ring-2 ring-inset ring-[#e50914] bg-white/[0.03]'
                            : ''
                        }`}
                      >
                        {cell.filled ? (
                          <span className="h-2.5 w-2.5 rounded-full bg-white" />
                        ) : (
                          cell.isActive && (
                            <span className="h-5 w-[1.5px] rounded-full bg-white/85" />
                          )
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <button
                    type="submit"
                    data-testid="turn-on-lock-save-btn"
                    disabled={modalPinValue.length < PROFILE_PIN_LENGTH}
                    className={`apple-glass-interactive inline-flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold shadow-lg transition-colors ${
                      modalPinValue.length === PROFILE_PIN_LENGTH
                        ? 'bg-[#e50914] text-white hover:bg-[#f6121d]'
                        : 'bg-[#740b12] text-white/55 cursor-not-allowed'
                    }`}
                  >
                    Salvar PIN
                  </button>

                  <button
                    type="button"
                    onClick={handleClosePinSetupModal}
                    className="inline-flex h-8 items-center justify-center px-4 text-xs font-medium text-white/80 transition-colors hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Display / Subtitle Language Selector Modal */}
      <AnimatePresence>
        {languagePickerKind && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-md sm:items-center"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLanguagePickerKind(null);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label={
                languagePickerKind === 'display'
                  ? 'Selecionar Idioma de Exibição'
                  : 'Selecionar Idioma das Legendas'
              }
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#121318] p-4 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="font-display text-sm font-semibold text-white">
                  {languagePickerKind === 'display'
                    ? 'Idioma de Exibição'
                    : 'Idioma das Legendas'}
                </h3>
                <button
                  type="button"
                  onClick={() => setLanguagePickerKind(null)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                {languagePickerKind === 'subtitle' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubtitleLanguage('off');
                      setLanguagePickerKind(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                      subtitleLanguage === 'off'
                        ? 'bg-[#e50914]/20 text-white ring-1 ring-[#e50914]'
                        : 'bg-white/[0.04] text-[#d1d5db] hover:bg-white/[0.09]'
                    }`}
                  >
                    <span>Desativadas</span>
                    {subtitleLanguage === 'off' && (
                      <Check className="h-4 w-4 text-[#e50914]" />
                    )}
                  </button>
                )}

                {SUPPORTED_LANGUAGES.map((lang) => {
                  const selected =
                    languagePickerKind === 'display'
                      ? displayLanguage === lang.code
                      : subtitleLanguage === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        if (languagePickerKind === 'display') {
                          setDisplayLanguage(lang.code);
                        } else {
                          setSubtitleLanguage(lang.code);
                        }
                        setLanguagePickerKind(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#e50914]/20 text-white ring-1 ring-[#e50914]'
                          : 'bg-white/[0.04] text-[#d1d5db] hover:bg-white/[0.09]'
                      }`}
                    >
                      <span>{lang.label}</span>
                      {selected && <Check className="h-4 w-4 text-[#e50914]" />}
                    </button>
                  );
                })}
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
