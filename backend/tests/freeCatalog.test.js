const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { publishedWhatsapp, classifyNiche, normalizeFeature, presentFeature } = require("../services/freeCatalogData");
const cities = [
  { geonameId: 1, name: "Example City", countryCode: "BH", latitude: 26.2, longitude: 50.6 },
  { geonameId: 2, name: "Other City", countryCode: "SA", latitude: 26.201, longitude: 50.601 },
];
const feature = { osmId: "node/100", latitude: 26.202, longitude: 50.602, tags: {
  name: "Example Business", office: "estate_agent", "addr:country": "BH", "contact:whatsapp": "+12025550123",
} };

test("free catalog never guesses WhatsApp from regular business phone", () => {
  assert.equal(publishedWhatsapp("+1 (202) 555-0123"), "+12025550123");
  assert.equal(publishedWhatsapp("https://wa.me/12025550123"), "+12025550123");
  assert.equal(publishedWhatsapp("2025550123"), null);
  assert.equal(publishedWhatsapp("https://fake.example/12025550123"), null);
  assert.equal(normalizeFeature({ ...feature, tags: { ...feature.tags, "contact:whatsapp": undefined, phone: "+12025550123" } }, cities), null);
});
test("free catalog filters known niche, location and country tags without inventing attributes", () => {
  assert.equal(classifyNiche({ office: "estate_agent" }), "REAL_ESTATE");
  assert.equal(classifyNiche({ amenity: "clinic" }), "CLINICS");
  assert.equal(classifyNiche({ office: "company" }), null);
  const row = normalizeFeature(feature, cities);
  assert.equal(row.countryCode, "BH");
  assert.equal(row.cityId, 1);
  assert.equal(row.whatsappNumber, "+12025550123");
  assert.equal(normalizeFeature({ ...feature, latitude: 0, longitude: 0 }, cities), null);
  assert.equal(normalizeFeature({ ...feature, tags: { ...feature.tags, "addr:country": "AE" } }, cities), null);
  const card = presentFeature(row);
  assert.match(card.mapLink, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.equal(card.sourceUrl, "https://www.openstreetmap.org/node/100");
  assert.equal(card.whatsappNumber, row.whatsappNumber);
});
function controller({ catalogs = [], rows = [], validationError = null } = {}) {
  let queried = false, queryFilter = null, limit = null;
  const mock = {
    "../models/OpenBusiness": { async aggregate(pipeline) {
      queried = true; queryFilter = pipeline[0].$match;
      limit = pipeline.at(-1).$limit;
      assert.equal(pipeline[2].$group._id, "$whatsappNumber");
      return rows;
    } },
    "../models/OpenCatalog": { find: () => ({ lean: async () => catalogs }) },
    "../services/searchValidationService": { validateSearchJob: async () => {
      if (validationError) throw validationError;
      return { countryCode: "BH", nicheCode: "REAL_ESTATE", cityIds: [1], requestedLeads: 10 };
    } },
    "../services/freeCatalogData": require("../services/freeCatalogData"),
    "../services/freeCatalogQuota": { grantFreeResults: async (user, count) => { assert.equal(user, "example-user"); return count; } },
  };
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve("../controllers/freeCatalogController"), "utf8"), {
    module: mod, require: id => { assert.ok(Object.hasOwn(mock, id), id); return mock[id]; },
  });
  const response = {
    code: 200, set() {}, status(n) { this.code = n; return this; }, json(value) { this.body = value; return this; },
  };
  return { response, queried: () => queried, queryFilter: () => queryFilter, limit: () => limit,
    run: () => mod.exports.searchFreeCatalog({ body: {}, user: { id: "example-user" } }, response) };
}
test("unseeded free catalog reports missing data without any provider request", async () => {
  const fixture = controller();
  await fixture.run();
  assert.equal(fixture.response.body.catalogReady, false);
  assert.equal(fixture.response.body.data.length, 0);
  assert.equal(fixture.queried(), false);
});
test("free result endpoint reads only published snapshot and bounded selected cities", async () => {
  const fixture = controller({
    catalogs: [{ _id: "gcc", snapshot: "published", importedAt: "2026-12-22" }],
    rows: [normalizeFeature(feature, cities)],
  });
  await fixture.run();
  assert.equal(fixture.limit(), 10);
  assert.equal(fixture.queryFilter().$or[0].snapshot, "published");
  assert.equal(fixture.queryFilter().cityId.$in[0], 1);
  assert.equal(fixture.response.body.data[0].whatsappNumber, "+12025550123");
  assert.equal(fixture.response.body.count, 1);
});

test("free quota trims to remaining capacity and retries a concurrent grant", async () => {
  const used = { generatedLeads: 195, reservedLeads: 2 };
  const attempts = [];
  const mock = {
    "../models/DailyUsage": {
      init: async () => {},
      findOne: () => ({ lean: async () => ({ ...used }) }),
      findOneAndUpdate: async (filter, update) => {
        const n = update.$inc.generatedLeads;
        attempts.push(n);
        if (attempts.length === 1) { used.generatedLeads++; return null; }
        assert.ok(used.generatedLeads + used.reservedLeads + n <= 200);
        used.generatedLeads += n; return used;
      },
    },
    "../config/searchConfig": { DAILY_LEAD_LIMIT: 200 },
    "./dailyUsageService": { ensureDailyUsage: async () => "2026-12-22" },
  };
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve("../services/freeCatalogQuota"), "utf8"), {
    module: mod, require: id => { assert.ok(Object.hasOwn(mock, id)); return mock[id]; },
  });
  assert.equal(await mod.exports.grantFreeResults("user", 10), 2);
  assert.deepEqual(attempts, [3, 2]);
  assert.equal(await mod.exports.grantFreeResults("user", 10), 0);
});
