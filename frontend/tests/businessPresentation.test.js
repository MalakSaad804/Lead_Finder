import test from "node:test";
import assert from "node:assert/strict";
import { businessMapLink, embeddedBusinessMap, summarizeCardEvidence } from "../src/utils/businessPresentation.js";

test("official map link stays available without embed key", () => {
  const place = { googlePlaceId: "ChIJabc123", name: "Example business", mapLink: "https://maps.google.com/?cid=123" };
  assert.equal(businessMapLink(place), place.mapLink);
  assert.equal(embeddedBusinessMap(place, ""), "");
});

test("invalid map links fall back to safe official Google Maps place URL", () => {
  for (const mapLink of ["javascript:alert(1)", "https://maps.google.com.evil.example/", "http://maps.google.com/", "https://user:secret@maps.google.com/"]) {
    const url = new URL(businessMapLink({ mapLink, googlePlaceId: "ChIJabc123", name: "Example" }));
    assert.equal(url.origin, "https://www.google.com");
    assert.equal(url.pathname, "/maps/search/");
    assert.equal(url.searchParams.get("query_place_id"), "ChIJabc123");
  }
});

test("inline map requires a separate browser key and valid place ID", () => {
  const url = new URL(embeddedBusinessMap({ id: "ChIJabc123" }, "fixture-public-key"));
  assert.equal(url.origin, "https://www.google.com");
  assert.equal(url.searchParams.get("q"), "place_id:ChIJabc123");
  assert.equal(url.searchParams.get("key"), "fixture-public-key");
  assert.equal(embeddedBusinessMap({ id: "not a valid ID" }, "fixture-public-key"), "");
});

test("ordinary phone is never promoted to WhatsApp contact", () => {
  const evidence = summarizeCardEvidence({ success: true, phone: "+12345678901", whatsappContacts: [], chatWidgetStatus: "unknown" });
  assert.deepEqual(evidence.contacts, []);
  assert.equal(evidence.widgetStatus, "Unknown");
  assert.equal(summarizeCardEvidence({ success: false }), null);
});

test("only valid inspected published numbers and source pages become current-session evidence", () => {
  const evidence = summarizeCardEvidence({
    success: true,
    whatsappContacts: [
      { number: "+12345678901", pageUrl: "https://example.com/contact" },
      { number: "invalid", pageUrl: "https://example.com" },
    ],
    chatWidgetStatus: "not_detected_static",
    inspectedAt: "2026-12-22T00:00:00.000Z",
    inspectionComplete: true,
  });
  assert.deepEqual(evidence.contacts, [{ number: "+12345678901", pageUrl: "https://example.com/contact" }]);
  assert.equal(evidence.widgetStatus, "Not detected on inspected static pages");
  assert.equal(evidence.complete, true);
});
