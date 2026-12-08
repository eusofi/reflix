import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  entities: Record<
    string,
    {
      properties: Record<
        string,
        { maxLength?: number; minLength?: number; pattern?: string }
      >;
      required?: string[];
    }
  >;
  firestore: Record<string, unknown>;
};

test('firestore.rules includes global default-deny and verified email checks', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(
    rulesText,
    /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/
  );
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /pedrogabrielsoarez88@gmail\.com/);
});

test('firestore.rules covers every collection in firebase-blueprint.json and avoids open reads/writes', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.includes('/allowed_users/{emailKey}'));
  assert.ok(paths.includes('/vip_users/{emailKey}'));
  assert.ok(paths.includes('/users/{userId}/profiles/{profileId}'));
  assert.equal(paths.includes('/users/{userId}/watch_parties/{roomCode}'), false);
  assert.match(rulesText, /match \/allowed_users\/\{emailKey\}/);
  assert.match(rulesText, /match \/vip_users\/\{emailKey\}/);
  assert.match(rulesText, /match \/users\/\{userId\}\/profiles\/\{profileId\}/);

  assert.equal(/allow\s+read\s*:\s*if\s+true\b/.test(rulesText), false);
  assert.equal(/allow\s+write\s*:\s*if\s+true\b/.test(rulesText), false);
  assert.equal(/allow\s+read\s*:\s*if\s+isSignedIn\(\)\s*;/.test(rulesText), false);
});

test('firestore.rules enforces blueprint boundary limits and Dirty Dozen defenses', () => {
  const allowedUser = blueprint.entities.AllowedUser;
  const vipUser = blueprint.entities.VipUser;
  const profile = blueprint.entities.UserProfile;

  assert.ok(
    rulesText.includes(`size() <= ${allowedUser.properties.emailLower.maxLength}`)
  );
  assert.ok(
    rulesText.includes(`size() <= ${allowedUser.properties.displayName.maxLength}`)
  );
  assert.ok(
    rulesText.includes(`size() <= ${vipUser.properties.planLabel.maxLength}`)
  );
  assert.ok(rulesText.includes(`size() <= ${profile.properties.name.maxLength}`));
  assert.ok(
    rulesText.includes(`size() <= ${profile.properties.avatarId.maxLength}`)
  );
  assert.ok(
    rulesText.includes(`size() <= ${profile.properties.avatarUrl.maxLength}`)
  );
  assert.ok(
    rulesText.includes('static\\\\.tvmaze\\\\.com/uploads/images/') &&
      rulesText.includes('static\\\\.wikia\\\\.nocookie\\\\.net/')
  );
  assert.ok(
    rulesText.includes(`size() == ${profile.properties.pinHash.maxLength}`)
  );
  assert.match(rulesText, /function isValidVipUser\(data\)/);
  assert.match(rulesText, /data\.dataUsage in \['low', 'medium', 'high'\]/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.ownerUid == existing\(\)\.ownerUid/);
  assert.match(rulesText, /resource\.data\.ownerUid == request\.auth\.uid/);
});
