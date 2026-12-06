import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isFiftyPercentBrowserZoom,
  resolveSantaHatVisibility,
} from './brandLogoZoom';

test('returns false at 100% browser zoom across desktop, retina, and mobile', () => {
  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 1440,
      outerWidth: 1440,
      screenWidth: 1440,
      devicePixelRatio: 1,
      visualViewportScale: 1,
      isEmbedded: false,
    }),
    false
  );

  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 1440,
      outerWidth: 1440,
      screenWidth: 1440,
      devicePixelRatio: 2,
      visualViewportScale: 1,
      isEmbedded: false,
    }),
    false
  );

  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 390,
      outerWidth: 390,
      screenWidth: 390,
      devicePixelRatio: 3,
      visualViewportScale: 1,
      isEmbedded: false,
    }),
    false
  );
});

test('returns false at 67%, 75%, and 125% zoom', () => {
  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 2150,
      outerWidth: 1440,
      devicePixelRatio: 0.67,
      visualViewportScale: 1,
    }),
    false
  );

  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 1920,
      outerWidth: 1440,
      devicePixelRatio: 0.75,
      visualViewportScale: 1,
    }),
    false
  );

  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 1152,
      outerWidth: 1440,
      devicePixelRatio: 1.25,
      visualViewportScale: 1,
    }),
    false
  );
});

test('returns true at 50% browser zoom on 1x desktop, retina mac, and mobile chrome', () => {
  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 2880,
      outerWidth: 1440,
      devicePixelRatio: 0.5,
      visualViewportScale: 1,
      isEmbedded: false,
    }),
    true
  );

  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 2880,
      outerWidth: 1440,
      devicePixelRatio: 1,
      visualViewportScale: 1,
      isEmbedded: false,
    }),
    true
  );

  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 780,
      outerWidth: 390,
      devicePixelRatio: 1.5,
      visualViewportScale: 1,
      isEmbedded: false,
    }),
    true
  );

  assert.equal(
    isFiftyPercentBrowserZoom({
      innerWidth: 600,
      outerWidth: 1440,
      devicePixelRatio: 0.5,
      visualViewportScale: 1,
      isEmbedded: true,
    }),
    true
  );
});

test('resolveSantaHatVisibility respects explicit false (splash/loading logo) even at 50% zoom', () => {
  const fiftyPercentMetrics = {
    innerWidth: 2880,
    outerWidth: 1440,
    devicePixelRatio: 0.5,
    visualViewportScale: 1,
    isEmbedded: false,
  };

  assert.equal(resolveSantaHatVisibility(false, fiftyPercentMetrics), false);
  assert.equal(resolveSantaHatVisibility('auto', fiftyPercentMetrics), true);
  assert.equal(
    resolveSantaHatVisibility('auto', {
      innerWidth: 1440,
      outerWidth: 1440,
      devicePixelRatio: 1,
      visualViewportScale: 1,
    }),
    false
  );
});
