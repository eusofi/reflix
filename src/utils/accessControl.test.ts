import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OWNER_EMAIL,
  PLAN_LABEL_MAX_LENGTH,
  PROFILE_NAME_MAX_LENGTH,
  getScopedStorageKey,
  hashProfilePin,
  isOwnerAccount,
  isValidAvatarId,
  isValidEmailAddress,
  isValidProfilePin,
  isValidTmdbAvatarUrl,
  isVipAccount,
  normalizeEmail,
  resolveProfileSettings,
  sanitizePlanLabel,
  sanitizeProfileName,
  verifyProfilePin,
} from './accessControl';

test('normalizeEmail and isValidEmailAddress validate and normalize Google emails', () => {
  assert.equal(normalizeEmail('  SofiaSorteios1@Gmail.com  '), OWNER_EMAIL);
  assert.equal(isValidEmailAddress('user.name+1@gmail.com'), true);
  assert.equal(isValidEmailAddress('bad-email'), false);
  assert.equal(isValidEmailAddress('a@b'), false);
  assert.equal(isValidEmailAddress(`${'a'.repeat(155)}@gmail.com`), false);
});

test('isOwnerAccount requires both verified email and exact owner email match', () => {
  assert.equal(isOwnerAccount('pedrogabrielsoarez88@gmail.com', true), true);
  assert.equal(isOwnerAccount('PedroGabrielSoarez88@Gmail.com', true), true);
  assert.equal(isOwnerAccount('pedrogabrielsoarez88@gmail.com', false), false);
  assert.equal(isOwnerAccount('sofiasorteios1@gmail.com', true), true);
  assert.equal(isOwnerAccount('SofiaSorteios1@Gmail.com', true), true);
  assert.equal(isOwnerAccount('sofiasorteios1@gmail.com', false), false);
  assert.equal(isOwnerAccount('someoneelse@gmail.com', true), false);
  assert.equal(isOwnerAccount(null, true), false);
});

test('sanitizeProfileName, isValidAvatarId, and isValidTmdbAvatarUrl enforce blueprint constraints', () => {
  assert.equal(sanitizeProfileName('   Ye   '), 'Ye');
  assert.equal(
    sanitizeProfileName('A'.repeat(60)).length,
    PROFILE_NAME_MAX_LENGTH
  );
  assert.equal(isValidAvatarId('crimson_shadow'), true);
  assert.equal(isValidAvatarId('bad/id'), false);
  assert.equal(isValidAvatarId(''), false);

  assert.equal(
    isValidTmdbAvatarUrl('https://image.tmdb.org/t/p/w300/abcDEF123.jpg'),
    true
  );
  assert.equal(
    isValidTmdbAvatarUrl(
      'https://static.tvmaze.com/uploads/images/medium_portrait/626/1565190.jpg'
    ),
    true
  );
  assert.equal(
    isValidTmdbAvatarUrl(
      'https://static.wikia.nocookie.net/harrypotter/images/c/ce/Harry_Potter_DHF1.jpg/revision/latest/scale-to-width-down/225?cb=20140603201724'
    ),
    true
  );
  assert.equal(
    isValidTmdbAvatarUrl(
      'https://s4.anilist.co/file/anilistcdn/character/large/b40881-F3gr1PkreDvj.png'
    ),
    true
  );
  assert.equal(isValidTmdbAvatarUrl('https://evil.example.com/a.jpg'), false);
  assert.equal(isValidTmdbAvatarUrl('javascript:alert(1)'), false);
  assert.equal(isValidTmdbAvatarUrl(null), false);
});

test('hashProfilePin and verifyProfilePin hash 4-digit PINs cleanly', async () => {
  assert.equal(isValidProfilePin('1234'), true);
  assert.equal(isValidProfilePin('123'), false);
  assert.equal(isValidProfilePin('abcd'), false);

  const hash = await hashProfilePin('4829', 'uid1:p1');
  assert.equal(hash.length, 64);
  assert.equal(await verifyProfilePin('4829', hash, 'uid1:p1'), true);
  assert.equal(await verifyProfilePin('0000', hash, 'uid1:p1'), false);
});

test('resolveProfileSettings provides safe defaults and ignores invalid values', () => {
  const defaults = resolveProfileSettings(null);
  assert.equal(defaults.displayLanguage, 'pt-BR');
  assert.equal(defaults.subtitleLanguage, 'pt-BR');
  assert.equal(defaults.autoplayNextEpisode, true);
  assert.equal(defaults.autoplayPreviews, true);
  assert.equal(defaults.autoSkipIntro, false);
  assert.equal(defaults.dataUsage, 'high');
  assert.equal(defaults.isLocked, false);

  const custom = resolveProfileSettings({
    isLocked: true,
    pinHash: 'a'.repeat(64),
    displayLanguage: 'en-US',
    subtitleLanguage: 'off',
    autoplayNextEpisode: false,
    autoplayPreviews: false,
    autoSkipIntro: true,
    dataUsage: 'low',
  });
  assert.equal(custom.isLocked, true);
  assert.equal(custom.displayLanguage, 'en-US');
  assert.equal(custom.subtitleLanguage, 'off');
  assert.equal(custom.autoplayNextEpisode, false);
  assert.equal(custom.autoplayPreviews, false);
  assert.equal(custom.autoSkipIntro, true);
  assert.equal(custom.dataUsage, 'low');

  // Lock cannot remain true if pinHash is missing
  const lockWithoutHash = resolveProfileSettings({ isLocked: true, pinHash: null });
  assert.equal(lockWithoutHash.isLocked, false);
});

test('getScopedStorageKey isolates watchlist and progress per user and profile', () => {
  assert.equal(
    getScopedStorageKey('watchlist', 'uid123', 'prof_1'),
    'reflix:u:uid123:p:prof_1:watchlist'
  );
  assert.equal(
    getScopedStorageKey('addons', 'uid123'),
    'reflix:u:uid123:addons'
  );
});

test('sanitizePlanLabel and isVipAccount enforce blueprint limits and VIP inheritance', () => {
  assert.equal(sanitizePlanLabel('  VIP   Mensal  '), 'VIP Mensal');
  assert.equal(
    sanitizePlanLabel('X'.repeat(120)).length,
    PLAN_LABEL_MAX_LENGTH
  );

  assert.equal(isVipAccount({ isOwner: true, vipRecordActive: false }), true);
  assert.equal(isVipAccount({ isOwner: false, vipRecordActive: true }), true);
  assert.equal(isVipAccount({ isOwner: false, vipRecordActive: false }), false);
});

