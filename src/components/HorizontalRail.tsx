import type { ReactNode } from 'react';

interface HorizontalRailProps {
  ariaLabel: string;
  children: ReactNode;
  className?: string;
}

/** Full-bleed horizontally scrolling rail with a left gutter (touch first). */
export function HorizontalRail({
  ariaLabel,
  children,
  className = '',
}: HorizontalRailProps) {
  return (
    <div role="region" aria-label={ariaLabel} className={`rx-rail ${className}`}>
      {children}
    </div>
  );
}
