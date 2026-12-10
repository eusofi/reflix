import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Crown,
  Globe,
  Loader2,
  Maximize2,
  Plus,
  Puzzle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { useLanguage } from '../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n/translations';
import type {
  AllowedUserRecord,
  StremioAddon,
  VipUserRecord,
} from '../types/media';
import {
  DISPLAY_NAME_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  OWNER_EMAIL,
  OWNER_EMAILS,
  PLAN_LABEL_MAX_LENGTH,
  isValidEmailAddress,
  normalizeEmail,
  sanitizeDisplayName,
  sanitizePlanLabel,
} from '../utils/accessControl';
import {
  BRIGHTNESS_PRESETS,
  DEFAULT_PLAYER_PREFERENCES,
  MAX_BRIGHTNESS_PERCENT,
  MAX_VOLUME_PERCENT,
  MIN_BRIGHTNESS_PERCENT,
  MIN_VOLUME_PERCENT,
  VOLUME_BOOST_PRESETS,
  clampBrightnessPercent,
  clampVolumePercent,
  loadPlayerPreferences,
  savePlayerPreferences,
  type PlayerPreferences,
  type VideoFillMode,
} from '../utils/playerControls';
import {
  getDominantTasteGenreId,
  type TasteProfile,
} from '../utils/tasteProfile';
import { PWAInstallButton } from './PWAInstallPrompt';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: 'addons' | 'access';
  onClose: () => void;
  addons: StremioAddon[];
  onInstallAddon: (addon: StremioAddon) => void;
  onToggleAddon: (addonId: string) => void;
  onRemoveAddon: (addonId: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  tasteProfile?: TasteProfile;
  onResetTasteProfile?: () => void;
  isOwner?: boolean;
  ownerUid?: string;
  ownerEmail?: string;
}

