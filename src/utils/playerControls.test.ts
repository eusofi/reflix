import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildVideoFilterStyle,
  clampBrightnessPercent,
  clampVolumePercent,
  computeSeekPercent,
  formatPlayerTime,
  getFillModeClass,
  getFillModeLabel,
  isAudioBoostActive,
  isSameOriginOrMediaStreamUrl,
  nextFillMode,
  nextPlaybackRate,
  parsePlayerPreferences,
  resolvePlayerPopoverLayout,
  volumePercentToGain,
  volumePercentToNativeVolume,
} from './playerControls';

test('volume boost clamps between 0% and 500% and computes Web Audio gain', () => {
  assert.equal(clampVolumePercent(-20), 0);
  assert.equal(clampVolumePercent(100), 100);
  assert.equal(clampVolumePercent(345.6), 346);
  assert.equal(clampVolumePercent(900), 500);
  assert.equal(clampVolumePercent(Number.NaN), 100);

  assert.equal(volumePercentToGain(100), 1);
  assert.equal(volumePercentToGain(250), 2.5);
  assert.equal(volumePercentToGain(500), 5);
  assert.equal(volumePercentToGain(400, true), 0);

  assert.equal(volumePercentToNativeVolume(50), 0.5);
  assert.equal(volumePercentToNativeVolume(350), 1);
  assert.equal(volumePercentToNativeVolume(350, true), 0);

  assert.equal(isAudioBoostActive(100), false);
  assert.equal(isAudioBoostActive(101), true);
  assert.equal(isAudioBoostActive(500, true), false);
});

test('brightness clamps between 40% and 200% and generates CSS filter', () => {
  assert.equal(clampBrightnessPercent(10), 40);
  assert.equal(clampBrightnessPercent(100), 100);
  assert.equal(clampBrightnessPercent(155.4), 155);
  assert.equal(clampBrightnessPercent(260), 200);
  assert.equal(clampBrightnessPercent(Number.POSITIVE_INFINITY), 100);

  assert.equal(buildVideoFilterStyle(100), 'brightness(1.00)');
  assert.equal(buildVideoFilterStyle(150), 'brightness(1.50)');
  assert.equal(buildVideoFilterStyle(40), 'brightness(0.40)');
});

test('fill screen modes cycle contain -> cover -> fill -> zoom -> contain with accurate labels and Tailwind classes', () => {
  assert.equal(nextFillMode('contain'), 'cover');
  assert.equal(nextFillMode('cover'), 'fill');
  assert.equal(nextFillMode('fill'), 'zoom');
  assert.equal(nextFillMode('zoom'), 'contain');

  assert.equal(getFillModeLabel('contain'), 'Ajustar');
  assert.equal(getFillModeLabel('cover'), 'Preencher');
  assert.equal(getFillModeLabel('fill'), 'Esticar');
  assert.equal(getFillModeLabel('zoom'), 'Zoom Cinema');

  assert.equal(getFillModeClass('contain'), 'object-contain');
  assert.equal(getFillModeClass('cover'), 'object-cover');
  assert.equal(getFillModeClass('fill'), 'object-fill');
  assert.equal(getFillModeClass('zoom'), 'object-cover scale-[1.14]');
});

test('playback rate cycling, time formatting, and seek percentage work cleanly', () => {
  assert.equal(nextPlaybackRate(1), 1.25);
  assert.equal(nextPlaybackRate(2), 0.5);
  assert.equal(nextPlaybackRate(0.5), 0.75);

  assert.equal(formatPlayerTime(0), '0:00');
  assert.equal(formatPlayerTime(65), '1:05');
  assert.equal(formatPlayerTime(3665), '1:01:05');
  assert.equal(formatPlayerTime(-10), '0:00');

  assert.equal(computeSeekPercent(30, 120), 25);
  assert.equal(computeSeekPercent(150, 120), 100);
  assert.equal(computeSeekPercent(10, 0), 0);
});

test('player preferences parser validates and clamps stored settings', () => {
  assert.deepEqual(parsePlayerPreferences(null), {
    volumePercent: 100,
    brightnessPercent: 100,
    fillMode: 'contain',
  });

  assert.deepEqual(
    parsePlayerPreferences(
      JSON.stringify({
        volumePercent: 480,
        brightnessPercent: 165,
        fillMode: 'zoom',
      })
    ),
    {
      volumePercent: 480,
      brightnessPercent: 165,
      fillMode: 'zoom',
    }
  );

  assert.deepEqual(
    parsePlayerPreferences(
      JSON.stringify({
        volumePercent: 9999,
        brightnessPercent: 5,
        fillMode: 'invalid',
      })
    ),
    {
      volumePercent: 500,
      brightnessPercent: 40,
      fillMode: 'contain',
    }
  );
});

