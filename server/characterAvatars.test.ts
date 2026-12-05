import assert from 'node:assert/strict';
import test from 'node:test';
import { CLASSIC_AVATARS, PROFILE_AVATARS } from '../src/data/profileAvatars';
import { isValidAvatarId, isValidCharacterAvatarUrl } from '../src/utils/accessControl';
import {
  cleanCharacterTitle,
  formatFandomCharacterLabel,
  getPresetCharacterAvatarGroups,
} from './characterAvatars';

test('cleanCharacterTitle and formatFandomCharacterLabel format official character names cleanly', () => {
  assert.equal(cleanCharacterTitle('Paul Atreides/2021 film'), 'Paul Atreides');
  assert.equal(
    cleanCharacterTitle('Joel Miller (HBO series)'),
    'Joel Miller'
  );
  assert.equal(
    cleanCharacterTitle('Peter Parker (Earth-199999)'),
    'Peter Parker'
  );
  assert.equal(formatFandomCharacterLabel('Tom Riddle'), 'Lord Voldemort');
  assert.equal(formatFandomCharacterLabel('Ronald Weasley'), 'Ron Weasley');
  assert.equal(formatFandomCharacterLabel('Din Grogu'), 'Grogu');
});

test('getPresetCharacterAvatarGroups exposes all 8 official local franchise packs totaling 95 total profile avatars', async () => {
  const groups = await getPresetCharacterAvatarGroups();
  assert.equal(groups.length, 8);
  assert.equal(CLASSIC_AVATARS.length, 10);
  const franchiseCount = groups.reduce((acc, g) => acc + g.avatars.length, 0);
  assert.equal(franchiseCount, 85);
  assert.equal(PROFILE_AVATARS.length, 95);

  const uniqueSrcs = new Set(PROFILE_AVATARS.map((item) => item.imageSrc));
  assert.equal(uniqueSrcs.size, 95);

  for (const item of PROFILE_AVATARS) {
    assert.equal(isValidAvatarId(item.id), true, `Invalid avatarId: ${item.id}`);
    assert.equal(item.imageSrc.startsWith('/assets/aistudio/avatar-'), true);
  }
});

test('isValidCharacterAvatarUrl accepts official character portrait hosts and rejects untrusted ones', () => {
  assert.equal(
    isValidCharacterAvatarUrl(
      'https://static.tvmaze.com/uploads/images/medium_portrait/602/1506071.jpg'
    ),
    true
  );
  assert.equal(
    isValidCharacterAvatarUrl(
      'https://static.wikia.nocookie.net/dune/images/0/03/Dune3_Paul_Textless.jpeg/revision/latest/scale-to-width-down/240?cb=20260317031646'
    ),
    true
  );
  assert.equal(
    isValidCharacterAvatarUrl(
      'https://s4.anilist.co/file/anilistcdn/character/large/b40882-dsj7IP943WFF.jpg'
    ),
    true
  );
  assert.equal(
    isValidCharacterAvatarUrl('https://evil.example.com/uploads/images/fake.jpg'),
    false
  );
});
