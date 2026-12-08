import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ContinueWatchingSection } from './components/ContinueWatchingSection';
import { CuratedBrowseSections } from './components/CuratedBrowseSections';
import { DevCatalogPreview } from './components/DevCatalogPreview';
import { DevPlayerPreview } from './components/DevPlayerPreview';
import {
  FeaturedSpotlight,
  FeaturedSpotlightSkeleton,
} from './components/FeaturedSpotlight';
import { FloatingHeader } from './components/FloatingHeader';
import { MediaCard } from './components/MediaCard';
import { MediaInfoModal } from './components/MediaInfoModal';
import { PlatformShowcaseView } from './components/PlatformShowcaseView';
import { PrivateLoginScreen } from './components/PrivateLoginScreen';
import {
  ProfileGateScreen,
  type SaveProfilePayload,
} from './components/ProfileGateScreen';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import { StreamingPlatformsRail } from './components/StreamingPlatformsRail';
import { TopTenSection } from './components/TopTenSection';
import { WatchView } from './components/WatchView';
import { DEFAULT_AVATAR_ID } from './data/profileAvatars';
import { useLanguage } from './i18n/LanguageContext';
import { normalizeLanguageCode } from './i18n/translations';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import type {
  CatalogResponse,
  ContinueWatchingItem,
  MediaItem,
  NavSection,
  StreamingPlatformSlug,
  StremioAddon,
  UserProfile,
} from './types/media';
import {
  MAX_PROFILES_PER_ACCOUNT,
  PIN_HASH_PATTERN,
  getScopedStorageKey,
  isOwnerAccount,
  isValidAvatarId,
  isValidEmailAddress,
  isValidTmdbAvatarUrl,
  isVipAccount,
  normalizeEmail,
  resolveProfileSettings,
  sanitizeProfileDocId,
  sanitizeProfileName,
} from './utils/accessControl';
import {
  loadContinueWatching,
  removeContinueWatching,
  upsertContinueWatching,
} from './utils/continueWatching';
import {
  filterKidsSafeItems,
  isKidsSafeMedia,
} from './utils/kidsFilter';
import { filterMediaCatalog, getMediaKey } from './utils/media';
import { getPlatformBySlug } from './utils/platforms';
import {
  clearDefaultAddonDismissed,
  ensureDefaultMemberAddons,
  loadInstalledAddons,
  markDefaultAddonDismissed,
} from './utils/stremio';
import {
  createEmptyTasteProfile,
  parseTasteProfile,
  recordTasteInteraction,
  saveTasteProfile,
  type TasteProfile,
} from './utils/tasteProfile';
import { collectUniqueGateBackdrops } from './utils/profileGateUtils';

const WATCHLIST_STORAGE_KEY = 'reflix:watchlist:v1';
const CONTINUE_WATCHING_LEGACY_KEY = 'reflix:continue-watching:v1';
const THEME_STORAGE_KEY = 'reflix:theme:v5';

function loadScopedJson<T>(scopedKey: string, legacyValue: T): T {
  try {
    const raw = localStorage.getItem(scopedKey);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // Ignore parse errors
  }
  return legacyValue;
}

