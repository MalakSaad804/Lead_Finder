// Fixed keyword pack, not arbitrary user-supplied search strings.
const GULF = Object.freeze({
  AE: "الإمارات العربية المتحدة", SA: "المملكة العربية السعودية",
  QA: "قطر", KW: "الكويت", BH: "البحرين",
});
const ARABIC_NICHES = Object.freeze({
  REAL_ESTATE: "شركات عقارية", CLINICS: "عيادات طبية",
});

function discoveryVariants(countryCode, nicheCode) {
  const variants = [{ languageCode: "en" }];
  if (Object.hasOwn(GULF, countryCode) && Object.hasOwn(ARABIC_NICHES, nicheCode)) {
    variants.push({ languageCode: "ar", country: GULF[countryCode], niche: ARABIC_NICHES[nicheCode] });
  }
  return variants;
}
module.exports = { discoveryVariants };
