import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanCharacterTitle, formatFandomCharacterLabel } from './characterAvatars';
import { isValidCharacterAvatarUrl } from '../src/utils/accessControl';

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
