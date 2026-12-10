import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LogOut,
  Menu,
  Moon,
  Pencil,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { NavSection, UserProfile } from '../types/media';
import { ProfileAvatarVisual } from './ProfileAvatarVisual';
import { ProtectedBrandLogo } from './ProtectedBrandLogo';
import { PWAInstallButton } from './PWAInstallPrompt';

interface FloatingHeaderProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onResetHome: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: (tab?: 'addons' | 'access') => void;
  addonsCount: number;
  watchlistCount: number;
  activeProfile?: UserProfile | null;
  userEmail?: string | null;
  isOwner?: boolean;
  onSwitchProfile?: () => void;
  onManageProfiles?: () => void;
  onSignOut?: () => void;
  openSearchSignal?: number;
}

export function FloatingHeader({
  activeSection,
  onSelectSection,
  searchQuery,
  onSearchChange,
  onResetHome,
  isDark,
  onToggleTheme,
  onOpenSettings,
  addonsCount,
  watchlistCount,
  activeProfile,
  userEmail,
  isOwner = false,
  onSwitchProfile,
  onManageProfiles,
  onSignOut,
  openSearchSignal = 0,
}: FloatingHeaderProps) {
  const { t } = useLanguage();
  const navItems: { id: NavSection; label: string }[] = [
    { id: 'home', label: t.navHome },
    { id: 'trending', label: t.navTrending },
    { id: 'movie', label: t.navMovie },
    { id: 'tv', label: t.navTv },
    { id: 'watchlist', label: t.navWatchlist },
  ];
  const [isScrolled, setIsScrolled] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.scrollY > 8 : false
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const syncScroll = () => {
      const y =
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0;
      const next = y > 8;
      setIsScrolled((prev) => (prev === next ? prev : next));
    };
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const frame = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [searchOpen]);

  useEffect(() => {
    if (openSearchSignal <= 0) return;
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
    setSearchOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [openSearchSignal]);

  useEffect(() => {
    if (!searchOpen && !profileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setSearchOpen(false);
        setProfileMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        if (searchOpen && searchQuery.trim().length === 0) {
          setSearchOpen(false);
        }
        setProfileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [searchOpen, profileMenuOpen, searchQuery]);

  const handleToggleSearch = () => {
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
    setSearchOpen((prev) => !prev);
  };

  return (
    <header
      ref={headerRef}
      className={`sticky-header-backdrop sticky top-0 z-40 mx-auto w-full max-w-[1440px] px-3.5 pt-3 pb-1.5 sm:px-6 lg:px-8 ${
        isScrolled ? 'is-scrolled' : ''
      }`}
    >
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className={`glass-floating-header relative flex h-14 items-center justify-between gap-3 rounded-2xl px-3 sm:gap-5 sm:px-4 ${
          isScrolled ? 'is-scrolled' : ''
        }`}
      >
        {/* Zone 1: Logo + REFLIX wordmark */}
        <button
          type="button"
          onClick={() => {
            onResetHome();
            setMobileMenuOpen(false);
            setSearchOpen(false);
            setProfileMenuOpen(false);
          }}
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
          style={{ WebkitTouchCallout: 'none', userSelect: 'none' }}
          className="apple-glass-interactive group/logo flex select-none items-center gap-2 rounded-xl py-1 pr-1.5 text-left hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#007aff] whitespace-nowrap shrink-0"
        >
          <ProtectedBrandLogo
            interactiveParent
            className="h-8 w-8 transition-transform duration-150 group-hover/logo:scale-[1.04] sm:h-9 sm:w-9"
          />
          <span className="font-brand text-base font-bold tracking-[0.09em] text-[#111318] dark:text-[#f5f5f7] sm:text-lg">
            REFLIX
          </span>
        </button>

        {/* Zone 2: Floating Glass Segmented Nav (Desktop) */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-0.5 rounded-xl border border-black/[0.05] bg-black/[0.035] p-1 dark:border-white/[0.08] dark:bg-white/[0.05]"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#007aff] ${
                  isActive
                    ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                    : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-[#f5f5f7]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-glass-pill"
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 34,
                    }}
                    className="glass-active-pill absolute inset-0 rounded-lg"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
                {item.id === 'watchlist' && watchlistCount > 0 && (
                  <span className="relative z-10 font-mono text-xs tabular-nums opacity-70">
                    {watchlistCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install App (when installable) + Search + Profile + Mobile Hamburger */}
        <div className="flex items-center justify-end gap-2">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={handleToggleSearch}
            aria-expanded={searchOpen}
            aria-controls="header-search-panel"
            aria-label={searchOpen ? t.closeSearch : t.searchPlaceholder}
            className={`apple-glass-interactive relative inline-flex h-8 w-8 items-center justify-center rounded-xl border backdrop-blur-md focus-visible:outline-2 focus-visible:outline-[#007aff] shrink-0 ${
              searchOpen
                ? 'border-[#007aff]/40 bg-[#007aff]/15 text-[#0066cc] dark:border-[#0a84ff]/45 dark:bg-[#0a84ff]/20 dark:text-[#70b5ff]'
                : 'border-black/[0.07] bg-white/55 text-[#1d1d1f] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:bg-white/85 dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#f5f5f7] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] dark:hover:bg-white/[0.14]'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {searchQuery.trim().length > 0 && !searchOpen && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#007aff] dark:bg-[#0a84ff]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setMobileMenuOpen(false);
              setProfileMenuOpen((prev) => !prev);
            }}
            aria-expanded={profileMenuOpen}
            aria-controls="header-profile-panel"
            data-testid="profile-menu-button"
            aria-label={
              activeProfile
                ? `Menu do perfil ${activeProfile.name}`
                : 'Menu do perfil e configurações'
            }
            title={
              activeProfile
                ? `Perfil: ${activeProfile.name}`
                : 'Perfil e configurações'
            }
            className={`apple-glass-interactive relative inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border shadow-sm focus-visible:outline-2 focus-visible:outline-[#007aff] shrink-0 ${
              activeProfile
                ? 'border-black/15 dark:border-white/25'
                : profileMenuOpen
                  ? 'border-[#007aff]/45 bg-[#007aff]/15 text-[#0066cc] dark:border-[#0a84ff]/45 dark:bg-[#0a84ff]/20 dark:text-[#70b5ff]'
                  : 'border-black/[0.07] bg-white/55 text-[#1d1d1f] backdrop-blur-md hover:bg-white/85 dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#f5f5f7] dark:hover:bg-white/[0.14]'
            }`}
          >
            {activeProfile ? (
              <ProfileAvatarVisual
                avatarId={activeProfile.avatarId}
                avatarUrl={activeProfile.avatarUrl}
                name={activeProfile.name}
              />
            ) : (
              <User className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setProfileMenuOpen(false);
              setMobileMenuOpen((prev) => !prev);
            }}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            className="apple-glass-interactive inline-flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.07] bg-white/55 text-[#1d1d1f] backdrop-blur-md hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-[#007aff] dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#f5f5f7] dark:hover:bg-white/[0.14] shrink-0 lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </motion.div>

      {/* Organized Profile, Appearance & Settings Popover */}
      <AnimatePresence>
        {profileMenuOpen && (
          <motion.div
            id="header-profile-panel"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="glass-floating-header absolute right-3.5 top-full z-50 mt-2 w-[min(18rem,calc(100vw-1.75rem))] rounded-2xl p-2.5 sm:right-6 lg:right-8"
          >
            {activeProfile && (
              <div className="mb-2 flex items-center gap-3 border-b border-black/[0.07] px-2 pb-2.5 pt-0.5 dark:border-white/[0.08]">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-black/10 dark:border-white/20">
                  <ProfileAvatarVisual
                    avatarId={activeProfile.avatarId}
                    avatarUrl={activeProfile.avatarUrl}
                    name={activeProfile.name}
                    isKids={activeProfile.isKids}
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {activeProfile.name}
                  </p>
                  {userEmail && (
                    <p className="truncate text-[11px] text-[#6e6e73] dark:text-[#98989d]">
                      {userEmail}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Group 1: Preferences (Theme + Settings) */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-black/[0.05] dark:text-[#f2f3f5] dark:hover:bg-white/[0.08]"
              >
                <span className="inline-flex items-center gap-2.5">
                  {isDark ? (
                    <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Moon className="h-3.5 w-3.5 text-[#007aff]" aria-hidden="true" />
                  )}
                  <span>{t.settingsThemeLabel}</span>
                </span>
                <span className="rounded-md border border-black/[0.08] bg-black/[0.04] px-2 py-0.5 text-[11px] font-semibold text-[#6e6e73] dark:border-white/[0.1] dark:bg-white/[0.07] dark:text-[#b4b9c4]">
                  {isDark ? t.settingsThemeDark : t.settingsThemeLight}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onOpenSettings('addons');
                }}
                data-testid="open-settings-button"
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-black/[0.05] dark:text-[#f2f3f5] dark:hover:bg-white/[0.08]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.settingsTitle}</span>
                </span>
                {addonsCount > 0 && (
                  <span
                    className="h-2 w-2 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                )}
              </button>

              <PWAInstallButton
                variant="menu-item"
                onActionTaken={() => setProfileMenuOpen(false)}
              />
            </div>

            {/* Group 2: Profile & Account */}
            {(onSwitchProfile || onManageProfiles || isOwner) && (
              <div className="mt-1.5 space-y-1 border-t border-black/[0.07] pt-1.5 dark:border-white/[0.08]">
                {onSwitchProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSwitchProfile();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-black/[0.05] dark:text-[#f2f3f5] dark:hover:bg-white/[0.08]"
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Trocar de perfil</span>
                  </button>
                )}

                {onManageProfiles && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onManageProfiles();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-black/[0.05] dark:text-[#f2f3f5] dark:hover:bg-white/[0.08]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gerenciar perfis</span>
                  </button>
                )}

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onOpenSettings('access');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#0066cc] transition-colors hover:bg-[#007aff]/10 dark:text-[#70b5ff] dark:hover:bg-[#0a84ff]/15"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Usuários autorizados</span>
                  </button>
                )}
              </div>
            )}

            {/* Group 3: Sign Out */}
            {onSignOut && (
              <div className="mt-1.5 border-t border-black/[0.07] pt-1.5 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onSignOut();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sair da conta Google</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Expandable Apple Glass Search Bar (opens on magnifying glass tap) */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            id="header-search-panel"
            role="search"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="glass-floating-header absolute inset-x-3.5 top-full z-50 mt-2 flex items-center gap-2 rounded-2xl p-2 sm:inset-x-6 lg:left-auto lg:right-8 lg:w-[420px]"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e6e73] dark:text-[#98989d]"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="h-9 w-full rounded-xl border border-black/[0.07] bg-white/60 pl-9 pr-8 text-sm text-[#1d1d1f] placeholder-[#6e6e73] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] backdrop-blur-md transition-colors focus:border-[#007aff]/60 focus:bg-white/90 focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5] dark:placeholder-[#98989d] dark:focus:border-[#0a84ff]/70 dark:focus:bg-white/[0.1]"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label={t.closeSearch}
                  className="apple-glass-interactive absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-[#6e6e73] hover:bg-black/[0.07] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:bg-white/[0.1] dark:hover:text-[#f5f5f7]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label={t.closeSearch}
              className="apple-glass-interactive inline-flex h-9 items-center rounded-xl border border-black/[0.07] bg-white/55 px-3 text-xs font-medium text-[#1d1d1f] hover:bg-white/85 dark:border-white/[0.1] dark:bg-white/[0.07] dark:text-[#d1d1d6] dark:hover:bg-white/[0.12] whitespace-nowrap shrink-0"
            >
              {t.closeSearch}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Floating Glass Navigation Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            aria-label="Navegação móvel"
            className="glass-floating-header absolute inset-x-3.5 top-full z-50 mt-2 flex flex-col gap-1 rounded-2xl p-2 sm:inset-x-6 lg:hidden"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'glass-active-pill text-[#1d1d1f] dark:text-[#f5f5f7]'
                      : 'text-[#6e6e73] hover:bg-black/[0.04] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:bg-white/[0.06] dark:hover:text-[#f5f5f7]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'watchlist' && watchlistCount > 0 && (
                    <span className="font-mono text-xs tabular-nums opacity-75">
                      {watchlistCount}
                    </span>
                  )}
                </button>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