function loadLegacyWatchlist(): MediaItem[] {
  try {
    const raw =
      localStorage.getItem(WATCHLIST_STORAGE_KEY) ??
      localStorage.getItem('cinestudio:watchlist:v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MediaItem[]) : [];
  } catch {
    return [];
  }
}

function loadInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light') return false;
    if (saved === 'dark') return true;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

export default function App() {
  const { language, setLanguage, t } = useLanguage();
  const [isDark, setIsDark] = useState<boolean>(loadInitialTheme);

  // Firebase Auth & Private Allowlist Gate State
  const [introSplashDone, setIntroSplashDone] = useState<boolean>(false);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [accessStatus, setAccessStatus] = useState<
    'loading' | 'authorized' | 'denied'
  >('loading');
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [vipAccessActive, setVipAccessActive] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIntroSplashDone(true);
    }, 950);
    return () => window.clearTimeout(timer);
  }, []);

  // Profiles State
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState<boolean>(false);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [profileGateManageMode, setProfileGateManageMode] =
    useState<boolean>(false);
  const seededDefaultProfileRef = useRef<string | null>(null);

  // Atmospheric sharp backdrop carousel for login / profile gate
  const [gateBackdrops, setGateBackdrops] = useState<string[]>([]);

  // Catalog & Player State
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [selectedPlatform, setSelectedPlatform] =
    useState<StreamingPlatformSlug | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [catalogItems, setCatalogItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [watchlist, setWatchlist] = useState<MediaItem[]>([]);
  const [continueWatching, setContinueWatching] = useState<
    ContinueWatchingItem[]
  >([]);
  const [tasteProfile, setTasteProfile] = useState<TasteProfile>(
    createEmptyTasteProfile
  );
  const tasteRecordedKeysRef = useRef<Set<string>>(new Set());
  const [infoModalItem, setInfoModalItem] = useState<MediaItem | null>(null);
  const [installedAddons, setInstalledAddons] = useState<StremioAddon[]>(
    loadInstalledAddons
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<
    'addons' | 'access'
  >('addons');
  const [activePlayback, setActivePlayback] = useState<{
    item: MediaItem;
    season?: number;
    episode?: number;
    resumeTime?: number;
    openDownloadOnMount?: boolean;
  } | null>(null);
  const activeMedia = activePlayback?.item ?? null;

  const isOwner = useMemo(
    () =>
      Boolean(
        firebaseUser &&
          isOwnerAccount(
          firebaseUser.email,
          firebaseUser.emailVerified,
          firebaseUser.providerData.map((provider) => provider.providerId)
        )
      ),
    [firebaseUser]
  );

  const isVip = useMemo(
    () => isVipAccount({ isOwner, vipRecordActive: vipAccessActive }),
    [isOwner, vipAccessActive]
  );

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId]
  );

  const isKidsProfile = Boolean(activeProfile?.isKids);

  const activeProfileSettings = useMemo(
    () => resolveProfileSettings(activeProfile),
    [activeProfile]
  );

  const lastSyncedProfileLangKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeProfile) {
      lastSyncedProfileLangKeyRef.current = null;
      return;
    }
    const syncKey = `${activeProfile.id}:${activeProfileSettings.displayLanguage}`;
    if (lastSyncedProfileLangKeyRef.current !== syncKey) {
      lastSyncedProfileLangKeyRef.current = syncKey;
      setLanguage(normalizeLanguageCode(activeProfileSettings.displayLanguage));
    }
  }, [activeProfile, activeProfileSettings.displayLanguage, setLanguage]);

  const selectedPlatformConfig = useMemo(
    () => getPlatformBySlug(selectedPlatform),
    [selectedPlatform]
  );

  // Sync dark class on <html>
  useEffect(() => {
    if (
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('catalog-preview') === '1'
    ) {
      return;
    }
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Fetch sharp movie & TV backdrops for Login / Profile Gate carousel
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch(`/api/top10?type=movie&lang=${encodeURIComponent(language)}`).then((res) =>
        res.ok ? (res.json() as Promise<{ items?: MediaItem[] }>) : null
      ),
      fetch(`/api/top10?type=tv&lang=${encodeURIComponent(language)}`).then((res) =>
        res.ok ? (res.json() as Promise<{ items?: MediaItem[] }>) : null
      ),
    ])
      .then((results) => {
        if (!active) return;
        const movieItems =
          results[0].status === 'fulfilled' ? (results[0].value?.items ?? []) : [];
        const tvItems =
          results[1].status === 'fulfilled' ? (results[1].value?.items ?? []) : [];
        const interleaved: MediaItem[] = [];
        const maxLen = Math.max(movieItems.length, tvItems.length);
        for (let i = 0; i < maxLen; i += 1) {
          if (movieItems[i]) interleaved.push(movieItems[i]);
          if (tvItems[i]) interleaved.push(tvItems[i]);
        }
        const collected = collectUniqueGateBackdrops(interleaved, 12);
        if (collected.length > 0) {
          setGateBackdrops(collected);
        }
      })
      .catch(() => {
        // Optional ambient backdrop carousel
      });
    return () => {
      active = false;
    };
  }, [language]);

  // Complete Google OAuth redirect sign-in after returning to the app.
  useEffect(() => {
    let mounted = true;

    getRedirectResult(auth)
      .then((result) => {
        if (!mounted || !result?.user) return;
        // Apply the redirect result immediately; the auth-state listener remains
        // responsible for subsequent refreshes and persistence changes.
        setFirebaseUser(result.user);
        setAuthError(null);
      })
      .catch((err: unknown) => {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        console.error('Firebase redirect sign-in failed:', err);
        if (!mounted) return;
        if (code === 'auth/unauthorized-domain') {
          setAuthError('Domínio não autorizado no Firebase Authentication. Confira os domínios autorizados do projeto.');
        } else if (code === 'auth/operation-not-allowed') {
          setAuthError('O provedor Google não está habilitado no Firebase Authentication.');
        } else if (code === 'auth/network-request-failed') {
          setAuthError('Falha de conexão ao concluir o login Google. Verifique a conexão e tente novamente.');
        } else if (code === 'auth/invalid-credential') {
          setAuthError('O Google retornou uma credencial inválida. Tente entrar novamente.');
        } else {
          setAuthError(`Falha ao concluir o login Google (${code || 'erro sem código'}). Tente novamente.`);
        }
      })
      .finally(() => {
        if (mounted) setSigningIn(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Listen to Firebase Auth state & verify private allowlist
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      // Keep redirect/popup errors visible when Firebase reports signed-out.
      // Clear stale errors only after an authenticated user is actually received.
      if (user) setAuthError(null);

      if (!user) {
        setAccessStatus('denied');
        setProfiles([]);
        setActiveProfileId(null);
        seededDefaultProfileRef.current = null;
        setAuthReady(true);
        return;
      }

      setAccessStatus('loading');
      setAuthReady(true);

      const ownerMatch = isOwnerAccount(
        user.email,
        user.emailVerified,
        user.providerData.map((provider) => provider.providerId)
      );
      if (ownerMatch) {
        setAccessStatus('authorized');
        return;
      }

      if (!user.emailVerified || !isValidEmailAddress(user.email)) {
        setAccessStatus('denied');
        return;
      }

      const emailLower = normalizeEmail(user.email);
      try {
        const allowSnap = await getDoc(doc(db, 'allowed_users', emailLower));
        if (allowSnap.exists() && allowSnap.data()?.active === true) {
          setAccessStatus('authorized');
        } else {
          setAccessStatus('denied');
        }
      } catch {
        // Non-authorized accounts are denied by Firestore rules
        setAccessStatus('denied');
      }
    });

    return () => unsubscribe();
  }, []);

  // Listen to user's VIP download entitlement in Firestore
  useEffect(() => {
    if (!authReady || !firebaseUser || accessStatus !== 'authorized') {
      setVipAccessActive(false);
      return;
    }
    if (isOwner) {
      setVipAccessActive(true);
      return;
    }
    if (!firebaseUser.emailVerified || !isValidEmailAddress(firebaseUser.email)) {
      setVipAccessActive(false);
      return;
    }

    const emailLower = normalizeEmail(firebaseUser.email);
    const vipDocRef = doc(db, 'vip_users', emailLower);
    const unsubscribe = onSnapshot(
      vipDocRef,
      (docSnap) => {
        setVipAccessActive(docSnap.exists() && docSnap.data()?.active === true);
      },
      () => {
        setVipAccessActive(false);
      }
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser, accessStatus, isOwner]);

  // Listen to authorized user's profiles in Firestore
  useEffect(() => {
    if (!authReady || !firebaseUser || accessStatus !== 'authorized') {
      setProfiles([]);
      setLoadingProfiles(false);
      return;
    }

    setLoadingProfiles(true);
    const profilesPath = `users/${firebaseUser.uid}/profiles`;
    const profilesQuery = query(
      collection(db, 'users', firebaseUser.uid, 'profiles'),
      where('ownerUid', '==', firebaseUser.uid)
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
      return Number.MAX_SAFE_INTEGER;
    };

    const unsubscribe = onSnapshot(
      profilesQuery,
      async (snapshot) => {
        if (snapshot.empty) {
          if (seededDefaultProfileRef.current !== firebaseUser.uid) {
            seededDefaultProfileRef.current = firebaseUser.uid;
            const defaultName =
              sanitizeProfileName(
                firebaseUser.displayName?.split(' ')[0] || 'Principal'
              ) || 'Principal';
            try {
              await setDoc(
                doc(db, 'users', firebaseUser.uid, 'profiles', 'default'),
                {
                  ownerUid: firebaseUser.uid,
                  name: defaultName,
                  avatarId: DEFAULT_AVATAR_ID,
                  isKids: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }
              );
            } catch (err) {
              handleFirestoreError(
                err,
                OperationType.CREATE,
                `${profilesPath}/default`
              );
            }
          }
          setProfiles([]);
          setLoadingProfiles(false);
          return;
        }

        const loaded: UserProfile[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              ownerUid: String(data.ownerUid || firebaseUser.uid),
              name: String(data.name || 'Perfil'),
              avatarId: String(data.avatarId || DEFAULT_AVATAR_ID),
              avatarUrl: isValidTmdbAvatarUrl(data.avatarUrl)
                ? data.avatarUrl
                : null,
              isKids: Boolean(data.isKids),
              isLocked: Boolean(data.isLocked),
              pinHash:
                typeof data.pinHash === 'string' &&
                PIN_HASH_PATTERN.test(data.pinHash)
                  ? data.pinHash
                  : null,
              displayLanguage:
                typeof data.displayLanguage === 'string'
                  ? data.displayLanguage
                  : undefined,
              subtitleLanguage:
                typeof data.subtitleLanguage === 'string'
                  ? data.subtitleLanguage
                  : undefined,
              autoplayNextEpisode:
                typeof data.autoplayNextEpisode === 'boolean'
                  ? data.autoplayNextEpisode
                  : undefined,
              autoplayPreviews:
                typeof data.autoplayPreviews === 'boolean'
                  ? data.autoplayPreviews
                  : undefined,
              autoSkipIntro:
                typeof data.autoSkipIntro === 'boolean'
                  ? data.autoSkipIntro
                  : undefined,
              dataUsage:
                data.dataUsage === 'low' ||
                data.dataUsage === 'medium' ||
                data.dataUsage === 'high'
                  ? data.dataUsage
                  : undefined,
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          })
          .sort(
            (a, b) =>
              getTimestampMillis(a.createdAt) - getTimestampMillis(b.createdAt)
          );

        setProfiles(loaded);
        setLoadingProfiles(false);

        setActiveProfileId((prev) => {
          if (prev && loaded.some((p) => p.id === prev)) return prev;
          try {
            const remembered = sessionStorage.getItem(
              `reflix:active-profile:${firebaseUser.uid}`
            );
            if (remembered && loaded.some((p) => p.id === remembered)) {
              return remembered;
            }
          } catch {
            // Ignore storage errors
          }
          return null;
        });
      },
      (err) => {
        setLoadingProfiles(false);
        handleFirestoreError(err, OperationType.LIST, profilesPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser, accessStatus]);

  // Load & persist user-scoped Stremio addons and profile-scoped watchlist/continue watching
  useEffect(() => {
    if (!firebaseUser || accessStatus !== 'authorized') return;
    const addonsKey = getScopedStorageKey('addons', firebaseUser.uid);
    const loaded = loadScopedJson(addonsKey, loadInstalledAddons());
    setInstalledAddons(ensureDefaultMemberAddons(loaded));
  }, [firebaseUser, accessStatus]);

  useEffect(() => {
    if (!firebaseUser || accessStatus !== 'authorized') return;
    try {
      localStorage.setItem(
        getScopedStorageKey('addons', firebaseUser.uid),
        JSON.stringify(ensureDefaultMemberAddons(installedAddons))
      );
    } catch {
      // Ignore storage errors
    }
  }, [installedAddons, firebaseUser, accessStatus]);

  useEffect(() => {
    if (!firebaseUser || !activeProfile) {
      setWatchlist([]);
      setContinueWatching([]);
      setTasteProfile(createEmptyTasteProfile());
      tasteRecordedKeysRef.current.clear();
      return;
    }

    const watchlistKey = getScopedStorageKey(
      'watchlist',
      firebaseUser.uid,
      activeProfile.id
    );
    const continueKey = getScopedStorageKey(
      'continue-watching',
      firebaseUser.uid,
      activeProfile.id
    );
    const tasteKey = getScopedStorageKey(
      'taste-profile',
      firebaseUser.uid,
      activeProfile.id
    );

    const isPrimary = profiles[0]?.id === activeProfile.id;
    setWatchlist(
      loadScopedJson(watchlistKey, isPrimary ? loadLegacyWatchlist() : [])
    );
    setContinueWatching(
      loadScopedJson(
        continueKey,
        isPrimary ? loadContinueWatching() : []
      )
    );
    tasteRecordedKeysRef.current.clear();
    try {
      setTasteProfile(parseTasteProfile(localStorage.getItem(tasteKey)));
    } catch {
      setTasteProfile(createEmptyTasteProfile());
    }
  }, [firebaseUser, activeProfile, profiles]);

  useEffect(() => {
    if (!firebaseUser || !activeProfile) return;
    try {
      localStorage.setItem(
        getScopedStorageKey('watchlist', firebaseUser.uid, activeProfile.id),
        JSON.stringify(watchlist)
      );
    } catch {
      // Ignore storage errors
    }
  }, [watchlist, firebaseUser, activeProfile]);

  useEffect(() => {
    if (!firebaseUser || !activeProfile) return;
    try {
      localStorage.setItem(
        getScopedStorageKey(
          'continue-watching',
          firebaseUser.uid,
          activeProfile.id
        ),
        JSON.stringify(continueWatching)
      );
    } catch {
      // Ignore storage errors
    }
  }, [continueWatching, firebaseUser, activeProfile]);

  useEffect(() => {
    if (!firebaseUser || !activeProfile) return;
    saveTasteProfile(
      tasteProfile,
      getScopedStorageKey('taste-profile', firebaseUser.uid, activeProfile.id)
    );
  }, [tasteProfile, firebaseUser, activeProfile]);

  // Escape exits watch view
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && activeMedia) {
        setActivePlayback(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMedia]);

  // Debounce search input slightly for smooth typing
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Reset to page 1 when filters or kids profile change
  useEffect(() => {
    setPage(1);
  }, [activeSection, debouncedQuery, reloadNonce, isKidsProfile]);

  // Fetch catalog when authorized & inside a profile
  useEffect(() => {
    if (accessStatus !== 'authorized' || !activeProfile) return;
    if (activeSection === 'watchlist') {
      setLoading(false);
      setLoadingMore(false);
      setError(null);
      return;
    }

    let cancelled = false;
    if (page === 1) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    setError(null);

    const params = new URLSearchParams();
    params.set('category', activeSection);
    params.set('page', String(page));
    params.set('lang', language);
    if (isKidsProfile) {
      params.set('kids', '1');
    }
    if (debouncedQuery) {
      params.set('query', debouncedQuery);
    }

    fetch(`/api/catalog?${params.toString()}`)
      .then((res) => {
        if (!res.ok) {
          throw new Error('Não foi possível carregar o catálogo.');
        }
        return res.json() as Promise<CatalogResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        const rawIncoming = data.items ?? [];
        const incoming = isKidsProfile
          ? filterKidsSafeItems(rawIncoming)
          : rawIncoming;
        setTotalPages(data.totalPages || 1);
        setCatalogItems((prev) => {
          if (page === 1) return incoming;
          const seen = new Set(prev.map((entry) => getMediaKey(entry)));
          const uniqueIncoming = incoming.filter(
            (entry) => !seen.has(getMediaKey(entry))
          );
          return [...prev, ...uniqueIncoming];
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Erro ao carregar títulos do catálogo.'
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setLoadingMore(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    accessStatus,
    activeProfile,
    isKidsProfile,
    activeSection,
    debouncedQuery,
    page,
    reloadNonce,
    language,
  ]);

  const isEmbeddedIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const handleGoogleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-blocked' && !isEmbeddedIframe) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          console.error('Firebase redirect fallback failed:', redirectErr);
        }
      }
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Login cancelado antes da conclusão.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'O navegador bloqueou a janela de login. Permita pop-ups ou abra o app em uma nova aba.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('Este endereço ainda não está autorizado no Firebase Authentication.');
      } else {
        console.error('Firebase Google sign-in failed:', err);
        setAuthError('Não foi possível entrar com sua conta Google. Verifique a configuração do Firebase e tente novamente.');
      }
    } finally {
      setSigningIn(false);
    }
  }, [isEmbeddedIframe]);

  const handleSwitchGoogleAccount = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signOut(auth);
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-blocked' && !isEmbeddedIframe) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          console.error('Firebase redirect switch fallback failed:', redirectErr);
        }
      }
      console.error('Firebase Google account switch failed:', err);
      setAuthError('Não foi possível trocar de conta Google.');
    } finally {
      setSigningIn(false);
    }
  }, [isEmbeddedIframe]);

  const handleSignOut = useCallback(async () => {
    if (firebaseUser) {
      try {
        sessionStorage.removeItem(`reflix:active-profile:${firebaseUser.uid}`);
      } catch {
        // Ignore
      }
    }
    setActivePlayback(null);
    setSettingsOpen(false);
    setActiveProfileId(null);
    await signOut(auth);
  }, [firebaseUser]);

  const handleSelectProfile = useCallback(
    (profile: UserProfile) => {
      if (firebaseUser) {
        try {
          sessionStorage.setItem(
            `reflix:active-profile:${firebaseUser.uid}`,
            profile.id
          );
        } catch {
          // Ignore
        }
      }
      setProfileGateManageMode(false);
      setSelectedPlatform(null);
      setActivePlayback(null);
      setActiveProfileId(profile.id);
    },
    [firebaseUser]
  );

  const handleSaveProfile = useCallback(
    async (input: SaveProfilePayload) => {
      if (!firebaseUser) return;
      const cleanName = sanitizeProfileName(input.name);
      if (!cleanName) {
        throw new Error('Nome do perfil inválido.');
      }
      const cleanAvatar = isValidAvatarId(input.avatarId)
        ? input.avatarId
        : DEFAULT_AVATAR_ID;
      const cleanAvatarUrl = isValidTmdbAvatarUrl(input.avatarUrl)
        ? input.avatarUrl
        : null;
      const cleanPinHash =
        input.isLocked &&
        typeof input.pinHash === 'string' &&
        PIN_HASH_PATTERN.test(input.pinHash)
          ? input.pinHash
          : null;
      const cleanLocked = Boolean(input.isLocked && cleanPinHash);

      if (!input.id && profiles.length >= MAX_PROFILES_PER_ACCOUNT) {
        throw new Error(
          `Limite máximo de ${MAX_PROFILES_PER_ACCOUNT} perfis por conta.`
        );
      }

      const profileDocId = input.id
        ? sanitizeProfileDocId(input.id)
        : sanitizeProfileDocId(`p_${Date.now()}`);
      const path = `users/${firebaseUser.uid}/profiles/${profileDocId}`;

      try {
        if (input.id) {
          await updateDoc(
            doc(db, 'users', firebaseUser.uid, 'profiles', profileDocId),
            {
              name: cleanName,
              avatarId: cleanAvatar,
              avatarUrl: cleanAvatarUrl,
              isKids: Boolean(input.isKids),
              isLocked: cleanLocked,
              pinHash: cleanPinHash,
              displayLanguage: input.displayLanguage,
              subtitleLanguage: input.subtitleLanguage,
              autoplayNextEpisode: Boolean(input.autoplayNextEpisode),
              autoplayPreviews: Boolean(input.autoplayPreviews),
              autoSkipIntro: Boolean(input.autoSkipIntro),
              dataUsage: input.dataUsage,
              updatedAt: serverTimestamp(),
            }
          );
        } else {
          await setDoc(
            doc(db, 'users', firebaseUser.uid, 'profiles', profileDocId),
            {
              ownerUid: firebaseUser.uid,
              name: cleanName,
              avatarId: cleanAvatar,
              avatarUrl: cleanAvatarUrl,
              isKids: Boolean(input.isKids),
              isLocked: cleanLocked,
              pinHash: cleanPinHash,
              displayLanguage: input.displayLanguage,
              subtitleLanguage: input.subtitleLanguage,
              autoplayNextEpisode: Boolean(input.autoplayNextEpisode),
              autoplayPreviews: Boolean(input.autoplayPreviews),
              autoSkipIntro: Boolean(input.autoSkipIntro),
              dataUsage: input.dataUsage,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }
          );
        }
      } catch (err) {
        handleFirestoreError(
          err,
          input.id ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [firebaseUser, profiles.length]
  );

  const handleDeleteProfile = useCallback(
    async (profileId: string) => {
      if (!firebaseUser || profiles.length <= 1) return;
      const path = `users/${firebaseUser.uid}/profiles/${profileId}`;
      try {
        await deleteDoc(
          doc(db, 'users', firebaseUser.uid, 'profiles', profileId)
        );
        if (activeProfileId === profileId) {
          setActiveProfileId(null);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [firebaseUser, profiles.length, activeProfileId]
  );

  const watchlistKeys = useMemo(
    () => new Set(watchlist.map((item) => getMediaKey(item))),
    [watchlist]
  );

  const toggleWatchlist = useCallback((item: MediaItem) => {
    const key = getMediaKey(item);
    let added = false;
    setWatchlist((prev) => {
      const exists = prev.some((entry) => getMediaKey(entry) === key);
      if (exists) {
        return prev.filter((entry) => getMediaKey(entry) !== key);
      }
      added = true;
      return [item, ...prev];
    });
    if (added) {
      setTasteProfile((prev) => recordTasteInteraction(prev, item, 3));
    }
  }, []);

  const handleProgressUpdate = useCallback(
    (payload: {
      media: MediaItem;
      currentTime: number;
      duration?: number | null;
      season?: number;
      episode?: number;
      episodeName?: string;
    }) => {
      setContinueWatching((prev) => upsertContinueWatching(prev, payload));
      const key = getMediaKey(payload.media);
      if (!tasteRecordedKeysRef.current.has(key) && payload.currentTime >= 10) {
        tasteRecordedKeysRef.current.add(key);
        setTasteProfile((prev) => recordTasteInteraction(prev, payload.media, 4));
      }
    },
    []
  );

  const handlePlaybackEnded = useCallback((media: MediaItem) => {
    setContinueWatching((prev) =>
      removeContinueWatching(prev, getMediaKey(media))
    );
  }, []);

  const handleRemoveContinueWatching = useCallback((mediaKey: string) => {
    setContinueWatching((prev) => removeContinueWatching(prev, mediaKey));
  }, []);

  const handleInstallAddon = useCallback((addon: StremioAddon) => {
    clearDefaultAddonDismissed(addon.id);
    setInstalledAddons((prev) => {
      const filtered = prev.filter(
        (existing) =>
          existing.id !== addon.id &&
          existing.manifestUrl !== addon.manifestUrl
      );
      return [addon, ...filtered];
    });
  }, []);

  const handleToggleAddon = useCallback((addonId: string) => {
    setInstalledAddons((prev) =>
      prev.map((a) => (a.id === addonId ? { ...a, enabled: !a.enabled } : a))
    );
  }, []);

  const handleRemoveAddon = useCallback((addonId: string) => {
    markDefaultAddonDismissed(addonId);
    setInstalledAddons((prev) => prev.filter((a) => a.id !== addonId));
  }, []);

  const handleOpenMedia = useCallback(
    (item: MediaItem) => {
      const key = getMediaKey(item);
      tasteRecordedKeysRef.current.add(key);
      setTasteProfile((prev) => recordTasteInteraction(prev, item, 6));
      const saved = continueWatching.find(
        (entry) => getMediaKey(entry.media) === key
      );
      setActivePlayback({
        item,
        season: saved?.season,
        episode: saved?.episode,
        resumeTime: saved?.currentTime,
      });
    },
    [continueWatching]
  );

  const handleDownloadMedia = useCallback(
    (item: MediaItem) => {
      const key = getMediaKey(item);
      const saved = continueWatching.find(
        (entry) => getMediaKey(entry.media) === key
      );
      setActivePlayback({
        item,
        season: saved?.season,
        episode: saved?.episode,
        resumeTime: saved?.currentTime,
        openDownloadOnMount: true,
      });
    },
    [continueWatching]
  );

  const handleResumeEntry = useCallback((entry: ContinueWatchingItem) => {
    const key = getMediaKey(entry.media);
    tasteRecordedKeysRef.current.add(key);
    setTasteProfile((prev) => recordTasteInteraction(prev, entry.media, 5));
    setActivePlayback({
      item: entry.media,
      season: entry.season,
      episode: entry.episode,
      resumeTime: entry.currentTime,
    });
  }, []);

  const handleResetTasteProfile = useCallback(() => {
    tasteRecordedKeysRef.current.clear();
    setTasteProfile(createEmptyTasteProfile());
  }, []);

  const visibleContinueWatching = useMemo(
    () =>
      isKidsProfile
        ? continueWatching.filter((entry) => isKidsSafeMedia(entry.media))
        : continueWatching,
    [continueWatching, isKidsProfile]
  );

  const displayedItems = useMemo(() => {
    if (activeSection === 'watchlist') {
      const baseWatchlist = filterMediaCatalog(watchlist, {
        query: debouncedQuery,
      });
      return isKidsProfile ? filterKidsSafeItems(baseWatchlist) : baseWatchlist;
    }
    return isKidsProfile ? filterKidsSafeItems(catalogItems) : catalogItems;
  }, [activeSection, watchlist, catalogItems, debouncedQuery, isKidsProfile]);

  const showHomeSections =
    activeSection === 'home' && debouncedQuery.length === 0;

  const showSpotlight =
    showHomeSections && displayedItems.length > 0 && !loading;

  const spotlightItems = showSpotlight ? displayedItems.slice(0, 5) : [];
  const showGridSection =
    activeSection === 'watchlist' || debouncedQuery.length > 0;
  const gridItems = displayedItems;

  const pageHeading = useMemo(() => {
    if (debouncedQuery.length > 0) {
      return `${t.searchResultsFor} "${debouncedQuery}"`;
    }
    return t.myListTitle;
  }, [debouncedQuery, t.searchResultsFor, t.myListTitle]);

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    setSelectedPlatform(null);
    setActivePlayback(null);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim().length > 0 && selectedPlatform) {
      setSelectedPlatform(null);
    }
    if (activeMedia) {
      setActivePlayback(null);
    }
  };

  const handleResetHome = () => {
    setActiveSection('home');
    setSelectedPlatform(null);
    setSearchQuery('');
    setDebouncedQuery('');
    setActivePlayback(null);
  };

  const openSettingsModal = (tab: 'addons' | 'access' = 'addons') => {
    setSettingsInitialTab(tab);
    setSettingsOpen(true);
  };

  const canLoadMore =
    debouncedQuery.length > 0 &&
    activeSection !== 'watchlist' &&
    !loading &&
    !error &&
    page < totalPages;

  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('player-preview') === '1'
  ) {
    return (
      <MotionConfig reducedMotion="user">
        <DevPlayerPreview />
      </MotionConfig>
    );
  }

  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('catalog-preview') === '1'
  ) {
    return (
      <MotionConfig reducedMotion="user">
        <DevCatalogPreview />
      </MotionConfig>
    );
  }

  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('splash-preview') === '1'
  ) {
    return (
      <MotionConfig reducedMotion="user">
        <SplashScreen />
      </MotionConfig>
    );
  }

  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('login-preview') === '1'
  ) {
    return (
      <MotionConfig reducedMotion="user">
        <PrivateLoginScreen
          mode="signed-out"
          backdropUrl={gateBackdrops[0] ?? null}
          authError={authError}
          signingIn={signingIn}
          onGoogleSignIn={handleGoogleSignIn}
          onSwitchGoogleAccount={handleSwitchGoogleAccount}
          onSignOut={handleSignOut}
        />
      </MotionConfig>
    );
  }

  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('profile-preview') === '1'
  ) {
    const previewManageMode =
      new URLSearchParams(window.location.search).get('manage') === '1';
    return (
      <MotionConfig reducedMotion="user">
        <ProfileGateScreen
          profiles={[
            {
              id: 'default',
              ownerUid: 'preview',
              name: 'Ye',
              avatarId: DEFAULT_AVATAR_ID,
              isKids: false,
              isLocked: true,
              pinHash: '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4',
              displayLanguage: 'pt-BR',
              subtitleLanguage: 'pt-BR',
              autoplayNextEpisode: true,
              autoplayPreviews: true,
              autoSkipIntro: false,
              dataUsage: 'high',
            },
            {
              id: 'kids',
              ownerUid: 'preview',
              name: 'Kids',
              avatarId: 'amber_smile',
              isKids: true,
            },
          ]}
          loadingProfiles={false}
          initialManageMode={previewManageMode}
          backdropUrls={gateBackdrops}
          userEmail="pedrogabrielsoarez88@gmail.com"
          isOwner
          onSelectProfile={() => {}}
          onSaveProfile={async () => {}}
          onDeleteProfile={async () => {}}
          onOpenOwnerUsers={() => {}}
          onSignOut={() => {}}
        />
      </MotionConfig>
    );
  }

  // Gate 1: REFLIX Startup Splash / Auth loading / Private Google Login / Denied Screen
  if (!introSplashDone || !authReady || (firebaseUser && accessStatus === 'loading')) {
    return (
      <MotionConfig reducedMotion="user">
        <SplashScreen />
      </MotionConfig>
    );
  }

  if (!firebaseUser) {
    return (
      <MotionConfig reducedMotion="user">
        <PrivateLoginScreen
          mode="signed-out"
          backdropUrl={gateBackdrops[0] ?? null}
          authError={authError}
          signingIn={signingIn}
          onGoogleSignIn={handleGoogleSignIn}
          onSwitchGoogleAccount={handleSwitchGoogleAccount}
          onSignOut={handleSignOut}
        />
      </MotionConfig>
    );
  }

  if (accessStatus === 'denied') {
    return (
      <MotionConfig reducedMotion="user">
        <PrivateLoginScreen
          mode="denied"
          backdropUrl={gateBackdrops[0] ?? null}
          userEmail={firebaseUser.email}
          authError={authError}
          signingIn={signingIn}
          onGoogleSignIn={handleGoogleSignIn}
          onSwitchGoogleAccount={handleSwitchGoogleAccount}
          onSignOut={handleSignOut}
        />
      </MotionConfig>
    );
  }

  // Gate 2: REFLIX Netflix-Style Profile Selection / Management
  if (!activeProfile) {
    return (
      <MotionConfig reducedMotion="user">
        <ProfileGateScreen
          key={profileGateManageMode ? 'manage' : 'select'}
          profiles={profiles}
          loadingProfiles={loadingProfiles}
          initialManageMode={profileGateManageMode}
          backdropUrls={gateBackdrops}
          userEmail={firebaseUser.email || ''}
          isOwner={isOwner}
          onSelectProfile={handleSelectProfile}
          onSaveProfile={handleSaveProfile}
          onDeleteProfile={handleDeleteProfile}
          onOpenOwnerUsers={() => openSettingsModal('access')}
          onSignOut={handleSignOut}
        />

        <SettingsModal
          isOpen={settingsOpen}
          initialTab={settingsInitialTab}
          onClose={() => setSettingsOpen(false)}
          addons={installedAddons}
          onInstallAddon={handleInstallAddon}
          onToggleAddon={handleToggleAddon}
          onRemoveAddon={handleRemoveAddon}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          tasteProfile={tasteProfile}
          onResetTasteProfile={handleResetTasteProfile}
          isOwner={isOwner}
          ownerUid={firebaseUser.uid}
          ownerEmail={firebaseUser.email || ''}
        />
      </MotionConfig>
    );
  }

  // Gate 3: Authenticated & Profile Selected Catalog + Player
  const isPlatformThemeActive = Boolean(
    selectedPlatformConfig && !activePlayback
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`flex min-h-screen flex-col text-[#1d1d1f] dark:text-[#f5f5f7] ${
          isPlatformThemeActive ? 'platform-theme-dark text-[#f5f5f7]' : ''
        }`}
      >
        {isPlatformThemeActive && selectedPlatformConfig && (
          <div
            aria-hidden="true"
            data-testid="platform-fullpage-backdrop"
            className="pointer-events-none fixed inset-0 z-0 transition-colors duration-300"
            style={{
              backgroundColor: selectedPlatformConfig.pageBgColor,
              backgroundImage:
                selectedPlatformConfig.slug === 'netflix'
                  ? 'none'
                  : `radial-gradient(1200px 560px at 50% -6%, ${selectedPlatformConfig.heroGlowColor}, transparent 70%)`,
            }}
          />
        )}
        <FloatingHeader
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          onResetHome={handleResetHome}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onOpenSettings={openSettingsModal}
          addonsCount={installedAddons.filter((a) => a.enabled).length}
          watchlistCount={watchlist.length}
          activeProfile={activeProfile}
          userEmail={firebaseUser.email}
          isOwner={isOwner}
          onSwitchProfile={() => {
            setProfileGateManageMode(false);
            setSelectedPlatform(null);
            setActivePlayback(null);
            setActiveProfileId(null);
          }}
          onManageProfiles={() => {
            setProfileGateManageMode(true);
            setSelectedPlatform(null);
            setActivePlayback(null);
            setActiveProfileId(null);
          }}
          onSignOut={() => {
            void handleSignOut();
          }}
        />

        <main className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between px-3.5 pt-4 pb-8 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">
            {activePlayback ? (
              <motion.div
                key={`watch-${getMediaKey(activePlayback.item)}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <WatchView
                  item={activePlayback.item}
                  isSaved={watchlistKeys.has(getMediaKey(activePlayback.item))}
                  watchlistKeys={watchlistKeys}
                  initialSeason={activePlayback.season}
                  initialEpisode={activePlayback.episode}
                  initialResumeTime={activePlayback.resumeTime}
                  addons={installedAddons}
                  isKids={isKidsProfile}
                  autoplayNextEpisode={activeProfileSettings.autoplayNextEpisode}
                  autoSkipIntro={activeProfileSettings.autoSkipIntro}
                  subtitleLanguage={activeProfileSettings.subtitleLanguage}
                  dataUsage={activeProfileSettings.dataUsage}
                  isVip={isVip}
                  userEmail={firebaseUser.email}
                  initialDownloadPrompt={Boolean(activePlayback.openDownloadOnMount)}
                  getIdToken={() => firebaseUser.getIdToken()}
                  onOpenSettings={() => openSettingsModal('addons')}
                  onSelectMedia={handleOpenMedia}
                  onProgressUpdate={handleProgressUpdate}
                  onPlaybackEnded={handlePlaybackEnded}
                  onToggleWatchlist={toggleWatchlist}
                  onBack={() => setActivePlayback(null)}
                />
              </motion.div>
            ) : selectedPlatformConfig ? (
              <motion.div
                key={`platform-${selectedPlatformConfig.slug}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <PlatformShowcaseView
                  platform={selectedPlatformConfig}
                  watchlistKeys={watchlistKeys}
                  isKids={isKidsProfile}
                  onSelectMedia={handleOpenMedia}
                  onToggleWatchlist={toggleWatchlist}
                  onBack={() => setSelectedPlatform(null)}
                />
              </motion.div>
            ) : (
              <motion.div
                key="catalog-view"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-10"
              >
                {showHomeSections && loading && displayedItems.length === 0 ? (
                  <FeaturedSpotlightSkeleton />
                ) : (
                  spotlightItems.length > 0 && (
                    <FeaturedSpotlight
                      items={spotlightItems}
                      watchlistKeys={watchlistKeys}
                      autoplayPreviews={activeProfileSettings.autoplayPreviews}
                      isKids={isKidsProfile}
                      onWatch={handleOpenMedia}
                      onToggleWatchlist={toggleWatchlist}
                    />
                  )
                )}

                {showHomeSections && visibleContinueWatching.length > 0 && (
                  <ContinueWatchingSection
                    items={visibleContinueWatching}
                    onResume={handleResumeEntry}
                    onMarkCompleted={handleRemoveContinueWatching}
                    onDismiss={handleRemoveContinueWatching}
                  />
                )}

                {(showHomeSections || activeSection === 'trending') &&
                  debouncedQuery.length === 0 && (
                    <TopTenSection isKids={isKidsProfile} onSelect={handleOpenMedia} />
                  )}

                {showHomeSections && (
                  <StreamingPlatformsRail
                    onSelectPlatform={(slug) => setSelectedPlatform(slug)}
                  />
                )}

                {activeSection !== 'watchlist' && debouncedQuery.length === 0 && (
                  <CuratedBrowseSections
                    scope={
                      activeSection === 'movie'
                        ? 'movie'
                        : activeSection === 'tv'
                          ? 'tv'
                          : 'all'
                    }
                    tasteProfile={tasteProfile}
                    watchlistKeys={watchlistKeys}
                    isKids={isKidsProfile}
                    onSelectMedia={handleOpenMedia}
                    onMoreInfo={(item) => setInfoModalItem(item)}
                    onToggleWatchlist={toggleWatchlist}
                  />
                )}

                {showGridSection && (
                  <section aria-labelledby="catalog-heading" className="space-y-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-black/[0.08] pb-3 dark:border-white/[0.09]">
                      <h2
                        id="catalog-heading"
                        className="font-display text-lg font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] sm:text-xl"
                      >
                        {pageHeading}
                      </h2>

                      {!loading && !error && (
                        <span className="font-mono text-xs text-[#6e6e73] tabular-nums dark:text-[#98989d]">
                          {displayedItems.length}
                        </span>
                      )}
                    </div>

                    {loading && activeSection !== 'watchlist' ? (
                      <div
                        aria-label="Loading"
                        className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5"
                      >
                        {Array.from({ length: 10 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="mirror-shimmer aspect-[2/3] rounded-[2px] ring-1 ring-black/[0.08] dark:ring-white/[0.12]"
                          />
                        ))}
                      </div>
                    ) : error && activeSection !== 'watchlist' ? (
                      <div className="glass-panel rounded-2xl p-8 text-center">
                        <p className="text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                          {error}
                        </p>
                        <button
                          type="button"
                          onClick={() => setReloadNonce((n) => n + 1)}
                          className="mt-4 inline-flex h-9 items-center rounded-xl bg-[#007aff] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0062cc]"
                        >
                          {t.exploreCatalog}
                        </button>
                      </div>
                    ) : gridItems.length === 0 ? (
                      <div className="glass-panel rounded-2xl p-10 text-center">
                        <p className="font-display text-base font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                          {activeSection === 'watchlist'
                            ? t.emptyWatchlistTitle
                            : t.noResultsTitle}
                        </p>
                        <p className="mt-1.5 text-sm text-[#6e6e73] dark:text-[#98989d]">
                          {activeSection === 'watchlist'
                            ? t.emptyWatchlistHint
                            : t.noResultsHint}
                        </p>
                        <button
                          type="button"
                          onClick={handleResetHome}
                          className="mt-5 inline-flex h-9 items-center rounded-xl bg-[#007aff] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0062cc]"
                        >
                          {t.exploreCatalog}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
                          {gridItems.map((item) => (
                            <MediaCard
                              key={getMediaKey(item)}
                              item={item}
                              isSaved={watchlistKeys.has(getMediaKey(item))}
                              onSelect={handleOpenMedia}
                              onToggleWatchlist={toggleWatchlist}
                            />
                          ))}
                        </div>

                        {canLoadMore && (
                          <div className="flex justify-center pt-4">
                            <button
                              type="button"
                              disabled={loadingMore}
                              onClick={() => setPage((p) => p + 1)}
                              className="glass-panel inline-flex h-10 items-center rounded-xl px-6 text-sm font-medium text-[#1d1d1f] transition-colors hover:bg-white/85 disabled:opacity-50 dark:text-[#f5f5f7] dark:hover:bg-white/[0.12]"
                            >
                              {loadingMore ? '...' : t.exploreCatalog}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <footer className="mt-12 flex items-center justify-center border-t border-black/[0.08] pt-5 text-center text-xs text-[#6e6e73] dark:border-white/[0.09] dark:text-[#98989d]">
            <span>
              Copyright © {new Date().getFullYear()} REFLIX · {t.createdBy}{' '}
              <a
                href="https://instagram.com/unkowvs"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#1d1d1f] underline decoration-black/25 underline-offset-4 transition-colors hover:text-[#007aff] hover:decoration-[#007aff] dark:text-[#f2f3f5] dark:decoration-white/30 dark:hover:text-[#70b5ff] dark:hover:decoration-[#70b5ff]"
              >
                unkowvs
              </a>
            </span>
          </footer>
        </main>

        <SettingsModal
          isOpen={settingsOpen}
          initialTab={settingsInitialTab}
          onClose={() => setSettingsOpen(false)}
          addons={installedAddons}
          onInstallAddon={handleInstallAddon}
          onToggleAddon={handleToggleAddon}
          onRemoveAddon={handleRemoveAddon}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          tasteProfile={tasteProfile}
          onResetTasteProfile={handleResetTasteProfile}
          isOwner={isOwner}
          ownerUid={firebaseUser.uid}
          ownerEmail={firebaseUser.email || ''}
        />

        <MediaInfoModal
          item={infoModalItem}
          isSaved={
            infoModalItem ? watchlistKeys.has(getMediaKey(infoModalItem)) : false
          }
          isVip={isVip}
          onClose={() => setInfoModalItem(null)}
          onWatch={handleOpenMedia}
          onDownload={handleDownloadMedia}
          onToggleWatchlist={toggleWatchlist}
        />
      </div>
    </MotionConfig>
  );
}
