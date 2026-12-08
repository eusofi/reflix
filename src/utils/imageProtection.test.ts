import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PROTECTED_CONTAINER_PROPS,
  PROTECTED_IMAGE_PROPS,
  PROTECTED_MEDIA_STYLE,
  preventImageSaveEvent,
} from './imageProtection';

test('PROTECTED_IMAGE_PROPS disables drag, touch callout, selection, and prevents contextmenu/dragstart', () => {
  assert.equal(PROTECTED_IMAGE_PROPS.draggable, false);
  assert.equal(PROTECTED_MEDIA_STYLE.WebkitTouchCallout, 'none');
  assert.equal(PROTECTED_MEDIA_STYLE.userSelect, 'none');

  let contextPrevented = false;
  PROTECTED_IMAGE_PROPS.onContextMenu({
    preventDefault: () => {
      contextPrevented = true;
    },
  } as unknown as Parameters<typeof PROTECTED_IMAGE_PROPS.onContextMenu>[0]);
  assert.equal(contextPrevented, true);

  let dragPrevented = false;
  PROTECTED_CONTAINER_PROPS.onDragStart({
    preventDefault: () => {
      dragPrevented = true;
    },
  } as unknown as Parameters<typeof PROTECTED_CONTAINER_PROPS.onDragStart>[0]);
  assert.equal(dragPrevented, true);

  let helperPrevented = false;
  preventImageSaveEvent({
    preventDefault: () => {
      helperPrevented = true;
    },
  });
  assert.equal(helperPrevented, true);
});
