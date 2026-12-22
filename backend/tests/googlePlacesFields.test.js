const test = require("node:test");
const assert = require("node:assert/strict");
const { searchFields } = require("../services/googlePlacesFields");

test("basic text search never requests higher-tier phone or website fields by default", () => {
  for (const opt of [undefined, false, "true", 1]) {
    const fields = searchFields(opt).split(",");
    assert.ok(fields.includes("places.googleMapsUri"));
    assert.ok(!fields.includes("places.internationalPhoneNumber"));
    assert.ok(!fields.includes("places.websiteUri"));
  }
});

test("explicit approved server option adds phone and website, not fictitious WhatsApp fields", () => {
  const fields = searchFields(true).split(",");
  assert.ok(fields.includes("places.internationalPhoneNumber"));
  assert.ok(fields.includes("places.nationalPhoneNumber"));
  assert.ok(fields.includes("places.websiteUri"));
  assert.ok(!fields.some(field => /whatsapp/i.test(field)));
});
