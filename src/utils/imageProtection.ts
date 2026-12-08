import type { CSSProperties, DragEvent, MouseEvent } from 'react';

export function preventImageSaveEvent(
  event: Pick<MouseEvent | DragEvent, 'preventDefault'>
): void {
  event.preventDefault();
}

export const PROTECTED_MEDIA_STYLE: CSSProperties = {
  WebkitTouchCallout: 'none',
  WebkitUserSelect: 'none',
  userSelect: 'none',
  WebkitUserDrag: 'none',
} as CSSProperties;

export const PROTECTED_IMAGE_PROPS = {
  draggable: false,
  onContextMenu: (event: MouseEvent<HTMLImageElement>) => event.preventDefault(),
  onDragStart: (event: DragEvent<HTMLImageElement>) => event.preventDefault(),
  style: PROTECTED_MEDIA_STYLE,
} as const;

export const PROTECTED_CONTAINER_PROPS = {
  onContextMenu: (event: MouseEvent<HTMLElement>) => event.preventDefault(),
  onDragStart: (event: DragEvent<HTMLElement>) => event.preventDefault(),
  style: PROTECTED_MEDIA_STYLE,
} as const;
