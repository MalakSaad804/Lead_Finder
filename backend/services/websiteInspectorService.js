
const { chromium } = require("playwright");

const {
  calculateLeadScore,
} = require("./leadScoringService");

const inspectWebsite = async (websiteUrl) => {
  let browser;

  try {
    browser = await chromium.launch({
      headless: true,
    });

    const page = await browser.newPage();

    await page.goto(websiteUrl, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    // Website Title
    const websiteTitle = await page.title();

    // Website Description
    const description = await page.evaluate(() => {
      const meta = document.querySelector(
        'meta[name="description"]'
      );

      return meta ? meta.getAttribute("content") : null;
    });

    // WhatsApp Detection
    const whatsappLink = await page.evaluate(() => {
      const links = Array.from(
        document.querySelectorAll("a[href]")
      );

      const whatsapp = links.find((link) => {
        const href = link.href.toLowerCase();

        return (
          href.includes("wa.me/") ||
          href.includes("api.whatsapp.com") ||
          href.includes("whatsapp.com")
        );
      });

      return whatsapp ? whatsapp.href : null;
    });

    // Chatbot Detection
    const chatbotResult = await page.evaluate(() => {
      const pageContent =
        document.documentElement.innerHTML.toLowerCase();

      const chatbotPlatforms = [
        {
          name: "Tidio",
          keywords: ["tidio", "code.tidio.co"],
        },
        {
          name: "Intercom",
          keywords: ["intercom", "widget.intercom.io"],
        },
        {
          name: "Crisp",
          keywords: ["crisp.chat", "client.crisp.chat"],
        },
        {
          name: "Tawk.to",
          keywords: ["tawk.to", "embed.tawk.to"],
        },
      ];

      const detected = chatbotPlatforms.find((platform) =>
        platform.keywords.some((keyword) =>
          pageContent.includes(keyword)
        )
      );

      return {
        found: Boolean(detected),
        name: detected ? detected.name : "Not available",
      };
    });

    // Lead Scoring
    const leadScore = calculateLeadScore({
      websiteAvailable: true,
      whatsappFound: Boolean(whatsappLink),
      chatbotFound: chatbotResult.found,
    });

    return {
      success: true,
      url: websiteUrl,
      title: websiteTitle,
      description:
        description || "Description not available",

      whatsappFound: Boolean(whatsappLink),
      whatsappLink: whatsappLink || "Not available",

      chatbotFound: chatbotResult.found,
      chatbotName: chatbotResult.name,

      leadScore: leadScore.score,
      leadCategory: leadScore.category,
    };

  } catch (error) {
    return {
      success: false,
      url: websiteUrl,
      message: error.message,
    };

  } finally {
    if (browser) {
      await browser.close();
    }
  }
};

module.exports = { inspectWebsite };
