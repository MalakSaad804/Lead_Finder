import { useEffect, useState } from "react";
import backendApi from "../api/backendApi";

// ISO 3166-1 country/territory codes, independent of the paid market matrix.
const COUNTRY_CODES = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const EMPTY_RECORDS = [];
const CACHE = new Map();

export const WORLDWIDE_NICHES = [
  "Accounting", "Auto Repair", "B2B Agencies", "Bakery", "Bank", "Beauty Salon",
  "Car Dealership", "Clinics", "Clothing Store", "Construction", "Dental Clinic",
  "Education", "Electrician", "Event Management", "Fitness Center", "Furniture Store",
  "Gym", "Hair Salon", "Hospital", "Hotel", "HVAC", "Insurance Agency",
  "Law Firm", "Logistics", "Marketing Agency", "Medical Center", "Pharmacy",
  "Plumber", "Real Estate", "Restaurant", "Retail Store", "SaaS", "School",
  "Software House", "Travel Agency", "Veterinary Clinic", "Web Development Agency",
];

export function getWorldwideMarkets(configuredMarkets = []) {
  const byCode = new Map(configuredMarkets.map(m => [m.countryCode, m]));
  return COUNTRY_CODES.map(countryCode => {
    const configured = byCode.get(countryCode);
    return { countryCode,
      country: configured?.country || regionNames.of(countryCode),
      configured: Boolean(configured),
      niches: configured?.niches || [],
    };
  }).sort((a, b) => a.country.localeCompare(b.country));
}

// These are alternate names for the same country, not additional search regions.
const providerAliases = {
  US: "United States", GB: "United Kingdom", AE: "United Arab Emirates",
  TR: "Turkey", CZ: "Czech Republic", KR: "South Korea", KP: "North Korea",
  CI: "Ivory Coast", CD: "Democratic Republic of the Congo", CG: "Republic of the Congo",
  CV: "Cape Verde", SZ: "Swaziland", MK: "Macedonia", VN: "Vietnam",
  LA: "Laos", BO: "Bolivia", TZ: "Tanzania", MD: "Moldova",
  TW: "Taiwan", PS: "Palestine", MM: "Myanmar",
};

function toRecords(items) {
  const records = new Map();
  for (const item of items) {
    const name = String(typeof item === "string" ? item : item?.name || "").trim();
    if (!name || name.length > 150) continue;
    const key = name.toLocaleLowerCase();
    if (!records.has(key)) records.set(key, {
      // UI-only identity: never used as a GeoNames ID or included in free job payloads.
      geonameId: "free:" + key, name, admin1: item?.admin1 || "", population: Number(item?.population) || 0,
    });
  }
  return [...records.values()].sort((a,b) => a.name.localeCompare(b.name));
}

export function useWorldwideCities(country, code, configured) {
  const [state, setState] = useState({ country: "", records: EMPTY_RECORDS, loading: false, source: "" });

  useEffect(() => {
    if (!country || !code) return;
    const cached = CACHE.get(code);
    if (cached) {
      setState({ country, ...cached, loading: false });
      return;
    }
    const controller = new AbortController();
    const signal = controller.signal;
    setState({ country, records: EMPTY_RECORDS, loading: true, source: "" });

    async function load() {
      let records = [];
      let source = "";

      try {
        const response = await backendApi.get(
          "/markets/" + code + "/free-cities",
          { signal, timeout: 30000 }
        );

        if (response.data?.success && Array.isArray(response.data.data)) {
          records = toRecords(response.data.data);
          if (records.length) source = "GeoNames";
        }
      } catch {
        // Keep existing fallback.
      }

      if (signal.aborted) return;
      const names = [...new Set([country, providerAliases[code]].filter(Boolean))];
      for (const name of names) {
        if (signal.aborted) return;
        if (records.length) break;
        try {
          const response = await backendApi.post("/countries/cities", { country: name }, { signal, timeout: 20000 });
          if (!response.data?.error && Array.isArray(response.data?.data)) {
            records = toRecords(response.data.data);
            if (records.length) { source = "CountriesNow"; break; }
          }
        } catch {
          // The city service may be unavailable. Manual entry remains available.
        }
      }
      if (!records.length && configured && !signal.aborted) {
        try {
          const response = await backendApi.get(`/markets/${code}/cities`, {
            params: { page: 1, limit: 200 }, signal, timeout: 15000,
          });
          if (response.data?.success && Array.isArray(response.data?.data)) {
            records = toRecords(response.data.data);
            if (records.length) source = "GeoNames";
          }
        } catch { /* Manual city entry is still available. */ }
      }
      if (signal.aborted) return;
      if (records.length) {
        if (CACHE.size >= 20) CACHE.delete(CACHE.keys().next().value);
        CACHE.set(code, { records, source });
      }
      setState({ country, records, loading: false, source });
    }
    load();
    return () => controller.abort();
  }, [country, code, configured]);

  return country && state.country === country ? state : {
    records: EMPTY_RECORDS, loading: Boolean(country), source: "",
  };
}
