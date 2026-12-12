const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const OWNER_UID = "owner_uid_1";
const OWNER_EMAIL = "pedrogabrielsoarez88@gmail.com";
const MEMBER_UID = "member_uid_2";
const MEMBER_EMAIL = "alice.member@example.com";
const OUTSIDER_UID = "outsider_uid_3";
const OUTSIDER_EMAIL = "bob.outsider@example.com";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function ownerCtx() {
  return testEnv.authenticatedContext(OWNER_UID, {
    email: OWNER_EMAIL,
    email_verified: true,
  });
}

function memberCtx() {
  return testEnv.authenticatedContext(MEMBER_UID, {
    email: MEMBER_EMAIL,
    email_verified: true,
  });
}

function outsiderCtx() {
  return testEnv.authenticatedContext(OUTSIDER_UID, {
    email: OUTSIDER_EMAIL,
    email_verified: true,
  });
}

test("Unauthenticated users cannot read or write any collection", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("allowed_users").doc(MEMBER_EMAIL).get());
  await assertFails(unauthDb.collection("vip_users").doc(MEMBER_EMAIL).get());
  await assertFails(
    unauthDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("default").get()
  );
  await assertFails(
    unauthDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("default").set({
      ownerUid: MEMBER_UID,
      name: "Hack",
      avatarId: "cl_furry_red",
      isKids: false,
      createdAt: new Date(Date.now() - 1000),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("Owner can create, list (with addedByEmail filter), update, and delete allowed_users & vip_users", async () => {
  const ownerDb = ownerCtx().firestore();
  const created = new Date(Date.now() - 5000);

  await assertSucceeds(
    ownerDb.collection("allowed_users").doc(MEMBER_EMAIL).set({
      emailLower: MEMBER_EMAIL,
      displayName: "Alice",
      role: "member",
      active: true,
      addedByUid: OWNER_UID,
      addedByEmail: OWNER_EMAIL,
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    ownerDb.collection("allowed_users").where("addedByEmail", "==", OWNER_EMAIL).get()
  );

  await assertFails(ownerDb.collection("allowed_users").get());

  await assertSucceeds(
    ownerDb.collection("allowed_users").doc(MEMBER_EMAIL).update({
      displayName: "Alice Updated",
      role: "member",
      active: false,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  await assertSucceeds(
    ownerDb.collection("vip_users").doc(MEMBER_EMAIL).set({
      emailLower: MEMBER_EMAIL,
      displayName: "Alice",
      planLabel: "VIP Downloads",
      active: true,
      addedByUid: OWNER_UID,
      addedByEmail: OWNER_EMAIL,
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    ownerDb.collection("vip_users").where("addedByEmail", "==", OWNER_EMAIL).get()
  );
  await assertSucceeds(
    ownerDb.collection("vip_users").doc(MEMBER_EMAIL).update({
      planLabel: "VIP Pro",
      active: true,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  await assertSucceeds(ownerDb.collection("allowed_users").doc(MEMBER_EMAIL).delete());
  await assertSucceeds(ownerDb.collection("vip_users").doc(MEMBER_EMAIL).delete());
  await assertFails(ownerDb.collection("allowed_users").doc(OWNER_EMAIL).delete());
});

test("Member can read self allowlist doc and manage own profiles (but not others)", async () => {
  const nowPast = new Date(Date.now() - 5000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("allowed_users").doc(MEMBER_EMAIL).set({
      emailLower: MEMBER_EMAIL,
      displayName: "Alice",
      role: "member",
      active: true,
      addedByUid: OWNER_UID,
      addedByEmail: OWNER_EMAIL,
      createdAt: nowPast,
      updatedAt: nowPast,
    });
  });

  const memberDb = memberCtx().firestore();
  const outsiderDb = outsiderCtx().firestore();

  await assertSucceeds(memberDb.collection("allowed_users").doc(MEMBER_EMAIL).get());
  await assertFails(memberDb.collection("allowed_users").doc(OUTSIDER_EMAIL).get());
  await assertFails(
    memberDb.collection("allowed_users").doc(OUTSIDER_EMAIL).set({
      emailLower: OUTSIDER_EMAIL,
      role: "admin",
      active: true,
      addedByUid: MEMBER_UID,
      addedByEmail: MEMBER_EMAIL,
      createdAt: nowPast,
      updatedAt: nowPast,
    })
  );

  await assertSucceeds(
    memberDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("default").set({
      ownerUid: MEMBER_UID,
      name: "Principal",
      avatarId: "cl_furry_red",
      isKids: false,
      isLocked: false,
      displayLanguage: "pt-BR",
      subtitleLanguage: "pt",
      autoplayNextEpisode: true,
      autoplayPreviews: true,
      autoSkipIntro: false,
      dataUsage: "high",
      createdAt: nowPast,
      updatedAt: nowPast,
    })
  );

  const pinHash = "a".repeat(64);
  await assertSucceeds(
    memberDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("prof_2").set({
      ownerUid: MEMBER_UID,
      name: "Kids",
      avatarId: "st_eleven",
      avatarUrl: "https://image.tmdb.org/t/p/w500/example_avatar_image_123456.jpg",
      isKids: true,
      isLocked: true,
      pinHash,
      autoplayNextEpisode: false,
      autoplayPreviews: false,
      autoSkipIntro: true,
      dataUsage: "low",
      createdAt: nowPast,
      updatedAt: nowPast,
    })
  );

  await assertSucceeds(
    memberDb
      .collection("users")
      .doc(MEMBER_UID)
      .collection("profiles")
      .where("ownerUid", "==", MEMBER_UID)
      .get()
  );

  await assertSucceeds(
    memberDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("prof_2").update({
      name: "Kids 2",
      avatarId: "cl_penguin",
      avatarUrl: null,
      isKids: true,
      isLocked: false,
      pinHash: null,
      autoplayNextEpisode: true,
      autoplayPreviews: true,
      autoSkipIntro: true,
      dataUsage: "medium",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  await assertFails(
    memberDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("prof_bad").set({
      ownerUid: MEMBER_UID,
      name: "Future",
      avatarId: "cl_furry_red",
      isKids: false,
      createdAt: new Date(Date.now() + 120000),
      updatedAt: new Date(Date.now() + 120000),
    })
  );

  await assertFails(
    memberDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("prof_bad_lock").set({
      ownerUid: MEMBER_UID,
      name: "NoPin",
      avatarId: "cl_furry_red",
      isKids: false,
      isLocked: true,
      createdAt: nowPast,
      updatedAt: nowPast,
    })
  );

  await assertFails(
    outsiderDb.collection("users").doc(MEMBER_UID).collection("profiles").doc("default").get()
  );
  await assertFails(
    outsiderDb.collection("users").doc(OUTSIDER_UID).collection("profiles").doc("default").set({
      ownerUid: OUTSIDER_UID,
      name: "Unauthorized",
      avatarId: "cl_furry_red",
      isKids: false,
      createdAt: nowPast,
      updatedAt: nowPast,
    })
  );
});
