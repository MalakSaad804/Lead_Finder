// Contact fields raise Google's Text Search SKU tier. Only the server-approved
// interactive path can opt in; background discovery remains on basic fields.
const BASIC_FIELDS = [
  "places.id", "places.displayName", "places.formattedAddress",
  "places.location", "places.googleMapsUri", "places.businessStatus",
  "places.attributions", "nextPageToken",
];
const CONTACT_FIELDS = [
  "places.internationalPhoneNumber", "places.nationalPhoneNumber", "places.websiteUri",
];
const searchFields = (includeContactFields = false) =>
  [...BASIC_FIELDS, ...(includeContactFields === true ? CONTACT_FIELDS : [])].join(",");
module.exports = { searchFields };
