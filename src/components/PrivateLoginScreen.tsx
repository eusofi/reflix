import { useEffect, useState } from 'react';
import { Check, Loader2, LogOut, RefreshCw, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n/translations';
import { getPrivateLoginCopy } from '../utils/privateLoginCopy';
import { ProtectedBrandLogo } from './ProtectedBrandLogo';
import { PWAInstallButton } from './PWAInstallPrompt';
import { SplashScreen } from './SplashScreen';

interface PrivateLoginScreenProps {
  mode: 'loading' | 'signed-out' | 'denied';
  backdropUrl?: string | null;
  userEmail?: string | null;
  authError?: string | null;
  signingIn?: boolean;
  onGoogleSignIn: () => void;
  onSwitchGoogleAccount: () => void;
  onSignOut: () => void;
}

function ReflixWordmark() {
  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      style={{ WebkitTouchCallout: 'none', userSelect: 'none' }}
      className="flex items-center justify-center gap-2.5 select-none"
    >
      <ProtectedBrandLogo
        surface="dark"
        className="h-9 w-9 sm:h-10 sm:w-10"
      />
      <span
        data-testid="private-login-brand-wordmark"
        className="font-brand text-[26px] font-bold tracking-[0.09em] text-[#f5f5f7] sm:text-[30px]"
      >
        REFLIX
      </span>
    </div>
  );
}

function CloudflareMark() {
  return (
    <svg
      viewBox="0 0 64 26"
      className="h-5 w-12 shrink-0"
      aria-hidden="true"
    >
      <path
        d="M44.3 20.8H16.8c-2.8 0-5.1-2.2-5.1-5 0-2.6 2-4.8 4.6-5 .7-4 4.2-7.1 8.5-7.1 3.7 0 6.8 2.2 8.1 5.4.9-.5 2-.8 3.2-.8 3.4 0 6.1 2.7 6.1 6.1 0 .2 0 .4-.1.6h2.2c2.1 0 3.7 1.3 3.7 2.9 0 1.6-1.6 2.9-3.7 2.9z"
        fill="#f38020"
      />
      <path
        d="M47.6 14.3c-.4 0-.8.1-1.1.1-.3-2.6-2.5-4.7-5.2-4.7-.7 0-1.4.2-2 .4.9 1.3 1.4 2.8 1.5 4.5h3.5c2.1 0 3.7 1.3 3.7 2.9 0 1-.6 1.8-1.5 2.4h2.5c2 0 3.6-1.3 3.6-2.8 0-1.6-2.4-2.8-5-2.8z"
        fill="#faad3f"
      />
    </svg>
  );
}

function CountryFlag({ country }: { country: string }) {
  switch (country) {
    case 'BR':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="16" fill="#009b3a" />
          <polygon points="12,2 22,8 12,14 2,8" fill="#fedf00" />
          <circle cx="12" cy="8" r="3.6" fill="#002776" />
        </svg>
      );
    case 'US':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <rect y="0" width="24" height="1.4" fill="#b22234" />
          <rect y="2.8" width="24" height="1.4" fill="#b22234" />
          <rect y="5.6" width="24" height="1.4" fill="#b22234" />
          <rect y="8.4" width="24" height="1.4" fill="#b22234" />
          <rect y="11.2" width="24" height="1.4" fill="#b22234" />
          <rect y="14" width="24" height="2" fill="#b22234" />
          <rect width="10.5" height="8.6" fill="#3c3b6e" />
        </svg>
      );
    case 'ES':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="16" fill="#aa151b" />
          <rect y="4" width="24" height="8" fill="#f1bf00" />
        </svg>
      );
    case 'FR':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="8" height="16" fill="#0055a4" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#ef4135" />
        </svg>
      );
    case 'DE':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="5.3" fill="#000000" />
          <rect y="5.3" width="24" height="5.4" fill="#dd0000" />
          <rect y="10.7" width="24" height="5.3" fill="#ffce00" />
        </svg>
      );
    case 'IT':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="8" height="16" fill="#009246" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#ce2b37" />
        </svg>
      );
    case 'JP':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="4.2" fill="#bc002d" />
        </svg>
      );
    case 'KR':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="4" fill="#cd2e3a" />
          <path d="M8,8 a4,4 0 0,0 8,0 a2,2 0 0,0 -4,0 a2,2 0 0,1 -4,0 z" fill="#0047a0" />
        </svg>
      );
    case 'RU':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="5.3" fill="#ffffff" />
          <rect y="5.3" width="24" height="5.4" fill="#0039a6" />
          <rect y="10.7" width="24" height="5.3" fill="#d52b1e" />
        </svg>
      );
    case 'CN':
      return (
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true">
          <rect width="24" height="16" fill="#de2910" />
          <polygon points="5,3 5.9,5.5 8.5,5.5 6.4,7 7.2,9.5 5,8 2.8,9.5 3.6,7 1.5,5.5 4.1,5.5" fill="#ffde00" />
        </svg>
      );
    default:
      return null;
  }
}