test('same-origin / blob URL detection handles relative, blob, and external URLs', () => {
  assert.equal(isSameOriginOrMediaStreamUrl('blob:https://reflix.app/123'), true);
  assert.equal(isSameOriginOrMediaStreamUrl('/api/dev/sample-video'), true);
  assert.equal(
    isSameOriginOrMediaStreamUrl('https://reflix.app/stream.mp4', 'https://reflix.app'),
    true
  );
  assert.equal(
    isSameOriginOrMediaStreamUrl('https://cdn.other.com/stream.mp4', 'https://reflix.app'),
    false
  );
});

test('resolvePlayerPopoverLayout prevents clipping across mobile 100% zoom, landscape fullscreen, and desktop', () => {
  assert.deepEqual(
    resolvePlayerPopoverLayout({
      containerWidth: 360,
      containerHeight: 202,
      viewportWidth: 390,
      isFullscreen: false,
    }),
    { mode: 'portal-sheet', maxHeightPx: null }
  );

  assert.deepEqual(
    resolvePlayerPopoverLayout({
      containerWidth: 0,
      containerHeight: 0,
      viewportWidth: 390,
      isFullscreen: false,
    }),
    { mode: 'portal-sheet', maxHeightPx: null }
  );

  assert.deepEqual(
    resolvePlayerPopoverLayout({
      containerWidth: 844,
      containerHeight: 390,
      viewportWidth: 844,
      isFullscreen: true,
    }),
    { mode: 'fullscreen-centered', maxHeightPx: 366 }
  );

  assert.deepEqual(
    resolvePlayerPopoverLayout({
      containerWidth: 976,
      containerHeight: 549,
      viewportWidth: 1440,
      isFullscreen: false,
    }),
    { mode: 'anchored', maxHeightPx: 400 }
  );

  assert.deepEqual(
    resolvePlayerPopoverLayout({
      containerWidth: 760,
      containerHeight: 428,
      viewportWidth: 1024,
      isFullscreen: false,
    }),
    { mode: 'anchored', maxHeightPx: 320 }
  );
});

import {
  resolveSurfaceDoubleTapAction,
  resolveSurfaceSingleTapOutcome,
  shouldIgnoreMouseMoveAfterTouch,
  shouldIgnoreSurfaceToggleHide,
} from './playerControls';

test('surface single tap toggles controls or closes popover without pausing playback', () => {
  assert.equal(
    resolveSurfaceSingleTapOutcome({ hasActivePanel: true }),
    'close-panel'
  );
  assert.equal(
    resolveSurfaceSingleTapOutcome({ hasActivePanel: false }),
    'toggle-controls'
  );
});

test('surface double-tap resolves left seek-backward, center toggle-fullscreen, and right seek-forward zones', () => {
  assert.equal(resolveSurfaceDoubleTapAction(80, 1000), 'seek-backward');
  assert.equal(resolveSurfaceDoubleTapAction(349, 1000), 'seek-backward');
  assert.equal(resolveSurfaceDoubleTapAction(500, 1000), 'toggle-fullscreen');
  assert.equal(resolveSurfaceDoubleTapAction(651, 1000), 'seek-forward');
  assert.equal(resolveSurfaceDoubleTapAction(950, 1000), 'seek-forward');
  assert.equal(resolveSurfaceDoubleTapAction(100, 0), 'toggle-fullscreen');
});

test('HUD guards prevent synthetic mousemove after touch and instant blink-hide right after reveal', () => {
  assert.equal(shouldIgnoreMouseMoveAfterTouch(1500, 1000), true);
  assert.equal(shouldIgnoreMouseMoveAfterTouch(2000, 1000), false);
  assert.equal(shouldIgnoreMouseMoveAfterTouch(1000, 0), false);

  assert.equal(shouldIgnoreSurfaceToggleHide(1200, 1000), true);
  assert.equal(shouldIgnoreSurfaceToggleHide(1600, 1000), false);
  assert.equal(shouldIgnoreSurfaceToggleHide(1000, 0), false);
});


