export interface ProfileAvatarOption {
  id: string;
  label: string;
  category: 'Destaques' | 'Clássicos REFLIX';
  imageSrc?: string;
  bgGradient: string;
  accentColor: string;
  faceMood?: 'happy' | 'cool' | 'wink' | 'star';
}

export const PROFILE_AVATARS: ProfileAvatarOption[] = [
  {
    id: 'crimson_shadow',
    label: 'Sombra Carmesim',
    category: 'Destaques',
    imageSrc: '/src/assets/images/avatar_crimson_shadow_1796252435165.jpg',
    bgGradient: 'linear-gradient(135deg, #2a070b 0%, #09090b 100%)',
    accentColor: '#dc2626',
  },
  {
    id: 'classic_crimson',
    label: 'Clássico Carmesim',
    category: 'Destaques',
    imageSrc: '/src/assets/images/avatar_classic_crimson_1796252434866.jpg',
    bgGradient: 'linear-gradient(135deg, #7f1d1d 0%, #450a0a 100%)',
    accentColor: '#ef4444',
  },
  {
    id: 'cobalt_smile',
    label: 'Clássico Cobalto',
    category: 'Destaques',
    imageSrc: '/src/assets/images/avatar_cobalt_smile_1796252434606.jpg',
    bgGradient: 'linear-gradient(135deg, #1e3a8a 0%, #0a1433 100%)',
    accentColor: '#3b82f6',
  },
  {
    id: 'obsidian_samurai',
    label: 'Samurai Obsidiana',
    category: 'Destaques',
    imageSrc: '/src/assets/images/avatar_obsidian_samurai_1796252435748.jpg',
    bgGradient: 'linear-gradient(135deg, #292524 0%, #0c0a09 100%)',
    accentColor: '#f59e0b',
  },
  {
    id: 'emerald_astro',
    label: 'Astronauta Esmeralda',
    category: 'Destaques',
    imageSrc: '/src/assets/images/avatar_emerald_astro_1796252437518.jpg',
    bgGradient: 'linear-gradient(135deg, #064e3b 0%, #020617 100%)',
    accentColor: '#10b981',
  },
  {
    id: 'violet_panther',
    label: 'Pantera Violeta',
    category: 'Destaques',
    imageSrc: '/src/assets/images/avatar_violet_panther_1796252436425.jpg',
    bgGradient: 'linear-gradient(135deg, #3b0764 0%, #0f172a 100%)',
    accentColor: '#a855f7',
  },
  {
    id: 'teal_smile',
    label: 'Turquesa Clássico',
    category: 'Clássicos REFLIX',
    bgGradient: 'linear-gradient(160deg, #14b8a6 0%, #0f766e 100%)',
    accentColor: '#5eead4',
    faceMood: 'happy',
  },
  {
    id: 'amber_smile',
    label: 'Âmbar Solar',
    category: 'Clássicos REFLIX',
    bgGradient: 'linear-gradient(160deg, #f59e0b 0%, #b45309 100%)',
    accentColor: '#fde68a',
    faceMood: 'wink',
  },
  {
    id: 'indigo_smile',
    label: 'Índigo Noturno',
    category: 'Clássicos REFLIX',
    bgGradient: 'linear-gradient(160deg, #6366f1 0%, #3730a3 100%)',
    accentColor: '#c7d2fe',
    faceMood: 'cool',
  },
  {
    id: 'slate_smile',
    label: 'Grafite Minimal',
    category: 'Clássicos REFLIX',
    bgGradient: 'linear-gradient(160deg, #475569 0%, #1e293b 100%)',
    accentColor: '#e2e8f0',
    faceMood: 'star',
  },
];

export const DEFAULT_AVATAR_ID = PROFILE_AVATARS[0].id;

export function getProfileAvatarOption(avatarId: string): ProfileAvatarOption {
  return (
    PROFILE_AVATARS.find((item) => item.id === avatarId) ?? PROFILE_AVATARS[0]
  );
}
