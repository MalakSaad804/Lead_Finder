const { extractWhatsAppNumber } = require("./leadQualificationService");
const http = require("node:http");
const https = require("node:https");

const {
  validatePublicUrl,
} = require("./websiteSecurityService");

const {
  calculateLeadScore,
} = require("./leadScoringService");

const MAX_REDIRECTS = 3;
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT = 15000;

// Fetch Website Using Validated IP
const fetchPublicPage = async (value, redirects = 0) => {
  if (redirects > MAX_REDIRECTS) {
    throw new Error("Too many website redirects.");
  }

  const validated = await validatePublicUrl(value);
  const url = new URL(validated.url);
  const address = validated.addresses[0];
  const family = address.includes(":") ? 6 : 4;

  const transport =
    url.protocol === "https:" ? https : http;

  const response = await new Promise((resolve, reject) => {
    const request = transport.get(
      url,
      {
        agent: false,
        autoSelectFamily: false,
        family,

        lookup: (hostname, options, callback) => {
          if (options.all) {
            callback(null, [{ address, family }]);
          } else {
            callback(null, address, family);
          }
        },

        headers: {
          "User-Agent": "LeadFinder Website Inspector",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Encoding": "identity",
        },
      },

      (res) => {
        const status = res.statusCode || 0;

        if (
          [301, 302, 303, 307, 308].includes(status) &&
          res.headers.location
        ) {
          res.destroy();

          return resolve({
            redirect: new URL(
              res.headers.location,
              url
            ).href,
          });
        }

        if (status < 200 || status >= 300) {
          res.destroy();
          return reject(new Error(`Website HTTP ${status}`));
        }

        const contentType =
          res.headers["content-type"] || "";

        if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
          res.destroy();
          return reject(new Error("Unsupported website content."));
        }

        let size = 0;
        const chunks = [];

        res.on("data", (chunk) => {
          size += chunk.length;

          if (size > MAX_BYTES) {
            request.destroy(
              new Error("Website response too large.")
            );
            return;
          }

          chunks.push(chunk);
        });

        res.on("end", () => {
          resolve({
            html: Buffer.concat(chunks).toString("utf8"),
            url: url.href,
          });
        });

        res.on("error", reject);
      }
    );

    const timer = setTimeout(() => {
      request.destroy(
        new Error("Website inspection timed out.")
      );
    }, TIMEOUT);

    request.on("close", () => clearTimeout(timer));
    request.on("error", reject);
  });

  if (response.redirect) {
    return fetchPublicPage(
      response.redirect,
      redirects + 1
    );
  }

  return response;
};

// Inspect Public Business Website
const inspectWebsite = async (websiteUrl) => {
  try {
    const { html, url } = await fetchPublicPage(
      websiteUrl
    );

    const title =
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
        ?.trim() || "Title not available";

    const description =
      html.match(
        /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i
      )?.[1] || "Description not available";

    // Detect WhatsApp Contact Links
    const links = [
      ...html.matchAll(
        /href\s*=\s*["']([^"']+)["']/gi
      ),
    ];

    let whatsappLink = null;

    for (const match of links) {
      try {
        const link = new URL(
          match[1].replace(/&amp;/g, "&"),
          url
        );

        if (
          link.protocol === "https:" &&
          [
            "wa.me",
            "api.whatsapp.com",
            "web.whatsapp.com",
          ].includes(link.hostname) && extractWhatsAppNumber(link.href)
        ) {
          whatsappLink = link.href;
          break;
        }
      } catch {
        continue;
      }
    }

    // Detect Known Chatbot Indicators
    const content = html.toLowerCase();

    const platforms = [
      { name: "Tidio", keyword: "tidio.co" },
      { name: "Intercom", keyword: "intercom.io" },
      { name: "Crisp", keyword: "crisp.chat" },
      { name: "Tawk.to", keyword: "tawk.to" },
      { name: "Chatbase", keyword: "chatbase.co" },
      { name: "Botpress", keyword: "botpress.cloud" },
      { name: "Zendesk", keyword: "zdassets.com" },
      { name: "LiveChat", keyword: "livechatinc.com" },
    ];

    const detected = platforms.find(
      (platform) => content.includes(platform.keyword)
    );

    const scoring = calculateLeadScore({
      websiteAvailable: true,
      whatsappFound: Boolean(whatsappLink),
      chatbotFound: Boolean(detected),
    });

    return {
      success: true,
      url,
      title,
      description,

      whatsappFound: Boolean(whatsappLink),
      whatsappLink: whatsappLink || "Not available",

      chatbotFound: detected ? true : null,
      chatbotName: detected?.name || "Not detected",

      inspectionMethod: "static_html",
      whatsappVerified: false,
      whatsappType: "unknown",

      leadScore: scoring.score,
      leadCategory: scoring.category,
    };

  } catch (error) {
    return {
      success: false,
      url: websiteUrl,
      message: error.message,
    };
  }
};

module.exports = { inspectWebsite };
