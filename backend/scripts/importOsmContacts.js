// Local, deliberate administrator import. No public API, no server-side automatic download.
const mongoose = require("mongoose");
const fs = require("node:fs");
const readline = require("node:readline");
const { randomUUID } = require("node:crypto");
const City = require("../models/City");
const OpenBusiness = require("../models/OpenBusiness");
const OpenCatalog = require("../models/OpenCatalog");
const { normalizeFeature } = require("../services/freeCatalogData");
const SCOPES = { gcc: ["AE", "SA", "QA", "KW", "BH"], gb: ["GB"], us: ["US"] };

async function run() {
  const [scope, file] = process.argv.slice(2);
  if (!Object.hasOwn(SCOPES, scope) || !file || !process.env.SEED_MONGO_URI) {
    throw new Error("Usage: set SEED_MONGO_URI and run node backend/scripts/importOsmContacts.js gcc|gb|us contacts.ndjson");
  }
  const countryCodes = SCOPES[scope];
  await mongoose.connect(process.env.SEED_MONGO_URI, { dbName: "malak_saad" });
  await OpenBusiness.init();
  const cities = await City.find({ countryCode: { $in: countryCodes }, enabled: true }).lean();
  if (!cities.length) throw new Error("Seed the city catalog first.");
  const snapshot = randomUUID();
  let batch = [], candidates = 0, active = false;
  const flush = async () => {
    if (!batch.length) return;
    await OpenBusiness.bulkWrite(batch, { ordered: false });
    batch = [];
  };
  try {
    const input = readline.createInterface({ input: fs.createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
    for await (const line of input) {
      if (!line.trim()) continue;
      if (line.length > 10000) throw new Error("Invalid contact extract record.");
      const row = normalizeFeature(JSON.parse(line), cities);
      if (!row) continue;
      if (++candidates > 50000) throw new Error("Contact snapshot exceeds 50,000 record cap.");
      batch.push({ updateOne: { filter: { scope, snapshot, osmId: row.osmId },
        update: { $setOnInsert: { ...row, scope, snapshot } }, upsert: true } });
      if (batch.length === 500) await flush();
    }
    await flush();
    const count = await OpenBusiness.countDocuments({ scope, snapshot });
    if (count === 0) throw new Error("No matching explicit WhatsApp contacts found; previous catalog unchanged.");
    await OpenCatalog.updateOne({ _id: scope }, { $set: {
      snapshot, countryCodes, count, importedAt: new Date(),
    } }, { upsert: true });
    active = true;
    console.log("Free catalog published:", count, "contacts. Scope:", scope);
    // Old snapshots are intentionally not removed here (concurrent requests/imports).
  } catch (error) {
    if (!active) {
      // If publication outcome was uncertain, check the active pointer before cleanup.
      const current = await OpenCatalog.findById(scope).lean();
      if (current?.snapshot !== snapshot) await OpenBusiness.deleteMany({ scope, snapshot });
    }
    throw error;
  }
}

run().catch(error => { console.error("Catalog import failed:", error.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
