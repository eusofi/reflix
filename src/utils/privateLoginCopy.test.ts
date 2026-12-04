import assert from 'node:assert/strict';
import test from 'node:test';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import { getPrivateLoginCopy } from './privateLoginCopy';

test('getPrivateLoginCopy returns complete copy for all 10 supported languages', () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const copy = getPrivateLoginCopy(lang.code);
    assert.ok(copy.title.length > 0);
    assert.ok(copy.subtitle.length > 0);
    assert.ok(copy.memberPrompt.length > 0);
    assert.ok(copy.signInButton.length > 0);
    assert.ok(copy.privacyLink.length > 0);
    assert.ok(copy.deniedTitle.length > 0);
  }
});