export function SettingsModal({
  isOpen,
  initialTab = 'addons',
  onClose,
  addons,
  onInstallAddon,
  onToggleAddon,
  onRemoveAddon,
  isDark,
  onToggleTheme,
  tasteProfile,
  onResetTasteProfile,
  isOwner = false,
  ownerUid = '',
  ownerEmail = '',
}: SettingsModalProps) {
  const { language, setLanguage, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'addons' | 'access'>(initialTab);
  const [playerPrefs, setPlayerPrefs] = useState<PlayerPreferences>(
    loadPlayerPreferences
  );
  const [manifestInput, setManifestInput] = useState('');
  const [installing, setInstalling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Owner private allowlist & VIP membership state
  const [accessSubTab, setAccessSubTab] = useState<'allowed' | 'vip'>('allowed');
  const [allowedUsers, setAllowedUsers] = useState<AllowedUserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [accessSuccess, setAccessSuccess] = useState<string | null>(null);

  const [vipUsers, setVipUsers] = useState<VipUserRecord[]>([]);
  const [loadingVips, setLoadingVips] = useState(false);
  const [newVipEmail, setNewVipEmail] = useState('');
  const [newVipDisplayName, setNewVipDisplayName] = useState('');
  const [newVipPlanLabel, setNewVipPlanLabel] = useState('');
  const [alsoAuthorizeSiteAccess, setAlsoAuthorizeSiteAccess] = useState(true);
  const [savingVip, setSavingVip] = useState(false);
  const [vipError, setVipError] = useState<string | null>(null);
  const [vipSuccess, setVipSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(isOwner ? initialTab : 'addons');
      setPlayerPrefs(loadPlayerPreferences());
      setErrorMsg(null);
      setSuccessMsg(null);
      setAccessError(null);
      setAccessSuccess(null);
      setVipError(null);
      setVipSuccess(null);
    }
  }, [isOpen, initialTab, isOwner]);

  const updatePermanentPlayerPrefs = (
    updater: (prev: PlayerPreferences) => PlayerPreferences
  ) => {
    setPlayerPrefs((prev) => {
      const nextRaw = updater(prev);
      const normalized: PlayerPreferences = {
        fillMode: nextRaw.fillMode,
        brightnessPercent: clampBrightnessPercent(nextRaw.brightnessPercent),
        volumePercent: clampVolumePercent(nextRaw.volumePercent),
      };
      savePlayerPreferences(normalized, true);
      return normalized;
    });
  };

  const dominantTasteGenreId = tasteProfile
    ? getDominantTasteGenreId(tasteProfile)
    : null;
  const dominantTasteGenreLabel = dominantTasteGenreId
    ? t.genres[dominantTasteGenreId]
    : null;

  const screenModes: {
    id: VideoFillMode;
    label: string;
    desc: string;
  }[] = [
    { id: 'contain', label: t.screenModeContain, desc: t.screenModeContainDesc },
    { id: 'cover', label: t.screenModeCover, desc: t.screenModeCoverDesc },
    { id: 'fill', label: t.screenModeFill, desc: t.screenModeFillDesc },
    { id: 'zoom', label: t.screenModeZoom, desc: t.screenModeZoomDesc },
  ];

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isOwner || !ownerEmail) return;
    setLoadingUsers(true);
    const path = 'allowed_users';
    const q = query(
      collection(db, path),
      where('addedByEmail', '==', normalizeEmail(ownerEmail))
    );
    const getTimestampMillis = (value: unknown): number => {
      if (
        value &&
        typeof value === 'object' &&
        'toMillis' in value &&
        typeof (value as { toMillis: unknown }).toMillis === 'function'
      ) {
        return (value as { toMillis: () => number }).toMillis();
      }
      return 0;
    };
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((docSnap) => docSnap.data() as AllowedUserRecord)
          .sort(
            (a, b) =>
              getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
          );
        setAllowedUsers(list);
        setLoadingUsers(false);
      },
      (error) => {
        setLoadingUsers(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return () => unsubscribe();
  }, [isOpen, isOwner, ownerEmail]);

  useEffect(() => {
    if (!isOpen || !isOwner || !ownerEmail) return;
    setLoadingVips(true);
    const path = 'vip_users';
    const q = query(
      collection(db, path),
      where('addedByEmail', '==', normalizeEmail(ownerEmail))
    );
    const getTimestampMillis = (value: unknown): number => {
      if (
        value &&
        typeof value === 'object' &&
        'toMillis' in value &&
        typeof (value as { toMillis: unknown }).toMillis === 'function'
      ) {
        return (value as { toMillis: () => number }).toMillis();
      }
      return 0;
    };
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((docSnap) => docSnap.data() as VipUserRecord)
          .sort(
            (a, b) =>
              getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
          );
        setVipUsers(list);
        setLoadingVips(false);
      },
      (error) => {
        setLoadingVips(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return () => unsubscribe();
  }, [isOpen, isOwner, ownerEmail]);

  const handleInstallSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = manifestInput.trim();
    if (!trimmed) {
      setErrorMsg('Cole a URL do manifest.json do addon.');
      return;
    }

    setInstalling(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/stremio/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manifestUrl: trimmed }),
      });
      const data = (await res.json()) as {
        addon?: StremioAddon;
        error?: string;
      };
      if (!res.ok || !data.addon) {
        throw new Error(
          data.error || 'Não foi possível instalar este addon.'
        );
      }

      onInstallAddon(data.addon);
      setManifestInput('');
      setSuccessMsg(`Addon "${data.addon.name}" instalado com sucesso.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Erro ao validar o manifesto do addon.'
      );
    } finally {
      setInstalling(false);
    }
  };

  const handleAddAllowedUser = async (event: FormEvent) => {
    event.preventDefault();
    if (!isOwner || !ownerUid) return;

    const cleanEmail = normalizeEmail(newEmail);
    if (!isValidEmailAddress(cleanEmail)) {
      setAccessError('Informe um e-mail Google válido.');
      return;
    }
    if ((OWNER_EMAILS as readonly string[]).includes(cleanEmail)) {
      setAccessError('O e-mail do dono do projeto já possui acesso permanente.');
      return;
    }

    const cleanName = sanitizeDisplayName(newDisplayName);
    setSavingUser(true);
    setAccessError(null);
    setAccessSuccess(null);

    const existingEntry = allowedUsers.find(
      (entry) => entry.emailLower === cleanEmail
    );
    const path = `allowed_users/${cleanEmail}`;
    try {
      if (existingEntry) {
        const updatePayload: Record<string, unknown> = {
          active: true,
          updatedAt: serverTimestamp(),
        };
        if (cleanName) {
          updatePayload.displayName = cleanName;
        }
        await updateDoc(doc(db, 'allowed_users', cleanEmail), updatePayload);
        setNewEmail('');
        setNewDisplayName('');
        setAccessSuccess(`Acesso reativado para ${cleanEmail}.`);
      } else {
        const payload: Record<string, unknown> = {
          emailLower: cleanEmail,
          role: 'member',
          active: true,
          addedByUid: ownerUid,
          addedByEmail: normalizeEmail(ownerEmail),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanName) {
          payload.displayName = cleanName;
        }

        await setDoc(doc(db, 'allowed_users', cleanEmail), payload);
        setNewEmail('');
        setNewDisplayName('');
        setAccessSuccess(`Acesso liberado para ${cleanEmail}.`);
      }
    } catch (err) {
      handleFirestoreError(
        err,
        existingEntry ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUserActive = async (entry: AllowedUserRecord) => {
    if (!isOwner) return;
    const path = `allowed_users/${entry.emailLower}`;
    try {
      await updateDoc(doc(db, 'allowed_users', entry.emailLower), {
        active: !entry.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleRemoveAllowedUser = async (emailLower: string) => {
    if (!isOwner || (OWNER_EMAILS as readonly string[]).includes(emailLower)) return;
    const path = `allowed_users/${emailLower}`;
    try {
      await deleteDoc(doc(db, 'allowed_users', emailLower));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleAddVipUser = async (event: FormEvent) => {
    event.preventDefault();
    if (!isOwner || !ownerUid) return;

    const cleanEmail = normalizeEmail(newVipEmail);
    if (!isValidEmailAddress(cleanEmail)) {
      setVipError('Informe um e-mail Google válido.');
      return;
    }
    if ((OWNER_EMAILS as readonly string[]).includes(cleanEmail)) {
      setVipError('O e-mail do dono do projeto já possui VIP permanente.');
      return;
    }

    const cleanName = sanitizeDisplayName(newVipDisplayName);
    const cleanPlan = sanitizePlanLabel(newVipPlanLabel);
    setSavingVip(true);
    setVipError(null);
    setVipSuccess(null);

    const existingVip = vipUsers.find(
      (entry) => entry.emailLower === cleanEmail
    );
    const vipPath = `vip_users/${cleanEmail}`;
    try {
      if (existingVip) {
        const updatePayload: Record<string, unknown> = {
          active: true,
          updatedAt: serverTimestamp(),
        };
        if (cleanName) {
          updatePayload.displayName = cleanName;
        }
        if (cleanPlan) {
          updatePayload.planLabel = cleanPlan;
        }
        await updateDoc(doc(db, 'vip_users', cleanEmail), updatePayload);
      } else {
        const payload: Record<string, unknown> = {
          emailLower: cleanEmail,
          active: true,
          addedByUid: ownerUid,
          addedByEmail: normalizeEmail(ownerEmail),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanName) {
          payload.displayName = cleanName;
        }
        if (cleanPlan) {
          payload.planLabel = cleanPlan;
        }
        await setDoc(doc(db, 'vip_users', cleanEmail), payload);
      }

      if (alsoAuthorizeSiteAccess) {
        const existingAllowed = allowedUsers.find(
          (entry) => entry.emailLower === cleanEmail
        );
        if (!existingAllowed) {
          const allowPayload: Record<string, unknown> = {
            emailLower: cleanEmail,
            role: 'member',
            active: true,
            addedByUid: ownerUid,
            addedByEmail: normalizeEmail(ownerEmail),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (cleanName) {
            allowPayload.displayName = cleanName;
          }
          await setDoc(doc(db, 'allowed_users', cleanEmail), allowPayload);
        } else if (!existingAllowed.active) {
          await updateDoc(doc(db, 'allowed_users', cleanEmail), {
            active: true,
            updatedAt: serverTimestamp(),
          });
        }
      }

      setNewVipEmail('');
      setNewVipDisplayName('');
      setNewVipPlanLabel('');
      setVipSuccess(
        existingVip
          ? `Plano VIP reativado para ${cleanEmail}.`
          : `VIP ativado e downloads liberados para ${cleanEmail}.`
      );
    } catch (err) {
      handleFirestoreError(
        err,
        existingVip ? OperationType.UPDATE : OperationType.CREATE,
        vipPath
      );
    } finally {
      setSavingVip(false);
    }
  };

  const handleToggleVipActive = async (entry: VipUserRecord) => {
    if (!isOwner) return;
    const path = `vip_users/${entry.emailLower}`;
    try {
      await updateDoc(doc(db, 'vip_users', entry.emailLower), {
        active: !entry.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleRemoveVipUser = async (emailLower: string) => {
    if (!isOwner || (OWNER_EMAILS as readonly string[]).includes(emailLower)) return;
    const path = `vip_users/${emailLower}`;
    try {
      await deleteDoc(doc(db, 'vip_users', emailLower));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="glass-panel relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-4 py-4 dark:border-white/[0.09] sm:px-6">
              <div className="min-w-0">
                <h2
                  id="settings-modal-title"
                  className="font-display truncate text-lg font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]"
                >
                  {t.settingsTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                  {activeTab === 'access'
                    ? t.settingsSubtitleAccess
                    : t.settingsSubtitleAddons}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.closeSearch}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-white/55 text-[#1d1d1f] transition-colors hover:bg-white/85 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:hover:bg-white/[0.12]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isOwner && (
              <div className="border-b border-black/[0.07] px-4 py-2.5 dark:border-white/[0.08] sm:px-6">
                <div
                  role="tablist"
                  aria-label={t.settingsTitle}
                  className="grid w-full grid-cols-2 items-center gap-1 rounded-xl border border-black/[0.06] bg-black/[0.03] p-1 dark:border-white/[0.08] dark:bg-white/[0.04] sm:inline-flex sm:w-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'addons'}
                    onClick={() => setActiveTab('addons')}
                    className={`min-w-0 inline-flex items-center justify-center rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors sm:px-3.5 sm:text-xs ${
                      activeTab === 'addons'
                        ? 'glass-active-pill text-[#1d1d1f] dark:text-[#f2f3f5]'
                        : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-[#f2f3f5]'
                    }`}
                  >
                    <span className="truncate">{t.settingsTabGeneral}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'access'}
                    onClick={() => setActiveTab('access')}
                    className={`min-w-0 inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors sm:px-3.5 sm:text-xs ${
                      activeTab === 'access'
                        ? 'glass-active-pill text-[#1d1d1f] dark:text-[#f2f3f5]'
                        : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-[#f2f3f5]'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#007aff] dark:text-[#70b5ff]" />
                    <span className="truncate">{t.settingsTabAccess}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
              {activeTab === 'access' && isOwner ? (
                <div className="space-y-5">
                  {/* Sub-switcher: Authorized Users vs VIP Users */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/[0.07] bg-white/45 p-1.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <div className="grid w-full grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="access-subtab-allowed"
                        onClick={() => setAccessSubTab('allowed')}
                        className={`min-w-0 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs ${
                          accessSubTab === 'allowed'
                            ? 'bg-[#007aff] text-white shadow-sm'
                            : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-white'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Autorizados ({allowedUsers.filter((u) => u.active).length + 1})</span>
                      </button>
                      <button
                        type="button"
                        data-testid="access-subtab-vip"
                        onClick={() => setAccessSubTab('vip')}
                        className={`min-w-0 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs ${
                          accessSubTab === 'vip'
                            ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-sm'
                            : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-white'
                        }`}
                      >
                        <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Usuários VIPs ({vipUsers.filter((v) => v.active).length + 1})</span>
                      </button>
                    </div>
                  </div>

                  {accessSubTab === 'vip' ? (
                    <div className="space-y-6">
                      {/* Add VIP User Form */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                              Adicionar usuário VIP
                            </h3>
                            <p className="mt-0.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                              Libera o download direto de filmes e episódios para o armazenamento do dispositivo.
                            </p>
                          </div>
                        </div>

                        <form onSubmit={handleAddVipUser} className="space-y-2.5">
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <input
                              type="email"
                              required
                              maxLength={EMAIL_MAX_LENGTH}
                              value={newVipEmail}
                              onChange={(e) => setNewVipEmail(e.target.value)}
                              placeholder="E-mail Google do assinante VIP"
                              aria-label="E-mail Google do usuário VIP"
                              className="h-10 rounded-xl border border-black/[0.08] bg-white/65 px-3.5 text-sm text-[#1d1d1f] placeholder-[#6e6e73] backdrop-blur-md focus:border-amber-500 focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:placeholder-[#98989d] dark:focus:border-amber-400"
                            />
                            <input
                              type="text"
                              maxLength={DISPLAY_NAME_MAX_LENGTH}
                              value={newVipDisplayName}
                              onChange={(e) => setNewVipDisplayName(e.target.value)}
                              placeholder="Nome do cliente (opcional)"
                              aria-label="Nome opcional do usuário VIP"
                              className="h-10 rounded-xl border border-black/[0.08] bg-white/65 px-3.5 text-sm text-[#1d1d1f] placeholder-[#6e6e73] backdrop-blur-md focus:border-amber-500 focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:placeholder-[#98989d] dark:focus:border-amber-400"
                            />
                          </div>

                          <input
                            type="text"
                            maxLength={PLAN_LABEL_MAX_LENGTH}
                            value={newVipPlanLabel}
                            onChange={(e) => setNewVipPlanLabel(e.target.value)}
                            placeholder="Plano comprado (ex: VIP Mensal, VIP Anual — opcional)"
                            aria-label="Nome do plano VIP"
                            className="h-10 w-full rounded-xl border border-black/[0.08] bg-white/65 px-3.5 text-sm text-[#1d1d1f] placeholder-[#6e6e73] backdrop-blur-md focus:border-amber-500 focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:placeholder-[#98989d] dark:focus:border-amber-400"
                          />

                          <label className="flex cursor-pointer items-center gap-2.5 pt-0.5 text-xs text-[#3a3a3c] dark:text-[#d1d1d6]">
                            <input
                              type="checkbox"
                              checked={alsoAuthorizeSiteAccess}
                              onChange={(e) => setAlsoAuthorizeSiteAccess(e.target.checked)}
                              className="h-4 w-4 rounded accent-amber-500"
                            />
                            <span>Liberar acesso ao site automaticamente (se ainda não estiver autorizado)</span>
                          </label>

                          <button
                            type="submit"
                            disabled={savingVip}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 text-sm font-semibold text-black shadow-[0_6px_18px_rgba(245,158,11,0.3)] transition-opacity hover:opacity-95 disabled:opacity-60"
                          >
                            {savingVip ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Crown className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>
                              {savingVip ? 'Liberando VIP...' : 'Ativar VIP'}
                            </span>
                          </button>
                        </form>

                        {vipError && (
                          <p
                            role="alert"
                            className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                          >
                            {vipError}
                          </p>
                        )}

                        {vipSuccess && (
                          <p className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>{vipSuccess}</span>
                          </p>
                        )}
                      </div>

                      {/* VIP Accounts List */}
                      <div className="space-y-3">
                        <h3 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                          Contas com benefício VIP
                        </h3>

                        <ul className="space-y-2">
                          {/* Permanent Owner VIP Entry */}
                          <li className="flex flex-col justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 dark:border-amber-400/30 dark:bg-amber-500/12 sm:flex-row sm:items-center sm:gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-mono text-xs font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                                {normalizeEmail(ownerEmail) || OWNER_EMAIL}
                              </p>
                              <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                                Dono do projeto · Downloads liberados permanentemente
                              </p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 self-start text-xs font-semibold text-amber-700 dark:text-amber-300 sm:self-center">
                              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                              VIP Permanente
                            </span>
                          </li>

                          {loadingVips ? (
                            <li className="py-4 text-center text-xs text-[#6e6e73] dark:text-[#98989d]">
                              Carregando lista de usuários VIPs...
                            </li>
                          ) : vipUsers.length === 0 ? (
                            <li className="rounded-2xl border border-dashed border-black/[0.1] bg-black/[0.02] p-5 text-center text-xs text-[#6e6e73] dark:border-white/[0.1] dark:bg-white/[0.02] dark:text-[#98989d]">
                              Nenhum usuário VIP adicionado ainda. Adicione o e-mail do cliente acima após a compra do plano.
                            </li>
                          ) : (
                            vipUsers.map((entry) => (
                              <li
                                key={entry.emailLower}
                                className="flex flex-col justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/45 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03] sm:flex-row sm:items-center"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="truncate font-mono text-xs font-medium text-[#1d1d1f] dark:text-[#f2f3f5]">
                                      {entry.emailLower}
                                    </p>
                                    {entry.planLabel && (
                                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                        <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                                        {entry.planLabel}
                                      </span>
                                    )}
                                  </div>
                                  {entry.displayName && (
                                    <p className="mt-0.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                                      {entry.displayName}
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center justify-end gap-2 shrink-0">
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={entry.active}
                                    onClick={() => handleToggleVipActive(entry)}
                                    className={`inline-flex h-8 items-center rounded-xl border px-3 text-xs font-medium transition-colors ${
                                      entry.active
                                        ? 'border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                        : 'border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-300'
                                    }`}
                                  >
                                    {entry.active ? 'VIP Ativo' : 'VIP Pausado'}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveVipUser(entry.emailLower)
                                    }
                                    aria-label={`Remover VIP de ${entry.emailLower}`}
                                    title="Remover VIP"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.07] bg-white/50 text-[#6e6e73] transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-600 dark:border-white/[0.09] dark:bg-white/[0.05] dark:text-[#98989d] dark:hover:text-red-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </li>
                            ))
                          )}
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Add Authorized User Form */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                            Adicionar usuário autorizado
                          </h3>
                          <span className="font-mono text-xs text-[#6e6e73] tabular-nums dark:text-[#98989d]">
                            {allowedUsers.filter((u) => u.active).length + 1} ativos
                          </span>
                        </div>

                        <form onSubmit={handleAddAllowedUser} className="space-y-2.5">
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <input
                              type="email"
                              required
                              maxLength={EMAIL_MAX_LENGTH}
                              value={newEmail}
                              onChange={(e) => setNewEmail(e.target.value)}
                              placeholder="E-mail Google (ex: amigo@gmail.com)"
                              aria-label="E-mail Google do usuário autorizado"
                              className="h-10 rounded-xl border border-black/[0.08] bg-white/65 px-3.5 text-sm text-[#1d1d1f] placeholder-[#6e6e73] backdrop-blur-md focus:border-[#007aff] focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:placeholder-[#98989d] dark:focus:border-[#0a84ff]"
                            />
                            <input
                              type="text"
                              maxLength={DISPLAY_NAME_MAX_LENGTH}
                              value={newDisplayName}
                              onChange={(e) => setNewDisplayName(e.target.value)}
                              placeholder="Nome ou apelido (opcional)"
                              aria-label="Nome opcional do usuário"
                              className="h-10 rounded-xl border border-black/[0.08] bg-white/65 px-3.5 text-sm text-[#1d1d1f] placeholder-[#6e6e73] backdrop-blur-md focus:border-[#007aff] focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:placeholder-[#98989d] dark:focus:border-[#0a84ff]"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={savingUser}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#007aff] px-4 text-sm font-medium text-white shadow-[0_4px_14px_rgba(0,122,255,0.3)] transition-colors hover:bg-[#0062cc] disabled:opacity-60"
                          >
                            {savingUser ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <UserPlus className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>
                              {savingUser ? 'Liberando...' : 'Autorizar acesso'}
                            </span>
                          </button>
                        </form>

                        {accessError && (
                          <p
                            role="alert"
                            className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                          >
                            {accessError}
                          </p>
                        )}

                        {accessSuccess && (
                          <p className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>{accessSuccess}</span>
                          </p>
                        )}
                      </div>

                      {/* Authorized Accounts List */}
                      <div className="space-y-3">
                        <h3 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                          Contas com acesso ao REFLIX
                        </h3>

                        <ul className="space-y-2">
                          {/* Permanent Owner Entry */}
                          <li className="flex flex-col justify-between gap-2 rounded-2xl border border-[#007aff]/25 bg-[#007aff]/8 p-3.5 dark:border-[#0a84ff]/30 dark:bg-[#0a84ff]/12 sm:flex-row sm:items-center sm:gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-mono text-xs font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                                {normalizeEmail(ownerEmail) || OWNER_EMAIL}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#0066cc] dark:text-[#70b5ff]">
                                Dono do projeto · Acesso permanente
                              </p>
                            </div>
                            <span className="shrink-0 self-start text-xs font-medium text-[#0066cc] dark:text-[#70b5ff] sm:self-center">
                              Administrador
                            </span>
                          </li>

                          {loadingUsers ? (
                            <li className="py-4 text-center text-xs text-[#6e6e73] dark:text-[#98989d]">
                              Carregando lista de acesso...
                            </li>
                          ) : allowedUsers.length === 0 ? (
                            <li className="rounded-2xl border border-dashed border-black/[0.1] bg-black/[0.02] p-5 text-center text-xs text-[#6e6e73] dark:border-white/[0.1] dark:bg-white/[0.02] dark:text-[#98989d]">
                              Nenhum usuário convidado ainda. Apenas sua conta possui acesso no momento.
                            </li>
                          ) : (
                            allowedUsers.map((entry) => {
                              const hasActiveVip = vipUsers.some(
                                (vip) =>
                                  vip.emailLower === entry.emailLower && vip.active
                              );
                              return (
                                <li
                                  key={entry.emailLower}
                                  className="flex flex-col justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/45 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03] sm:flex-row sm:items-center"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="truncate font-mono text-xs font-medium text-[#1d1d1f] dark:text-[#f2f3f5]">
                                        {entry.emailLower}
                                      </p>
                                      {hasActiveVip && (
                                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                          <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                                          VIP
                                        </span>
                                      )}
                                    </div>
                                    {entry.displayName && (
                                      <p className="mt-0.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                                        {entry.displayName}
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-end gap-2 shrink-0">
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={entry.active}
                                      onClick={() => handleToggleUserActive(entry)}
                                      className={`inline-flex h-8 items-center rounded-xl border px-3 text-xs font-medium transition-colors ${
                                        entry.active
                                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                          : 'border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-300'
                                      }`}
                                    >
                                      {entry.active ? 'Ativo' : 'Bloqueado'}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveAllowedUser(entry.emailLower)
                                      }
                                      aria-label={`Remover acesso de ${entry.emailLower}`}
                                      title="Remover acesso"
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.07] bg-white/50 text-[#6e6e73] transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-600 dark:border-white/[0.09] dark:bg-white/[0.05] dark:text-[#98989d] dark:hover:text-red-400"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </li>
                              );
                            })
                          )}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Permanent Player Defaults (Screen Mode, Brightness, Audio Boost) */}
                  <div className="space-y-4 rounded-2xl border border-black/[0.07] bg-white/40 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                          {t.settingsPlayerDefaultsTitle}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                          {t.settingsPlayerDefaultsDesc}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updatePermanentPlayerPrefs(() => ({
                            ...DEFAULT_PLAYER_PREFERENCES,
                          }))
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white/60 px-2.5 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white/90 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:hover:bg-white/[0.12] whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.settingsResetPlayerDefaults}</span>
                      </button>
                    </div>

                    {/* Screen Mode */}
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d1d1f] dark:text-[#f2f3f5]">
                        <Maximize2 className="h-3.5 w-3.5 text-[#007aff] dark:text-[#70b5ff]" aria-hidden="true" />
                        <span>{t.settingsScreenModeLabel}</span>
                      </span>

                      <div
                        role="radiogroup"
                        aria-label={t.settingsScreenModeLabel}
                        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                      >
                        {screenModes.map((mode) => {
                          const selected = playerPrefs.fillMode === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              data-testid={`settings-screen-mode-${mode.id}`}
                              onClick={() =>
                                updatePermanentPlayerPrefs((prev) => ({
                                  ...prev,
                                  fillMode: mode.id,
                                }))
                              }
                              className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors ${
                                selected
                                  ? 'border-[#007aff]/60 bg-[#007aff]/12 text-[#1d1d1f] dark:border-[#0a84ff]/70 dark:bg-[#0a84ff]/20 dark:text-[#f2f3f5]'
                                  : 'border-black/[0.07] bg-white/55 text-[#6e6e73] hover:bg-white/85 hover:text-[#1d1d1f] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#98989d] dark:hover:bg-white/[0.08] dark:hover:text-[#f2f3f5]'
                              }`}
                            >
                              <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                                {mode.label}
                              </span>
                              <span className="mt-0.5 text-[11px] opacity-80">
                                {mode.desc}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Default Brightness & Audio Boost */}
                    <div className="grid gap-4 pt-1 sm:grid-cols-2">
                      {/* Brightness */}
                      <div className="space-y-2 rounded-xl border border-black/[0.06] bg-white/50 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="settings-brightness-slider"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d1d1f] dark:text-[#f2f3f5]"
                          >
                            <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                            <span>{t.settingsBrightnessLabel}</span>
                          </label>
                          <span
                            data-testid="settings-brightness-value"
                            className="font-mono text-xs font-semibold tabular-nums text-[#1d1d1f] dark:text-[#f2f3f5]"
                          >
                            {playerPrefs.brightnessPercent}%
                          </span>
                        </div>

                        <input
                          id="settings-brightness-slider"
                          type="range"
                          min={MIN_BRIGHTNESS_PERCENT}
                          max={MAX_BRIGHTNESS_PERCENT}
                          step={5}
                          value={playerPrefs.brightnessPercent}
                          onChange={(e) =>
                            updatePermanentPlayerPrefs((prev) => ({
                              ...prev,
                              brightnessPercent: Number(e.target.value),
                            }))
                          }
                          className="h-2 w-full cursor-pointer accent-amber-500"
                        />

                        <div className="grid grid-cols-4 gap-1">
                          {BRIGHTNESS_PRESETS.map((preset) => {
                            const active = playerPrefs.brightnessPercent === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  updatePermanentPlayerPrefs((prev) => ({
                                    ...prev,
                                    brightnessPercent: preset,
                                  }))
                                }
                                className={`h-7 rounded-lg border font-mono text-[11px] font-medium tabular-nums transition-colors ${
                                  active
                                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-800 dark:text-amber-200'
                                    : 'border-black/[0.06] bg-white/60 text-[#6e6e73] hover:text-[#1d1d1f] dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-[#98989d] dark:hover:text-white'
                                }`}
                              >
                                {preset}%
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Audio Boost */}
                      <div className="space-y-2 rounded-xl border border-black/[0.06] bg-white/50 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="settings-audioboost-slider"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d1d1f] dark:text-[#f2f3f5]"
                          >
                            <Volume2 className="h-3.5 w-3.5 text-[#007aff] dark:text-[#38bdf8]" aria-hidden="true" />
                            <span>{t.settingsAudioBoostLabel}</span>
                          </label>
                          <span
                            data-testid="settings-audioboost-value"
                            className="font-mono text-xs font-semibold tabular-nums text-[#1d1d1f] dark:text-[#f2f3f5]"
                          >
                            {playerPrefs.volumePercent}%
                          </span>
                        </div>

                        <input
                          id="settings-audioboost-slider"
                          type="range"
                          min={MIN_VOLUME_PERCENT}
                          max={MAX_VOLUME_PERCENT}
                          step={5}
                          value={playerPrefs.volumePercent}
                          onChange={(e) =>
                            updatePermanentPlayerPrefs((prev) => ({
                              ...prev,
                              volumePercent: Number(e.target.value),
                            }))
                          }
                          className="h-2 w-full cursor-pointer accent-[#007aff]"
                        />

                        <div className="grid grid-cols-4 gap-1">
                          {VOLUME_BOOST_PRESETS.map((preset) => {
                            const active = playerPrefs.volumePercent === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  updatePermanentPlayerPrefs((prev) => ({
                                    ...prev,
                                    volumePercent: preset,
                                  }))
                                }
                                className={`h-7 rounded-lg border font-mono text-[11px] font-medium tabular-nums transition-colors ${
                                  active
                                    ? 'border-[#007aff]/60 bg-[#007aff]/15 text-[#0066cc] dark:border-[#38bdf8]/60 dark:bg-sky-500/20 dark:text-sky-200'
                                    : 'border-black/[0.06] bg-white/60 text-[#6e6e73] hover:text-[#1d1d1f] dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-[#98989d] dark:hover:text-white'
                                }`}
                              >
                                {preset}%
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Multi-Country Language Selector */}
                  <div className="space-y-3 rounded-2xl border border-black/[0.07] bg-white/40 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                          <Globe className="h-4 w-4 text-[#007aff] dark:text-[#70b5ff]" aria-hidden="true" />
                          <span>{t.settingsLanguageTitle}</span>
                        </h3>
                        <p className="mt-0.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                          {t.settingsLanguageDesc}
                        </p>
                      </div>

                      <select
                        aria-label={t.settingsLanguageTitle}
                        data-testid="settings-language-select"
                        value={language}
                        onChange={(e) =>
                          setLanguage(e.target.value as SupportedLanguage)
                        }
                        className="h-9 rounded-xl border border-black/[0.1] bg-white/80 px-3 text-xs font-semibold text-[#1d1d1f] focus:border-[#007aff] focus:outline-none dark:border-white/[0.12] dark:bg-[#1a1c22] dark:text-[#f2f3f5]"
                      >
                        {SUPPORTED_LANGUAGES.map((entry) => (
                          <option
                            key={entry.code}
                            value={entry.code}
                            className="bg-white text-[#1d1d1f] dark:bg-[#1a1c22] dark:text-[#f2f3f5]"
                          >
                            {entry.country} · {entry.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                      {SUPPORTED_LANGUAGES.map((entry) => {
                        const active = language === entry.code;
                        return (
                          <button
                            key={entry.code}
                            type="button"
                            data-testid={`settings-lang-${entry.code}`}
                            onClick={() => setLanguage(entry.code)}
                            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                              active
                                ? 'border-[#007aff]/60 bg-[#007aff]/12 font-semibold text-[#0066cc] dark:border-[#0a84ff]/70 dark:bg-[#0a84ff]/20 dark:text-[#70b5ff]'
                                : 'border-black/[0.06] bg-white/55 text-[#3a3a3c] hover:bg-white/85 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#d1d1d6] dark:hover:bg-white/[0.09]'
                            }`}
                          >
                            <span className="font-mono text-[10px] font-bold opacity-75">
                              {entry.country}
                            </span>
                            <span className="truncate">{entry.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Taste Profile Summary & Reset */}
                  {onResetTasteProfile && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/40 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
                      <div className="flex items-center gap-2 text-xs text-[#3a3a3c] dark:text-[#d1d1d6]">
                        <Sparkles className="h-4 w-4 text-[#007aff] dark:text-[#70b5ff]" aria-hidden="true" />
                        {dominantTasteGenreLabel ? (
                          <span>
                            {t.tasteProfileDetected}{' '}
                            <strong className="font-semibold text-[#1d1d1f] dark:text-white">
                              {dominantTasteGenreLabel}
                            </strong>
                          </span>
                        ) : (
                          <span>{t.tasteProfileEmpty}</span>
                        )}
                      </div>

                      {dominantTasteGenreLabel && (
                        <button
                          type="button"
                          onClick={onResetTasteProfile}
                          className="inline-flex h-8 items-center rounded-xl border border-black/[0.08] bg-white/60 px-3 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white/90 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:hover:bg-white/[0.12]"
                        >
                          {t.tasteResetLabel}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Install Stremio Addon Form */}
                  <div className="space-y-3 border-t border-black/[0.08] pt-5 dark:border-white/[0.08]">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                        {t.settingsInstallAddonTitle}
                      </h3>
                      <span className="font-mono text-xs text-[#6e6e73] tabular-nums dark:text-[#98989d]">
                        {addons.length}{' '}
                        {addons.length === 1
                          ? t.settingsInstalledCountSingular
                          : t.settingsInstalledCountPlural}
                      </span>
                    </div>

                    <form
                      onSubmit={handleInstallSubmit}
                      className="flex flex-col gap-2 sm:flex-row"
                    >
                      <input
                        type="text"
                        value={manifestInput}
                        onChange={(e) => setManifestInput(e.target.value)}
                        placeholder="https://exemplo.com/manifest.json ou stremio://..."
                        aria-label={t.settingsInstallAddonTitle}
                        className="h-10 flex-1 rounded-xl border border-black/[0.08] bg-white/65 px-3.5 text-sm text-[#1d1d1f] placeholder-[#6e6e73] backdrop-blur-md transition-colors focus:border-[#007aff] focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:placeholder-[#98989d] dark:focus:border-[#0a84ff]"
                      />
                      <button
                        type="submit"
                        disabled={installing}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#007aff] px-4 text-sm font-medium text-white shadow-[0_4px_14px_rgba(0,122,255,0.3)] transition-colors hover:bg-[#0062cc] disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        {installing ? (
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>
                          {installing ? '...' : t.settingsInstallAddonTitle}
                        </span>
                      </button>
                    </form>

                    {errorMsg && (
                      <p
                        role="alert"
                        className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                      >
                        {errorMsg}
                      </p>
                    )}

                    {successMsg && (
                      <p className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{successMsg}</span>
                      </p>
                    )}
                  </div>

                  {/* Installed Addons List */}
                  <div className="space-y-3">
                    <h3 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                      {t.settingsInstalledAddonsTitle}
                    </h3>

                    {addons.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-black/[0.1] bg-black/[0.02] p-6 text-center dark:border-white/[0.1] dark:bg-white/[0.02]">
                        <Puzzle
                          className="mx-auto h-7 w-7 text-[#6e6e73] dark:text-[#98989d]"
                          aria-hidden="true"
                        />
                        <p className="mt-2 text-sm font-medium text-[#1d1d1f] dark:text-[#f2f3f5]">
                          {t.settingsNoAddonsTitle}
                        </p>
                        <p className="mt-1 text-xs text-[#6e6e73] dark:text-[#98989d]">
                          {t.settingsNoAddonsHint}
                        </p>
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {addons.map((addon) => (
                          <li
                            key={addon.id}
                            className="flex flex-col justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/45 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03] sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/[0.07] bg-white/70 dark:border-white/[0.1] dark:bg-white/[0.06]">
                                {addon.logo ? (
                                  <img
                                    src={addon.logo}
                                    alt={`Ícone ${addon.name}`}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-contain p-1"
                                  />
                                ) : (
                                  <Puzzle
                                    className="h-5 w-5 text-[#6e6e73] dark:text-[#98989d]"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                                    {addon.name}
                                  </span>
                                  <span className="font-mono text-[11px] text-[#6e6e73] dark:text-[#98989d]">
                                    v{addon.version}
                                  </span>
                                </div>

                                {addon.description && (
                                  <p className="mt-0.5 line-clamp-2 text-xs text-[#6e6e73] dark:text-[#98989d]">
                                    {addon.description}
                                  </p>
                                )}

                                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6e6e73] dark:text-[#98989d]">
                                  <span>
                                    {addon.resources.length > 0
                                      ? addon.resources.join(', ')
                                      : 'stream'}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="max-w-[240px] truncate">
                                    {addon.baseUrl}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 shrink-0">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={addon.enabled}
                                onClick={() => onToggleAddon(addon.id)}
                                className={`inline-flex h-8 items-center rounded-xl border px-3 text-xs font-medium transition-colors ${
                                  addon.enabled
                                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'border-black/[0.08] bg-black/[0.04] text-[#6e6e73] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#98989d]'
                                }`}
                              >
                                {addon.enabled ? 'ON' : 'OFF'}
                              </button>

                              <button
                                type="button"
                                onClick={() => onRemoveAddon(addon.id)}
                                aria-label={addon.name}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.07] bg-white/50 text-[#6e6e73] transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-600 dark:border-white/[0.09] dark:bg-white/[0.05] dark:text-[#98989d] dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Appearance Preferences */}
                  <div className="border-t border-black/[0.08] pt-5 dark:border-white/[0.08]">
                    <div className="space-y-4">
                      <PWAInstallButton variant="settings-card" />

                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
                          {t.settingsThemeLabel}
                        </span>
                        <div className="flex items-center gap-1 rounded-xl border border-black/[0.06] bg-black/[0.03] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
                          <button
                            type="button"
                            onClick={() => {
                              if (!isDark) onToggleTheme();
                            }}
                            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                              isDark
                                ? 'glass-active-pill text-[#f2f3f5]'
                                : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                            }`}
                          >
                            {t.settingsThemeDark}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (isDark) onToggleTheme();
                            }}
                            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                              !isDark
                                ? 'glass-active-pill text-[#1d1d1f]'
                                : 'text-[#98989d] hover:text-[#f2f3f5]'
                            }`}
                          >
                            {t.settingsThemeLight}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
