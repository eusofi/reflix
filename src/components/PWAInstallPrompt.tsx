import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

type PWAInstallVariant = 'header' | 'menu-item' | 'pill' | 'settings-card';

interface PWAInstallButtonProps {
  variant?: PWAInstallVariant;
  onActionTaken?: () => void;
}

export function PWAInstallButton({
  variant = 'header',
  onActionTaken,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, canOfferInstall, install } =
    usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [guideOpen]);

  // Suppress install prompt completely once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // Keep header clean unless native prompt is ready or user is on iOS Safari
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  // On other surfaces, only render if browser supports native prompt or mobile install guide
  if (variant !== 'settings-card' && !canOfferInstall) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onActionTaken?.();
      return;
    }
    setGuideOpen(true);
  };

  const renderTrigger = () => {
    if (variant === 'menu-item') {
      return (
        <button
          type="button"
          onClick={() => void handleClick()}
          data-testid="pwa-install-menu-item"
          className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#0066cc] transition-colors hover:bg-[#007aff]/10 dark:text-[#70b5ff] dark:hover:bg-[#0a84ff]/15"
        >
          <span className="inline-flex items-center gap-2.5">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Instalar aplicativo</span>
          </span>
          <span className="rounded-md border border-[#007aff]/25 bg-[#007aff]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            App
          </span>
        </button>
      );
    }

    if (variant === 'pill') {
      return (
        <button
          type="button"
          onClick={() => void handleClick()}
          data-testid="pwa-install-pill-btn"
          aria-label="Instalar aplicativo REFLIX"
          className="apple-glass-interactive inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 bg-black/45 px-3.5 text-xs font-medium text-white backdrop-blur-md hover:bg-white/15"
        >
          <Download className="h-3.5 w-3.5 text-[#70b5ff]" aria-hidden="true" />
          <span>Instalar App</span>
        </button>
      );
    }

    if (variant === 'settings-card') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/40 px-4 py-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#007aff]/25 bg-[#007aff]/10 text-[#0066cc] dark:border-[#0a84ff]/30 dark:bg-[#0a84ff]/15 dark:text-[#70b5ff]">
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                Aplicativo REFLIX
              </p>
              <p className="mt-0.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                Instale na tela inicial para abrir em tela cheia sem barra do navegador.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleClick()}
            data-testid="pwa-install-settings-btn"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#007aff] px-3.5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(0,122,255,0.28)] transition-colors hover:bg-[#0062cc]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isInstallable ? 'Instalar agora' : 'Como instalar'}</span>
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void handleClick()}
        data-testid="pwa-install-header-btn"
        aria-label="Instalar aplicativo REFLIX"
        title="Instalar aplicativo REFLIX"
        className="apple-glass-interactive inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#007aff]/30 bg-[#007aff]/12 px-2.5 text-xs font-semibold text-[#0066cc] backdrop-blur-md hover:bg-[#007aff]/20 focus-visible:outline-2 focus-visible:outline-[#007aff] dark:border-[#0a84ff]/40 dark:bg-[#0a84ff]/18 dark:text-[#70b5ff] dark:hover:bg-[#0a84ff]/28"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Instalar App</span>
      </button>
    );
  };

  const guideModal =
    guideOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setGuideOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pwa-install-guide-title"
              className="glass-panel w-full max-w-sm rounded-3xl p-6 text-left shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#007aff]/30 bg-[#007aff]/15 text-[#007aff] dark:text-[#70b5ff]">
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3
                      id="pwa-install-guide-title"
                      className="font-display text-base font-semibold text-[#1d1d1f] dark:text-white"
                    >
                      {isIOS
                        ? 'Instalar no iPhone / iPad'
                        : isAndroid
                          ? 'Instalar aplicativo Android'
                          : 'Instalar aplicativo REFLIX'}
                    </h3>
                    <p className="text-[11px] text-[#6e6e73] dark:text-[#98989d]">
                      Modo aplicativo em tela cheia
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  aria-label="Fechar instruções"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.08] bg-white/55 text-[#1d1d1f] hover:bg-white/85 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/[0.12]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {isIOS ? (
                <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#3a3a3c] dark:text-[#d1d1d6]">
                  <li className="flex items-start gap-2.5 rounded-xl border border-black/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04]">
                    <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#007aff]" aria-hidden="true" />
                    <span>
                      1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl border border-black/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04]">
                    <Download className="mt-0.5 h-4 w-4 shrink-0 text-[#007aff]" aria-hidden="true" />
                    <span>
                      2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#3a3a3c] dark:text-[#d1d1d6]">
                  <li className="flex items-start gap-2.5 rounded-xl border border-black/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04]">
                    <MoreVertical className="mt-0.5 h-4 w-4 shrink-0 text-[#007aff]" aria-hidden="true" />
                    <span>
                      1. Abra o site no Chrome e toque no menu <strong>⋮</strong> (ou no ícone de instalação na barra de endereço).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl border border-black/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04]">
                    <Download className="mt-0.5 h-4 w-4 shrink-0 text-[#007aff]" aria-hidden="true" />
                    <span>
                      2. Toque em <strong>Instalar aplicativo</strong> (ou <strong>Adicionar à tela inicial &gt; Instalar</strong>).
                    </span>
                  </li>
                  <li className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-[11px] text-amber-800 dark:text-amber-200">
                    Se você já tinha um atalho antigo salvo com barra do navegador, remova-o da tela inicial antes de instalar o novo aplicativo.
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => {
                  setGuideOpen(false);
                  onActionTaken?.();
                }}
                className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#007aff] text-sm font-semibold text-white transition-colors hover:bg-[#0062cc]"
              >
                Entendi
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {renderTrigger()}
      {guideModal}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[65] flex items-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/90 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Modo offline — exibindo conteúdo em cache.</span>
    </div>
  );
}
