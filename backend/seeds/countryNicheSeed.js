const mongoose = require("mongoose");
const CountryNiche = require("../models/CountryNiche");

const countries = [
  {
    country: "United Arab Emirates",
    countryCode: "AE",
    niches: ["REAL_ESTATE", "CLINICS"],
  },
  {
    country: "Saudi Arabia",
    countryCode: "SA",
    niches: ["REAL_ESTATE", "CLINICS"],
  },
  {
    country: "Qatar",
    countryCode: "QA",
    niches: ["REAL_ESTATE", "CLINICS"],
  },
  {
    country: "Kuwait",
    countryCode: "KW",
    niches: ["REAL_ESTATE", "CLINICS"],
  },
  {
    country: "Bahrain",
    countryCode: "BH",
    niches: ["REAL_ESTATE", "CLINICS"],
  },
  {
    country: "United Kingdom",
    countryCode: "GB",
    niches: ["CLINICS", "B2B_AGENCIES", "SAAS"],
  },
  {
    country: "United States",
    countryCode: "US",
    niches: [
      "REAL_ESTATE",
      "CLINICS",
      "B2B_AGENCIES",
      "SAAS",
    ],
  },
];

const nicheNames = {
  REAL_ESTATE: "Real Estate",
  CLINICS: "Clinics",
  B2B_AGENCIES: "B2B Agencies",
  SAAS: "SaaS",
};

const records = countries.flatMap((country) =>
  country.niches.map((nicheCode) => ({
    country: country.country,
    countryCode: country.countryCode,
    niche: nicheNames[nicheCode],
    nicheCode,
    enabled: true,
  }))
);

const seedCountryNiches = async () => {
  try {
    await mongoose.connect(
      process.env.SEED_MONGO_URI ||
        "mongodb://localhost:27017",
      {
        dbName: "malak_saad",
      }
    );

    console.log("MongoDB Connected Successfully!");

    await CountryNiche.init();

    let inserted = 0;
    let existing = 0;

    for (const record of records) {
      const result = await CountryNiche.updateOne(
        {
          countryCode: record.countryCode,
          nicheCode: record.nicheCode,
        },
        {
          $setOnInsert: record,
        },
        {
          upsert: true,
          runValidators: true,
        }
      );

      if (result.upsertedCount > 0) {
        inserted++;
      } else {
        existing++;
      }
    }

    const total = await CountryNiche.countDocuments();

    console.log("==============================");
    console.log("Country-Niche Seed Completed!");
    console.log("Countries:", countries.length);
    console.log("Niches:", Object.keys(nicheNames).length);
    console.log("Allowed Combinations:", records.length);
    console.log("New Records:", inserted);
    console.log("Existing Records:", existing);
    console.log("Total Database Records:", total);
    console.log("==============================");

  } catch (error) {
    console.error("Seed Error:", error.message);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
};

seedCountryNiches();