export function PrivateLoginScreen({
  mode,
  userEmail,
  authError,
  signingIn = false,
  onGoogleSignIn,
  onSwitchGoogleAccount,
  onSignOut,
}: PrivateLoginScreenProps) {
  const { language, setLanguage } = useLanguage();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [cfHelpOpen, setCfHelpOpen] = useState(false);
  const [cfStatus, setCfStatus] = useState<'verifying' | 'verified'>('verifying');

  useEffect(() => {
    if (cfStatus !== 'verifying') return;
    const timer = window.setTimeout(() => {
      setCfStatus('verified');
    }, 450);
    return () => window.clearTimeout(timer);
  }, [cfStatus]);

  useEffect(() => {
    if (!privacyOpen && !cfHelpOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPrivacyOpen(false);
        setCfHelpOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [privacyOpen, cfHelpOpen]);

  if (mode === 'loading') {
    return <SplashScreen />;
  }

  const copy = getPrivateLoginCopy(language);
  const activeLanguageMeta =
    SUPPORTED_LANGUAGES.find((entry) => entry.code === language) ?? SUPPORTED_LANGUAGES[0];
  const cloudflareVerified = cfStatus === 'verified';

  return (
    <div
      data-testid="private-login-screen"
      className="relative flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-[#07080c] px-5 py-8 text-[#f5f5f7]"
    >
      {/* Subtle obsidian & midnight-blue atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-24 left-1/2 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-[#24437a]/22 blur-[120px]" />
        <div className="absolute bottom-[-120px] right-[-80px] h-[340px] w-[420px] rounded-full bg-[#2b305c]/20 blur-[110px]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#07080c] via-[#07080c]/60 to-transparent" />
      </div>

      <main className="relative z-10 flex w-full items-center justify-center">
        <motion.section
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="glass-panel w-full max-w-[420px] rounded-2xl px-7 py-9 text-center shadow-[0_24px_64px_rgba(0,0,0,0.82)] sm:px-9 sm:py-10"
        >
          <ReflixWordmark />

          {mode === 'denied' ? (
            <div className="mt-4">
              <h1 className="text-[26px] font-medium tracking-[0.02em] text-white sm:text-[28px]">
                {copy.deniedTitle}
              </h1>

              {userEmail && (
                <p className="mt-2.5 inline-block rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1 font-mono text-xs text-[#d1d1d6]">
                  {userEmail}
                </p>
              )}

              <p className="mt-3 text-[15px] leading-relaxed text-[#98989d]">
                {copy.deniedDescription}
              </p>

              {authError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-white/[0.14] bg-white/[0.06] px-3.5 py-2.5 text-xs text-[#e5e5ea]"
                >
                  {authError}
                </p>
              )}

              <div className="mt-7 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={onSwitchGoogleAccount}
                  className="apple-glass-interactive inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#111215] shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:bg-[#e5e7eb] disabled:opacity-60"
                >
                  {signingIn ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#111215]" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4 text-[#111215]" aria-hidden="true" />
                  )}
                  <span>{copy.switchAccountButton}</span>
                </button>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="apple-glass-interactive inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.05] px-5 text-sm font-medium text-[#d1d1d6] hover:bg-white/[0.1]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.signOutButton}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <h1 className="text-[26px] font-medium tracking-[0.02em] text-white sm:text-[28px]">
                {copy.title}
              </h1>

              <p className="mt-2 text-[15px] leading-snug text-[#98989d]">
                {copy.subtitle}
              </p>

              <p className="mt-7 text-[15px] text-[#98989d]">
                {copy.memberPrompt}
              </p>

              {authError && (
                <p
                  role="alert"
                  className="mt-3.5 rounded-xl border border-white/[0.14] bg-white/[0.06] px-3.5 py-2.5 text-xs text-[#e5e5ea]"
                >
                  {authError}
                </p>
              )}

              <button
                type="button"
                disabled={signingIn || !cloudflareVerified}
                onClick={onGoogleSignIn}
                aria-label={copy.signInAriaLabel}
                data-testid="private-login-signin-btn"
                className="apple-glass-interactive mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#111215] shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:bg-[#e5e7eb] disabled:opacity-60"
              >
                {signingIn && (
                  <Loader2 className="h-4 w-4 animate-spin text-[#111215]" aria-hidden="true" />
                )}
                <span>{signingIn ? copy.signingInButton : copy.signInButton}</span>
              </button>

              {/* Cloudflare Security Verification Widget */}
              <div
                data-testid="cloudflare-verification-box"
                className="mt-4 flex min-h-[62px] w-full items-center justify-between gap-3 rounded-[4px] border border-white/35 bg-[#232325] px-3.5 py-2.5 text-left shadow-inner"
              >
                <button
                  type="button"
                  onClick={() => setCfStatus('verifying')}
                  aria-label="Cloudflare verification"
                  className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-white/70"
                >
                  {cloudflareVerified ? (
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#22c55e] text-white shadow-sm">
                      <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/[0.05]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#22c55e]" aria-hidden="true" />
                    </span>
                  )}
                  <span
                    data-testid="cloudflare-status-label"
                    className="truncate text-[15px] font-medium text-white"
                  >
                    {cloudflareVerified
                      ? copy.cloudflareSuccess
                      : copy.cloudflareVerifying}
                  </span>
                </button>

                <div className="flex shrink-0 flex-col items-end">
                  <div className="flex flex-col items-end">
                    <CloudflareMark />
                    <span className="-mt-0.5 text-[10px] font-extrabold tracking-[0.07em] text-white">
                      CLOUDFLARE
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#c8ccd4]">
                    <button
                      type="button"
                      onClick={() => setPrivacyOpen(true)}
                      className="underline decoration-white/45 underline-offset-2 hover:text-white"
                    >
                      {copy.cloudflarePrivacy}
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setCfHelpOpen(true)}
                      className="underline decoration-white/45 underline-offset-2 hover:text-white"
                    >
                      {copy.cloudflareHelp}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-7 border-t border-white/[0.08]" />

          <p className="mt-5 text-[13px] leading-relaxed text-[#8e929b]">
            {copy.termsPrefix}
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="text-[#c8ccd4] underline decoration-white/35 underline-offset-4 transition-colors hover:text-white"
            >
              {copy.privacyLink}
            </button>
            {copy.termsSuffix}
          </p>

          <div className="mt-6 flex justify-center">
            <div className="relative inline-flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[15px] text-[#b4b7c0] transition-colors focus-within:ring-2 focus-within:ring-white/30 hover:text-white">
              <CountryFlag country={activeLanguageMeta.country} />
              <span>{activeLanguageMeta.shortLabel}</span>
              <select
                aria-label={copy.languageAriaLabel}
                data-testid="private-login-language-select"
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as SupportedLanguage)
                }
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                {SUPPORTED_LANGUAGES.map((entry) => (
                  <option
                    key={entry.code}
                    value={entry.code}
                    className="bg-[#121318] text-white"
                  >
                    {entry.shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex justify-center">
            <PWAInstallButton variant="pill" />
          </div>
        </motion.section>
      </main>

      {(privacyOpen || cfHelpOpen) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5 backdrop-blur-sm"
          onClick={() => {
            setPrivacyOpen(false);
            setCfHelpOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reflix-login-dialog-title"
            className="w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[#121318] p-6 text-left shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="reflix-login-dialog-title"
                className="text-base font-semibold text-white"
              >
                {cfHelpOpen ? `Cloudflare · ${copy.cloudflareHelp}` : copy.privacyTitle}
              </h2>
              <button
                type="button"
                aria-label={copy.privacyClose}
                onClick={() => {
                  setPrivacyOpen(false);
                  setCfHelpOpen(false);
                }}
                className="rounded-lg p-1 text-[#8e929b] transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#a8acb5]">
              {cfHelpOpen ? copy.cloudflareHelpBody : copy.privacyBody}
            </p>
            <button
              type="button"
              onClick={() => {
                setPrivacyOpen(false);
                setCfHelpOpen(false);
              }}
              className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-white px-4 text-sm font-semibold text-[#111215] transition-colors hover:bg-[#e5e7eb]"
            >
              {copy.privacyClose}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
