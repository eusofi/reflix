import { useEffect, useState } from 'react';
import { getProfileAvatarOption } from '../data/profileAvatars';
import { isValidTmdbAvatarUrl } from '../utils/accessControl';

interface ProfileAvatarVisualProps {
  avatarId: string;
  avatarUrl?: string | null;
  name?: string;
  isKids?: boolean;
  className?: string;
}

export function ProfileAvatarVisual({
  avatarId,
  avatarUrl,
  name,
  isKids = false,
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
      ) : (
        <img
          src={option.imageSrc}
          alt={name ? `Avatar de ${name}` : option.label}
          draggable={false}
          className={
            option.fit === 'contain'
              ? 'pointer-events-none h-full w-full select-none object-contain object-center p-2'
              : 'pointer-events-none h-full w-full select-none object-cover object-top'
          }
        />
      )}

      {isKids && (
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 backdrop-blur-sm">
          KIDS
        </span>
      )}
    </div>
  );
}
