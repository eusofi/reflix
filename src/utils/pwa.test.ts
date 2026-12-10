import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canOfferInstallAction,
  detectStandaloneDisplayMode,
  isAndroidUserAgent,
  isIosUserAgent,
  resolveInstallUiMode,
} from './pwa';

test('detectStandaloneDisplayMode returns true for navigator.standalone or standalone display-mode', () => {
  assert.equal(
    detectStandaloneDisplayMode({ navigatorStandalone: true }),
    true
  );
  assert.equal(
    detectStandaloneDisplayMode({
      matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
    }),
    true
  );
  assert.equal(
    detectStandaloneDisplayMode({
      matchMedia: (q) => ({ matches: q === '(display-mode: fullscreen)' }),
    }),
    true
  );
  assert.equal(
    detectStandaloneDisplayMode({
      matchMedia: () => ({ matches: false }),
      navigatorStandalone: false,
    }),
    false
  );
});

test('iOS and Android user-agent detection handles mobile phones and iPadOS', () => {
  assert.equal(
    isIosUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15'
    ),
    true
  );
  assert.equal(
    isIosUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      5
    ),
    true
  );
  assert.equal(
    isIosUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      0
    ),
    false
  );
  assert.equal(
    isAndroidUserAgent(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36'
    ),
    true
  );
  assert.equal(
    isAndroidUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    ),
    false
  );
});

test('resolveInstallUiMode suppresses install UI in standalone mode and picks right install flow', () => {
  assert.equal(
    resolveInstallUiMode({
      isInstalled: true,
      hasDeferredPrompt: true,
      isIOS: false,
      isAndroid: true,
    }),
    'installed'
  );
  assert.equal(
    canOfferInstallAction('installed'),
    false
  );

  assert.equal(
    resolveInstallUiMode({
      isInstalled: false,
      hasDeferredPrompt: true,
      isIOS: false,
      isAndroid: true,
    }),
    'native-prompt'
  );
  assert.equal(canOfferInstallAction('native-prompt'), true);

  assert.equal(
    resolveInstallUiMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      isIOS: true,
      isAndroid: false,
    }),
    'ios-guide'
  );
  assert.equal(canOfferInstallAction('ios-guide'), true);

  assert.equal(
    resolveInstallUiMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      isIOS: false,
      isAndroid: true,
    }),
    'android-guide'
  );
  assert.equal(canOfferInstallAction('android-guide'), true);

  assert.equal(
    resolveInstallUiMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      isIOS: false,
      isAndroid: false,
    }),
    'unavailable'
  );
  assert.equal(canOfferInstallAction('unavailable'), false);
});
