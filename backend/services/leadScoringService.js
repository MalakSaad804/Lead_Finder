
const calculateLeadScore = ({
  websiteAvailable = false,
  whatsappFound = false,
  chatbotFound = false,
}) => {
  let score = 0;

  if (websiteAvailable) score += 30;
  if (whatsappFound) score += 40;
  if (chatbotFound) score += 30;

  let category = "Cold";

  if (score >= 70) {
    category = "Hot";
  } else if (score >= 40) {
    category = "Warm";
  }

  return {
    score,
    category,
  };
};

module.exports = { calculateLeadScore };
