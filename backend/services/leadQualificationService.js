const {
  calculateLeadScore,
} = require("./leadScoringService");

// Extract WhatsApp Number from Official Links
const extractWhatsAppNumber = (link) => {
  if (typeof link !== "string" || !link.trim()) {
    return null;
  }

  try {
    const url = new URL(link);

    if (url.protocol !== "https:") {
      return null;
    }

    const host = url.hostname.toLowerCase();

    let number = "";

    if (host === "wa.me") {
      number = url.pathname.replace(/^\/+/, "");
    } else if (
      host === "api.whatsapp.com" ||
      host === "web.whatsapp.com"
    ) {
      number = url.searchParams.get("phone") || "";
    } else {
      return null;
    }

    number = number.replace(/[\s()+-]/g, "");

    if (!/^[1-9]\d{7,14}$/.test(number)) {
      return null;
    }

    return `+${number}`;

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

  const whatsappNumber = inspectionSuccessful
    ? extractWhatsAppNumber(
        inspection.whatsappLink
      )
    : null;

  const whatsappLinkFound = Boolean(
    whatsappNumber
  );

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

  // Confirmed WhatsApp Requires Verification
  if (filters.whatsappConfirmedOnly) {
    reasons.push(
      "WhatsApp account verification unavailable."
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
  if (filters.manualWhatsAppOnly) {
    reasons.push(
      "Manual WhatsApp operation not verified."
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

  // Existing Lead Scoring
  const scoring = calculateLeadScore({
    websiteAvailable,
    whatsappFound: whatsappLinkFound,
    chatbotFound: chatbotFound === true,
  });

  return {
    qualified: reasons.length === 0,

    websiteAvailable,

    inspectionSuccessful,

    whatsappFound: whatsappLinkFound,

    whatsappNumber,

    whatsappStatus: whatsappLinkFound
      ? "link_detected"
      : "not_verified",

    whatsappType: "unknown",

    chatbotFound,

    chatbotName: inspectionSuccessful
      ? inspection.chatbotName || null
      : null,

    score: scoring.score,

    category: scoring.category,

    rejectionReasons: reasons,
  };
};

module.exports = {
  extractWhatsAppNumber,
  qualifyLead,
};

