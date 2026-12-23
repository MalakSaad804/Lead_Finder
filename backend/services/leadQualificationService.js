
const {
  parsePhoneNumberFromString,
} = require("libphonenumber-js/max");

// Normalize and Validate International WhatsApp Number
const normalizeWhatsAppNumber = (value) => {
  if (typeof value !== "string") {
    return null;
  }

  let number = value
    .trim()
    .replace(/^00/, "+")
    .replace(/[\s().-]/g, "");

  if (!/^\+?[1-9]\d{7,14}$/.test(number)) {
    return null;
  }

  if (!number.startsWith("+")) {
    number = `+${number}`;
  }

  try {
    const parsedNumber =
      parsePhoneNumberFromString(number);

    if (
      !parsedNumber ||
      !parsedNumber.isPossible() ||
      !parsedNumber.isValid()
    ) {
      return null;
    }

    return parsedNumber.number;
  } catch {
    return null;
  }
};

// Extract WhatsApp Number from Official Links
const extractWhatsAppNumber = (link) => {
  if (typeof link !== "string" || !link.trim()) {
    return null;
  }

  try {
    const url = new URL(link.trim());

    if (url.username || url.password || url.port) {
      return null;
    }

    const host = url.hostname.toLowerCase();

    let number = "";

    // WhatsApp Application Link
    if (
      url.protocol === "whatsapp:" &&
      host === "send"
    ) {
      number = url.searchParams.get("phone") || "";
    }

    // Official WhatsApp Website Links
    else if (url.protocol === "https:") {
      if (host === "wa.me") {
        number = decodeURIComponent(
          url.pathname.replace(/^\/+|\/+$/g, "")
        );
      } else if (
        host === "api.whatsapp.com" ||
        host === "web.whatsapp.com"
      ) {
        if (!/^\/send\/?$/.test(url.pathname)) {
          return null;
        }

        number = url.searchParams.get("phone") || "";
      } else {
        return null;
      }
    } else {
      return null;
    }

    return normalizeWhatsAppNumber(number);
  } catch {
    return null;
  }
};

// Qualify Business Lead
const qualifyLead = ({
  business = {},
  inspection = null,
  filters = {},
  previouslyExported = null,
} = {}) => {
  const websiteAvailable = Boolean(
    business.website
  );

  const inspectionSuccessful =
    inspection?.success === true;

  // Extract Valid WhatsApp Number
  const whatsappNumber = inspectionSuccessful
    ? extractWhatsAppNumber(
        inspection.whatsappLink
      )
    : null;

  const whatsappLinkFound = Boolean(
    whatsappNumber
  );

  // Detect Chatbot Status
  const chatbotFound =
    inspectionSuccessful &&
    typeof inspection.chatbotFound === "boolean"
      ? inspection.chatbotFound
      : null;

  const reasons = [];

  // Website Requirement
  if (
    filters.websiteRequired &&
    !websiteAvailable
  ) {
    reasons.push("Website not available.");
  }

  // Operational Business Requirement
  if (
    business.businessStatus &&
    business.businessStatus !== "OPERATIONAL"
  ) {
    reasons.push("Business is not operational.");
  }

  // WhatsApp Evidence Requirement
  if (!whatsappLinkFound) {
    reasons.push(
      "Valid WhatsApp contact link not detected."
    );
  }

  // Published WhatsApp Contact Requirement
  if (
    filters.whatsappConfirmedOnly &&
    !whatsappLinkFound
  ) {
    reasons.push(
      "No published WhatsApp contact link."
    );
  }

  // Without Chatbot Filter
  if (
    filters.withoutChatbotOnly &&
    chatbotFound !== false
  ) {
    reasons.push(
      chatbotFound === true
        ? "Chatbot detected."
        : "Chatbot status unknown."
    );
  }

  // Manual WhatsApp Filter
  if (
    filters.manualWhatsAppOnly &&
    !(
      inspectionSuccessful &&
      inspection.whatsappType === "manual" &&
      inspection.whatsappTypeVerified === true
    )
  ) {
    reasons.push(
      "Manual WhatsApp operation not verified."
    );
  }

  // Published Human Support Claim
  if (
    filters.manualWhatsAppClaimOnly &&
    inspection?.whatsappOperationClaim !==
      "manual_claim"
  ) {
    reasons.push(
      "No published human WhatsApp support claim found."
    );
  }

  // Known Chat Widget Filter
  if (
    filters.noKnownChatWidgetOnly &&
    inspection?.chatWidgetStatus !==
      "not_detected_static"
  ) {
    reasons.push(
      "Known chat widget detected or the static inspection was incomplete."
    );
  }

  // Previously Exported Filter
  if (
    filters.excludePreviouslyExported &&
    previouslyExported !== false
  ) {
    reasons.push(
      previouslyExported === true
        ? "Lead previously exported."
        : "Export history not verified."
    );
  }

  // Verified Manual WhatsApp
  const manual =
    inspectionSuccessful &&
    inspection.whatsappType === "manual" &&
    inspection.whatsappTypeVerified === true;

  // Lead Scoring
  const scoring = {
    score:
      (websiteAvailable ? 20 : 0) +
      (whatsappLinkFound ? 40 : 0) +
      (manual ? 20 : 0) +
      (chatbotFound === false ? 20 : 0),

    category:
      whatsappLinkFound &&
      manual &&
      chatbotFound === false
        ? "Hot"
        : whatsappLinkFound
          ? "Warm"
          : "Cold",
  };

  // Return Qualified Lead
  return {
    qualified: reasons.length === 0,

    websiteAvailable,

    inspectionSuccessful,

    whatsappFound: whatsappLinkFound,

    whatsappNumber,

    whatsappStatus: whatsappLinkFound
      ? inspection.whatsappSource === "published_text"
        ? "published_text"
        : "published_link"
      : "not_verified",

    whatsappType: manual
      ? "manual"
      : "unknown",

    whatsappOperationClaim:
      inspection?.whatsappOperationClaim ||
      "unknown",

    chatWidgetStatus:
      inspection?.chatWidgetStatus ||
      "unknown",

    chatbotFound,

    chatbotName: inspectionSuccessful
      ? inspection.chatbotName || null
      : null,

    score: scoring.score,

    category: scoring.category,

    rejectionReasons: reasons,
  };
};

// Export Functions
module.exports = {
  normalizeWhatsAppNumber,
  extractWhatsAppNumber,
  qualifyLead,
};
