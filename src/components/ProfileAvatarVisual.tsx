import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { getProfileAvatarOption } from '../data/profileAvatars';
import { isValidTmdbAvatarUrl } from '../utils/accessControl';

interface ProfileAvatarVisualProps {
  avatarId: string;
  avatarUrl?: string | null;
  name?: string;
  isKids?: boolean;
  isLocked?: boolean;
  className?: string;
}

export function ProfileAvatarVisual({
  avatarId,
  avatarUrl,
  name,
  isKids = false,
  isLocked = false,
  className = '',
}: ProfileAvatarVisualProps) {
  const option = getProfileAvatarOption(avatarId);
  const [customFailed, setCustomFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [avatarUrl]);

  const validCustomUrl =
    !customFailed && isValidTmdbAvatarUrl(avatarUrl) ? avatarUrl : null;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      style={{
        background: option.bgGradient,
        WebkitTouchCallout: 'none',
        userSelect: 'none',
      }}
      className={`relative h-full w-full select-none overflow-hidden ${className}`}
    >
      {validCustomUrl ? (
        <img
          src={validCustomUrl}
          alt={name ? `Avatar de ${name}` : 'Avatar do perfil'}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setCustomFailed(true)}
          className="pointer-events-none h-full w-full select-none object-cover object-top"
        />
      ) : option.imageSrc ? (
        <img
          src={option.imageSrc}
          alt={name ? `Avatar de ${name}` : option.label}
          draggable={false}
          className="pointer-events-none h-full w-full select-none object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 120 120"
          aria-label={name ? `Avatar de ${name}` : option.label}
          className="pointer-events-none h-full w-full"
        >
          <defs>
            <radialGradient id={`shine-${option.id}`} cx="30%" cy="25%" r="75%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="65%" stopColor="rgba(255,255,255,0)" />
            </radialGradient>
          </defs>
          <rect width="120" height="120" fill={`url(#shine-${option.id})`} />
          {option.faceMood === 'wink' ? (
            <>
              <rect x="30" y="38" width="14" height="16" rx="7" fill="#ffffff" />
              <path
                d="M72 47 C76 41, 86 41, 90 47"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M38 72 Q62 88 86 68"
                stroke="#ffffff"
                strokeWidth="6.5"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : option.faceMood === 'cool' ? (
            <>
              <rect x="24" y="38" width="28" height="18" rx="6" fill="#ffffff" />
              <rect x="68" y="38" width="28" height="18" rx="6" fill="#ffffff" />
              <rect x="50" y="44" width="20" height="5" rx="2.5" fill="#ffffff" />
              <path
                d="M42 74 Q62 84 82 71"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : option.faceMood === 'star' ? (
            <>
              <circle cx="38" cy="46" r="8" fill="#ffffff" />
              <circle cx="82" cy="46" r="8" fill="#ffffff" />
              <path
                d="M36 70 Q60 90 84 70"
                stroke="#ffffff"
                strokeWidth="6.5"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <rect x="31" y="38" width="14" height="16" rx="7" fill="#ffffff" />
              <rect x="75" y="38" width="14" height="16" rx="7" fill="#ffffff" />
              <path
                d="M36 69 Q60 90 84 69"
                stroke="#ffffff"
                strokeWidth="6.5"
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}
        </svg>
      )}

      {isKids && (
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 backdrop-blur-sm">
          KIDS
        </span>
      )}

      {isLocked && (
        <span
          aria-label="Perfil protegido por PIN"
          className="pointer-events-none absolute left-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white backdrop-blur-sm"
        >
          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
