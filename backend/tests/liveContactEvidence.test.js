const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildLiveContactEvidence, createLiveContactCache } = require("../services/liveContactEvidence");
const inspectedAt = "2026-12-22T12:00:00.000Z";
const report = {
  success: true, inspectedAt, inspectionComplete: true, chatWidgetStatus: "not_detected_static",
  whatsappContacts: [{ number: "+12025550123", link: "https://wa.me/12025550123", pageUrl: "https://example.test/contact?tracking=secret#here" }],
  name: "Do not cache", phone: "+12025550124", address: "Do not cache",
};
test("automatic results display only published WhatsApp evidence, not Google phone or provider data", () => {
  const evidence = buildLiveContactEvidence(report);
  assert.deepEqual(evidence, {
    contacts: [{ number: "+12025550123", pageUrl: "https://example.test/contact" }],
    inspectedAt, chatWidgetStatus: "not_detected_static", complete: true,
  });
  assert.equal(buildLiveContactEvidence({ ...report, success: false }), null);
  assert.equal(buildLiveContactEvidence({ ...report, whatsappContacts: [{ ...report.whatsappContacts[0], number: report.phone }] }), null);
  assert.equal(buildLiveContactEvidence({ ...report, whatsappContacts: [{ ...report.whatsappContacts[0], pageUrl: "javascript:alert(1)" }] }), null);
  assert.equal(buildLiveContactEvidence({ ...report, whatsappContacts: [] }), null);
  assert.equal(buildLiveContactEvidence({ ...report, inspectionComplete: false }).chatWidgetStatus, "unknown");
});
test("temporary evidence is isolated by owner, job, result, expires and cannot mutate cache", () => {
  let now = 100;
  const cache = createLiveContactCache({ ttlMs: 50, maxEntries: 2, now: () => now });
  const evidence = buildLiveContactEvidence(report);
  cache.publish("user", "job", "result", evidence);
  const result = cache.read("user", "job", "result");
  assert.equal(result.contacts[0].number, "+12025550123");
  result.contacts.pop();
  assert.equal(cache.read("user", "job", "result").contacts.length, 1);
  assert.equal(cache.read("other", "job", "result"), null);
  assert.equal(cache.read("user", "other", "result"), null);
  assert.equal(cache.read("user", "job", "other"), null);
  now = 149;
  assert.ok(cache.read("user", "job", "result"));
  now = 150;
  assert.equal(cache.read("user", "job", "result"), null);
});
test("cache is bounded and empty inspections are ignored", () => {
  const cache = createLiveContactCache({ maxEntries: 2 });
  for (const result of [1, 2, 3]) cache.publish("user", "job", result, buildLiveContactEvidence(report));
  assert.equal(cache.read("user", "job", 1), null);
  assert.ok(cache.read("user", "job", 2));
  assert.ok(cache.read("user", "job", 3));
  cache.publish("user", "job", 3, null);
  assert.ok(cache.read("user", "job", 3));
});
