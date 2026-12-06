import { useState, type FormEvent } from 'react';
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
import { ProfileAvatarVisual } from './ProfileAvatarVisual';
import { ProtectedBrandLogo } from './ProtectedBrandLogo';
import { SnowfallOverlay } from './SnowfallOverlay';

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
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-white ${
        checked
          ? 'border-[#e50914] bg-[#e50914]'
          : 'border-white/15 bg-white/15'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-md transition-transform ${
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

  // Manage Profile form state
  const [nameInput, setNameInput] = useState<string>('');
  const [avatarId, setAvatarId] = useState<string>(DEFAULT_AVATAR_ID);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isKids, setIsKids] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [existingPinHash, setExistingPinHash] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [editingPinOpen, setEditingPinOpen] = useState<boolean>(false);
  const [displayLanguage, setDisplayLanguage] = useState<string>('pt-BR');
  const [subtitleLanguage, setSubtitleLanguage] = useState<string>('pt-BR');
  const [autoplayNextEpisode, setAutoplayNextEpisode] = useState<boolean>(true);
  const [autoplayPreviews, setAutoplayPreviews] = useState<boolean>(true);
  const [autoSkipIntro, setAutoSkipIntro] = useState<boolean>(false);
  const [dataUsage, setDataUsage] = useState<ProfileDataUsageTier>('high');

  const [languagePickerKind, setLanguagePickerKind] = useState<
    'display' | 'subtitle' | null
  >(null);

  // Avatar gallery search state
  const [tmdbSearchOpen, setTmdbSearchOpen] = useState<boolean>(false);
  const [tmdbSearchQuery, setTmdbSearchQuery] = useState<string>('');
  const [searchGroups, setSearchGroups] = useState<TmdbAvatarGroup[]>([]);
  const [searchingTmdb, setSearchingTmdb] = useState<boolean>(false);

  // PIN unlock prompt state when selecting a locked profile
  const [pinPromptProfile, setPinPromptProfile] = useState<UserProfile | null>(
    null
  );
  const [unlockPinValue, setUnlockPinValue] = useState<string>('');
  const [unlockPinError, setUnlockPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState<boolean>(false);

  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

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
    setEditingPinOpen(false);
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
    setEditingPinOpen(false);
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
    setIsLocked(nextLocked);
    setFormError(null);
    if (nextLocked) {
      if (!existingPinHash) {
        setEditingPinOpen(true);
      }
    } else {
      setEditingPinOpen(false);
      setPinInput('');
    }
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
        setEditingPinOpen(true);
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
      setPinPromptProfile(profile);
      setUnlockPinValue('');
      setUnlockPinError(null);
      return;
    }
    onSelectProfile(profile);
  };

  const handleVerifyUnlockPin = async (event: FormEvent) => {
    event.preventDefault();
    if (!pinPromptProfile) return;
    if (!isValidProfilePin(unlockPinValue)) {
      setUnlockPinError('Digite os 4 dígitos do PIN.');
      return;
    }
    setVerifyingPin(true);
    setUnlockPinError(null);
    try {
      const ok = await verifyProfilePin(
        unlockPinValue,
        pinPromptProfile.pinHash
      );
      if (ok) {
        const unlocked = pinPromptProfile;
        setPinPromptProfile(null);
        setUnlockPinValue('');
        onSelectProfile(unlocked);
      } else {
        setUnlockPinError('PIN incorreto. Tente novamente.');
      }
    } finally {
      setVerifyingPin(false);
    }
  };

  const canAddMore = profiles.length < MAX_PROFILES_PER_ACCOUNT;
  const hasActiveSearchResults = tmdbSearchOpen && searchGroups.length > 0;

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#050507] text-[#f5f5f7]">
      {/* Atmospheric backdrop */}
      {backdropUrl && !editorOpen && (
        <img
          src={backdropUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-35 grayscale contrast-110 select-none"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_85%_45%_at_50%_0%,rgba(153,27,27,0.34),transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-[#050507]/75 to-[#050507]"
      />
      <SnowfallOverlay density={46} />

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
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/15"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar</span>
            </button>
          ) : (
            <div
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              style={{ WebkitTouchCallout: 'none', userSelect: 'none' }}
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

        <div className="flex items-center gap-2">
          {isOwner && !editorOpen && (
            <button
              type="button"
              onClick={onOpenOwnerUsers}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-3.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5 text-[#70b5ff]" aria-hidden="true" />
              <span>Usuários autorizados</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            title={`Sair (${userEmail})`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/45 px-3.5 text-xs font-medium text-[#d1d1d6] backdrop-blur-md transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Main Content: Either Profile Gate Grid OR Fullscreen Manage Profile / Choose Avatar */}
      {!editorOpen ? (
        <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-5 py-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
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
                {profiles.map((profile) => {
                  const locked = resolveProfileSettings(profile).isLocked;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => handleProfileClick(profile)}
                      aria-label={
                        isManaging
                          ? `Editar perfil ${profile.name}`
                          : `Entrar no perfil ${profile.name}`
                      }
                      className="group flex flex-col items-center gap-3 focus-visible:outline-none"
                    >
                      <div
                        className={`relative h-28 w-28 overflow-hidden rounded-full border-2 shadow-[0_14px_34px_rgba(0,0,0,0.55)] transition-all duration-200 sm:h-36 sm:w-36 ${
                          isManaging
                            ? 'border-white/70 group-hover:border-white group-hover:scale-[1.03]'
                            : 'border-white/25 group-hover:border-white group-hover:scale-[1.04] group-focus-visible:border-[#e50914]'
                        }`}
                      >
                        <ProfileAvatarVisual
                          avatarId={profile.avatarId}
                          avatarUrl={profile.avatarUrl}
                          name={profile.name}
                          isKids={profile.isKids}
                        />

                        {isManaging && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-[1px] transition-colors group-hover:bg-black/55">
                            <Pencil
                              className="h-7 w-7 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
                              aria-hidden="true"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-1.5">
                        <span className="max-w-[136px] truncate text-sm font-medium text-[#d1d1d6] transition-colors group-hover:text-white sm:text-base">
                          {profile.name}
                        </span>
                        {locked && (
                          <span
                            aria-label="Perfil protegido por PIN"
                            title="Perfil protegido por PIN"
                            className="inline-flex items-center justify-center text-[#a1a1aa] transition-colors group-hover:text-white"
                          >
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}

                {canAddMore && (
                  <button
                    type="button"
                    onClick={openCreateEditor}
                    aria-label="Adicionar perfil"
                    className="group flex flex-col items-center gap-3 focus-visible:outline-none"
                  >
                    <div className="flex h-28 w-28 items-center justify-center rounded-full border border-white/20 bg-white/[0.04] text-white/70 shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-200 group-hover:scale-[1.03] group-hover:border-white/50 group-hover:bg-white/[0.1] group-hover:text-white group-focus-visible:border-[#e50914] sm:h-36 sm:w-36">
                      <Plus className="h-10 w-10 stroke-[1.5]" aria-hidden="true" />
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
                onClick={() => setIsManaging((prev) => !prev)}
                className="mt-14 inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/40 bg-black/45 px-7 text-sm font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-md transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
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
        <main className="relative z-10 mx-auto w-full max-w-lg flex-1 px-4 pb-12 pt-2 sm:px-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <h1 className="text-center font-display text-2xl font-bold tracking-tight text-white">
              {editingProfile ? 'Gerenciar Perfil' : 'Novo Perfil'}
            </h1>

            {/* Centered Circular Avatar with Floating Pencil Edit Button */}
            <div className="flex justify-center">
              <div className="relative">
                <div className="h-28 w-28 overflow-hidden rounded-full border-2 border-white/25 shadow-[0_14px_38px_rgba(0,0,0,0.65)] sm:h-32 sm:w-32">
                  <ProfileAvatarVisual
                    avatarId={avatarId}
                    avatarUrl={avatarUrl}
                    name={nameInput || 'Perfil'}
                    isKids={isKids}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setEditorView('avatar')}
                  aria-label="Escolher um avatar"
                  className="absolute -bottom-1 -right-1 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#14151b]/95 text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#1e2029]"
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
                {/* Lock Profile + Inline PIN Box */}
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
                    <div className="mt-3 border-t border-white/[0.08] pt-3">
                      {existingPinHash && !editingPinOpen ? (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-emerald-400">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>PIN de 4 dígitos ativo</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingPinOpen(true)}
                            className="font-medium text-white/80 underline-offset-2 hover:text-white hover:underline"
                          >
                            Alterar PIN
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <label
                            htmlFor="profile-pin-input"
                            className="text-xs text-[#d1d5db]"
                          >
                            Novo PIN (4 dígitos):
                          </label>
                          <input
                            id="profile-pin-input"
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={pinInput}
                            onChange={(e) =>
                              setPinInput(
                                e.target.value.replace(/\D/g, '').slice(0, 4)
                              )
                            }
                            placeholder="0000"
                            className="h-9 w-28 rounded-lg border border-white/15 bg-black/50 px-3 text-center font-mono text-sm tracking-[0.35em] text-white focus:border-[#e50914] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Display Language */}
                <button
                  type="button"
                  onClick={() => setLanguagePickerKind('display')}
                  className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-4 text-left transition-colors hover:bg-[#1a1c24]"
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
                  className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#14151b]/90 px-4 py-4 text-left transition-colors hover:bg-[#1a1c24]"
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
                      Exibe o selo Kids no avatar deste perfil.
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
                      className={`flex w-full items-center justify-between gap-4 rounded-xl border px-4 py-3.5 text-left transition-colors ${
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
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-8 text-sm font-semibold text-[#0b0c10] shadow-lg transition-colors hover:bg-white/90 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Concluir</span>
                </button>
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={() => setEditorOpen(false)}
                  className="inline-flex h-11 items-center rounded-full border border-white/15 bg-white/[0.06] px-5 text-xs font-medium text-[#d1d1d6] hover:bg-white/[0.12]"
                >
                  Cancelar
                </button>
              </div>

              {editingProfile && profiles.length > 1 && (
                <button
                  type="button"
                  disabled={deleting || saving}
                  onClick={handleDelete}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-4 text-xs font-medium text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50"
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
                {/* Clássicos REFLIX (10 local mascots) */}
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
                          className={`relative aspect-square overflow-hidden rounded-full transition-transform hover:scale-[1.05] ${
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

                {/* 8 Official Local Franchise Character Packs (85 avatars) */}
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
                            className={`relative aspect-square overflow-hidden rounded-full transition-transform hover:scale-[1.05] ${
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
                          key={char.id}
                          type="button"
                          onClick={() => setAvatarUrl(char.imageUrl)}
                          aria-label={char.label}
                          title={char.label}
                          aria-pressed={selected}
                          className={`relative aspect-square overflow-hidden rounded-full bg-[#12141c] transition-transform hover:scale-[1.05] ${
                            selected
                              ? 'ring-2 ring-[#e50914] ring-offset-2 ring-offset-[#050507]'
                              : 'ring-1 ring-white/15 opacity-90 hover:opacity-100'
                          }`}
                        >
                          <img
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

            {/* Browse show & movie characters */}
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
                    className="inline-flex h-10 items-center rounded-full bg-white/15 px-4 text-xs font-medium text-white hover:bg-white/25"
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
                  className="inline-flex h-11 min-w-[160px] items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-[#0b0c10] shadow-lg transition-colors hover:bg-white/90"
                >
                  {avatarUrl ? 'Concluir' : 'Pular'}
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      <footer className="relative z-10 px-6 pb-5 text-center text-xs text-[#98989d]">
        Conectado como <span className="text-[#e5e7eb]">{userEmail}</span>
      </footer>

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

      {/* Locked Profile 4-Digit PIN Modal */}
      <AnimatePresence>
        {pinPromptProfile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPinPromptProfile(null);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label={`Desbloquear ${pinPromptProfile.name}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#121318] p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-3 h-16 w-16 overflow-hidden rounded-full border-2 border-white/25">
                <ProfileAvatarVisual
                  avatarId={pinPromptProfile.avatarId}
                  avatarUrl={pinPromptProfile.avatarUrl}
                  name={pinPromptProfile.name}
                />
              </div>
              <h2 className="font-display text-base font-semibold text-white">
                Perfil bloqueado: {pinPromptProfile.name}
              </h2>
              <p className="mt-1 text-xs text-[#9ca3af]">
                Digite o PIN de 4 dígitos para continuar.
              </p>

              <form onSubmit={handleVerifyUnlockPin} className="mt-5 space-y-4">
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  maxLength={4}
                  value={unlockPinValue}
                  onChange={(e) =>
                    setUnlockPinValue(
                      e.target.value.replace(/\D/g, '').slice(0, 4)
                    )
                  }
                  placeholder="••••"
                  className="h-12 w-full rounded-xl border border-white/15 bg-black/50 text-center font-mono text-xl tracking-[0.5em] text-white focus:border-[#e50914] focus:outline-none"
                />

                {unlockPinError && (
                  <p role="alert" className="text-xs font-medium text-red-400">
                    {unlockPinError}
                  </p>
                )}

                <div className="flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPinPromptProfile(null)}
                    className="inline-flex h-10 items-center rounded-full border border-white/15 px-5 text-xs font-medium text-[#d1d5db] hover:bg-white/10"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingPin}
                    className="inline-flex h-10 items-center rounded-full bg-white px-6 text-xs font-semibold text-[#0b0c10] hover:bg-white/90"
                  >
                    {verifyingPin ? 'Verificando...' : 'Entrar'}
                  </button>
                </div>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
