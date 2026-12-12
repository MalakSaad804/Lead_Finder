const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const City = require("../models/City");

// Supported Country Codes
const supportedCountries = new Set([
  "AE",
  "SA",
  "QA",
  "KW",
  "BH",
  "GB",
  "US",
]);

const citiesPath = path.join(
  __dirname,
  "../datasets/cities15000.txt"
);

const adminPath = path.join(
  __dirname,
  "../datasets/admin1CodesASCII.txt"
);

// Load State and Region Names
const loadAdminRegions = () => {
  const regions = new Map();

  const lines = fs
    .readFileSync(adminPath, "utf8")
    .split(/\r?\n/);

  for (const line of lines) {
    if (!line.trim()) continue;

    const columns = line.split("\t");

    if (columns.length < 2) continue;

    regions.set(columns[0], columns[1]);
  }

  return regions;
};

// Load Supported Cities
const loadCities = (regions) => {
  const lines = fs
    .readFileSync(citiesPath, "utf8")
    .split(/\r?\n/);

  const cities = [];

  for (const line of lines) {
    if (!line.trim()) continue;

    const columns = line.split("\t");

    if (columns.length < 19) continue;

    const countryCode = columns[8];

    if (!supportedCountries.has(countryCode)) {
      continue;
    }

    const geonameId = Number(columns[0]);
    const name = columns[1].trim();
    const latitude = Number(columns[4]);
    const longitude = Number(columns[5]);
    const population = Number(columns[14]) || 0;

    const adminCode =
      `${countryCode}.${columns[10]}`;

    if (
      !Number.isSafeInteger(geonameId) ||
      geonameId <= 0 ||
      !name ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      continue;
    }

    cities.push({
      geonameId,
      countryCode,
      name,

      admin1:
        regions.get(adminCode) ||
        columns[10] ||
        "",

      latitude,
      longitude,
      population: Math.max(0, population),
      enabled: true,
    });
  }

  return cities;
};

// Seed City Catalog
const seedCities = async () => {
  try {
    const regions = loadAdminRegions();
    const cities = loadCities(regions);

    if (cities.length === 0) {
      throw new Error("No supported cities found.");
    }

    // Local or Explicit Production Database
    await mongoose.connect(
      process.env.SEED_MONGO_URI ||
        "mongodb://localhost:27017",
      {
        dbName: "malak_saad",
      }
    );

    console.log("MongoDB Connected Successfully!");

    await City.init();

    console.log("Supported Cities Found:", cities.length);

    let inserted = 0;
    let existing = 0;

    const batchSize = 500;

    for (
      let index = 0;
      index < cities.length;
      index += batchSize
    ) {
      const batch = cities.slice(
        index,
        index + batchSize
      );

      const operations = batch.map((city) => ({
        updateOne: {
          filter: {
            geonameId: city.geonameId,
          },

          update: {
            $setOnInsert: city,
          },

          upsert: true,
        },
      }));

      const result = await City.bulkWrite(
        operations,
        {
          ordered: false,
        }
      );

      inserted += result.upsertedCount;
      existing += result.matchedCount;

      console.log(
        `Processed: ${Math.min(
          index + batchSize,
          cities.length
        )}/${cities.length}`
      );
    }

    console.log("==============================");
    console.log("City Catalog Seed Completed!");
    console.log("New Cities:", inserted);
    console.log("Existing Cities:", existing);
    console.log("==============================");

    // Country-wise City Counts
    for (const countryCode of supportedCountries) {
      const count = await City.countDocuments({
        countryCode,
      });

      console.log(`${countryCode}: ${count} cities`);
    }

    const total = await City.countDocuments({
      countryCode: {
        $in: [...supportedCountries],
      },
    });

    console.log("==============================");
    console.log("Total Supported Cities:", total);
    console.log("Data Source: GeoNames (CC BY 4.0)");
    console.log("==============================");

  } catch (error) {
    console.error("City Seed Error:", error.message);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
};

seedCities();

