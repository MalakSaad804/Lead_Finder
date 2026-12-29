const {
  extractBusinessContactEvidence,
  summarizeBusinessContactEvidence,
} = require("./businessContactEvidenceService");


const {
  extractWhatsAppNumber,
  normalizeWhatsAppNumber,
} = require("./leadQualificationService");

// Decode HTML entities
const decode = (value) =>
  String(value || "").replace(
    /&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,
    (match, code) => {
      const names = {
        amp: "&",
        quot: '"',
        apos: "'",
        lt: "<",
        gt: ">",
        nbsp: " ",
      };

      const lower = code.toLowerCase();

      if (Object.hasOwn(names, lower)) {
        return names[lower];
      }

      const n = lower.startsWith("#x")
        ? parseInt(lower.slice(2), 16)
        : parseInt(lower.slice(1), 10);

      return Number.isSafeInteger(n) &&
        n >= 0 &&
        n <= 0x10ffff &&
        !(n >= 0xd800 && n <= 0xdfff)
        ? String.fromCodePoint(n)
        : "";
    }
  );

// Convert HTML into plain text
const textOnly = (value) =>
  decode(
    String(value || "").replace(/<[^>]*>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();

// Remove non-visible HTML content
const stripHidden = (html) =>
  html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      ""
    );

// Extract HTML attribute
const attr = (tag, name) => {
  const m = tag.match(
    new RegExp(
      `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\x60]+))`,
      "i"
    )
  );

  return m
    ? decode(m[1] ?? m[2] ?? m[3])
    : "";
};

// Extract publicly listed WhatsApp numbers
function extractPublishedWhatsAppNumbers(text, countryCode) {
  const numbers = new Set();

  const pattern =
    /(?:whatsapp|whats\s*app|\u0648\u0627\u0679\u0633\s*\u0627\u06CC\u067E|\u0648\u0627\u062A\u0633\s*\u0627\u0628|\u0648\u0627\u062A\u0633\s*\u0622\u0628)\s*(?:number|contact|no\.?)?\s*[:\-]?\s*((?:\+|00)[1-9][\d\s().-]{6,22}\d)/gi;

  for (const match of text.matchAll(pattern)) {
    const number = normalizeWhatsAppNumber(
      match[1]
    );

    if (number) {
      numbers.add(number);
    }

    if (numbers.size >= 20) break;
  }

  if (countryCode) {
    const { parsePhoneNumberFromString } = require("libphonenumber-js/max");
    const local = /\bwhats\s*app\b(?:\s+(?:number|contact|no\.?))?\s*[:\uFF1A-]\s*(\(?\d[\d(). -]{6,20}\d)(?!\d)/gi;
    for (const match of text.matchAll(local)) {
      try {
        const parsed = parsePhoneNumberFromString(match[1].trim(), {defaultCountry: countryCode, extract:false});
        if (parsed && parsed.isValid() && parsed.country === countryCode) numbers.add(parsed.number);
      } catch {}
      if (numbers.size >= 20) break;
    }
  }
  return [...numbers].slice(0,20);
}

// Supported Chatbot and Chat Widget Platforms
const widgets = [
  {
    name: "Botpress",
    domains: [
      "cdn.botpress.cloud",
      "mediafiles.botpress.cloud",
    ],
    type: "bot_platform",
  },
  {
    name: "Chatbase",
    domains: ["chatbase.co"],
    type: "bot_platform",
  },
  {
    name: "Tidio",
    domains: ["code.tidio.co"],
    type: "chat_widget",
  },
  {
    name: "Intercom",
    domains: [
      "widget.intercom.io",
      "js.intercomcdn.com",
    ],
    type: "chat_widget",
  },
  {
    name: "Crisp",
    domains: ["client.crisp.chat"],
    type: "chat_widget",
  },
  {
    name: "Tawk.to",
    domains: ["embed.tawk.to"],
    type: "chat_widget",
  },
  {
    name: "Zendesk",
    domains: ["static.zdassets.com"],
    type: "chat_widget",
  },
  {
    name: "LiveChat",
    domains: ["cdn.livechatinc.com"],
    type: "chat_widget",
  },
  {
    name: "Manychat",
    domains: ["widget.manychat.com"],
    type: "automation_platform",
  },
  {
    name: "HubSpot Chat",
    domains: ["js.usemessages.com"],
    type: "chat_widget",
  },
  {
    name: "Drift",
    domains: ["js.driftt.com"],
    type: "chat_widget",
  },
];

const sameOrChild = (host, base) =>
  host === base || host.endsWith("." + base);

// Contact page detection
const contactPattern =
  /(?:get[\s_-]*in[\s_-]*touch|reach[\s_-]*us|help|contact(?:[\s_-]*us)?|about(?:[\s_-]*us)?|support|faq(?:s)?|customer[\s_-]*care|customer[\s_-]*service|Ø§ØªØµÙ„|ØªÙˆØ§ØµÙ„|Ù…Ù†[\s_-]*Ù†Ø­Ù†|Ø§Ù„Ø¯Ø¹Ù…)/i;


// WhatsApp operation claims from explicitly published link labels.

const humanClaim = /\b(?:human\s+(?:agent|support|operator|assistant)|live\s+(?:agent|person|support)|manual\s+(?:reply|replies|response|responses|support|operation)|(?:chat|speak|talk|connect)\s+(?:directly\s+)?(?:with|to)\s+(?:(?:a|an|our|real|live|actual)\s+){0,3}(?:human|person|staff))\b/i;

const automatedClaim = /\b(?:automated\s+(?:reply|replies|response|responses|assistant|chat|support|messages?)|auto[ -]?repl(?:y|ies)|(?:ai|virtual)\s+(?:assistant|agent|bot|chatbot)|chatbot|whatsapp\s+bot)\b/i;

const negativeHuman = /\b(?:no|not|without|instead of|rather than|do not)\s+(?:(?:use|using|have|offer|a|an|any|real|live|actual|our|handled by|answered by)\s+){0,4}(?:human|person|staff|team|agent|manual)\b/i;

const negativeBot = /\b(?:no|not|without|instead of|rather than|do not)\s+(?:(?:use|using|have|offer|a|an|any)\s+){0,4}(?:chatbot|bot|automated|auto[ -]?repl\w*|ai|virtual)\b/i;

function detectOperationClaim(context) {
  const manual = humanClaim.test(context) && !negativeHuman.test(context);
  const automated = automatedClaim.test(context) && !negativeBot.test(context);

  return manual && automated
    ? "conflicting_claim"
    : manual
      ? "manual_claim"
      : automated
        ? "automated_claim"
        : "unknown";
}


function operationObservations(html, pageUrl, countryCode) {
  const results = [];

  const wa = "whats\\s*app";

  const human = "(?:human\\s+(?:agents?|operators?|support|staff|team)|live\\s+(?:agents?|operators?|person|staff|support)|real\\s+(?:people|person|human)|manual\\s+(?:replies|responses|support))";

  const bot = "(?:chatbot|bot|(?:ai|virtual|automated)\\s+(?:assistant|agent|bot|chatbot)|automated\\s+(?:replies|responses|messages|support)|auto[ -]?replies)";

  const channel = wa + "\\s+(?:customer\\s+)?(?:support|helpdesk|chat|messages|replies|responses)";

  const actor = "(?:(?:a|an|our|the)\\s+)?";

  const connection =
    "\\s+(?:on|via|through|over)\\s+" + wa + "\\b";

  const tiedToSupport = mode => new RegExp(
    "\\b" + channel +
    "\\s*(?::|(?:is|are)\\s+(?:(?:handled|answered|managed|staffed|provided|operated|run)\\s+by)?|uses|has|offers)\\s*" +
    actor + mode + "\\b" +
    "|\\b(?:chat|speak|talk|connect)\\s+(?:directly\\s+)?(?:with|to)\\s+" +
    actor + mode + connection +
    "|\\b(?:receive|get|expect)\\s+" +
    actor + mode + connection,
    "i"
  );

  const manual = tiedToSupport(human);
  const automated = tiedToSupport(bot);

  const autoExtra = /\b(?:our\s+whats\s*app\s+(?:chatbot|bot|virtual assistant)\s+(?:(?:will|can)\s+)?(?:answers?|helps?|responds?|replies|handles?|assists?|guides?)|(?:chat|talk)\s+(?:with|to)\s+(?:our|the)\s+whats\s*app\s+(?:chatbot|bot|virtual assistant)|whats\s*app\s+(?:support|replies|responses|messages)\s+(?:is|are)\s+(?:fully\s+)?automated)\b/i;

  const manualExtra = /\b(?:our\s+whats\s*app\s+(?:agents?|team|staff)\s+(?:reply|respond|answer)\s+manually|whats\s*app\s+(?:replies|responses|messages)\s+(?:are|is)\s+(?:answered|handled|sent)\s+manually)\b/i;

  const ambiguous = /\b(?:no|not|never|without|instead|rather than|if|could|might|may|would|example|demo|tutorial|template|build|develop|create|sell|implement)\b/i;

  const blocks = html.split(
    /<\/?(?:address|article|aside|blockquote|div|dl|dt|dd|footer|h[1-6]|header|li|main|nav|p|section|table|td|th|tr|ul|ol|br|hr|summary|details|form)\b[^>]*>/gi
  );

  for (const block of blocks) {
    if (results.length >= 30) break;

    if (
      block.length > 2400 ||
      !/whats\s*app/i.test(block)
    ) continue;

    const words = textOnly(block);

    const numbers = new Set(
      extractPublishedWhatsAppNumbers(
        words,
        countryCode
      )
    );

    for (const match of block.matchAll(
      /<(?:a|button)\b([^>]{0,4096})>/gi
    )) {
      try {
        const href =
          attr(match[1], "href") ||
          attr(match[1], "data-href") ||
          attr(match[1], "data-url");

        if (!href) continue;

        const number = extractWhatsAppNumber(
          new URL(href, pageUrl).href
        );

        if (number) numbers.add(number);
      } catch {}
    }

    if (numbers.size > 1) continue;

    for (const sentence of words.split(/(?<=[.!?])\s+/)) {
      if (results.length >= 30) break;

      if (
        sentence.length > 320 ||
        ambiguous.test(sentence)
      ) continue;

      const h =
        manual.test(sentence) ||
        manualExtra.test(sentence);

      const a =
        automated.test(sentence) ||
        autoExtra.test(sentence);

      if (!h && !a) continue;

      if (
        !numbers.size &&
        /(?:\+|00)[1-9][\d ().-]{6,}\d/.test(sentence)
      ) continue;

      results.push({
        number:
          numbers.size === 1
            ? [...numbers][0]
            : null,

        claim:
          h && a
            ? "conflicting_claim"
            : h
              ? "manual_claim"
              : "automated_claim",

        excerpt: sentence,
        pageUrl
      });
    }
  }

  return results;
}

function enrichOperationClaims(evidence, pages) {
  const contacts = evidence.whatsappContacts || [];

  const observations = pages
    .filter(p => !p.optedOut)
    .flatMap(p => p.operationObservations || []);

  const distinct = new Set(
    contacts.map(c => c.number)
  );

  const updated = contacts.map(contact => {
    const matches = observations
      .filter(o =>
        o.number === contact.number ||
        (!o.number && distinct.size === 1)
      )
      .map(o => ({
        ...o,
        association: o.number
          ? "same_block_number"
          : "single_discovered_contact"
      }));

    if (!matches.length) return contact;

    const claims = [
      ...(contact.operationEvidence || []),
      ...matches
    ];

    const kinds = new Set([
      contact.operationClaim,
      ...claims.map(c => c.claim)
    ]);

    const mixed =
      kinds.has("conflicting_claim") ||
      (
        kinds.has("manual_claim") &&
        kinds.has("automated_claim")
      );

    const claim = mixed
      ? "conflicting_claim"
      : kinds.has("manual_claim")
        ? "manual_claim"
        : "automated_claim";

    const unique = [...new Map(
      claims.map(c => [
        JSON.stringify([
          c.claim,
          c.pageUrl,
          c.excerpt
        ]),
        c
      ])
    ).values()];

    const first = [...new Map(
      unique.map(c => [c.claim, c])
    ).values()];

    const operationEvidence = [
      ...new Set([...first, ...unique])
    ].slice(0, 6);

    const excerpt = !mixed
      ? operationEvidence.find(c =>
          c.claim === claim &&
          c.pageUrl === contact.pageUrl
        )?.excerpt || null
      : null;

    return {
      ...contact,
      operationClaim: claim,
      excerpt,
      operationEvidence
    };
  });

  const primary = updated.find(
    c => c.number === evidence.whatsappNumber
  );

  return {
    ...evidence,
    whatsappContacts: updated,
    whatsappOperationClaim:
      primary?.operationClaim || "unknown",
    whatsappClaimExcerpt:
      primary?.excerpt || null,
    whatsappTypeVerified: false
  };
}

// Analyze Website Page
function analyzePage(html, pageUrl, countryCode) {
  const source = String(html || "");

  const uncommented = source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      ""
    );

  const visible = stripHidden(source);

  const links = [];
  const candidates = [];
  const chatWidgets = [];

  // =====================================
  // 1. Detect WhatsApp Links
  // =====================================

  for (const match of visible.matchAll(
    /<(?:a|button)\b([^>]{0,4096})>/gi
  )) {
    try {
      const href = attr(match[1], "href") || attr(match[1], "data-href") || attr(match[1], "data-url");

      if (!href) continue;

      const url = new URL(href, pageUrl);

      if (url.username || url.password) {
        continue;
      }

      const fragment = visible.slice(
        match.index + match[0].length,
        match.index + match[0].length + 1024
      );

      const close = fragment.search(/<\/(?:a|button)\s*>/i);

      const nextAnchor = fragment.search(/<(?:a|button)\b/i);

      const label = textOnly(
        close >= 0 &&
          (nextAnchor < 0 || close < nextAnchor)
          ? fragment.slice(0, close)
          : ""
      ).slice(0, 180);

      const number = extractWhatsAppNumber(
        url.href
      );

      if (number && links.length < 20) {
        const context = [
          label,
          attr(match[1], "title"),
          attr(match[1], "aria-label"),
        ]
          .filter(Boolean)
          .join(" ")
          .slice(0, 300);

        const operationClaim = detectOperationClaim(context);

        links.push({
          number,

          link:
            "https://wa.me/" + number.slice(1),

          pageUrl,

          source: "published_link",

          operationClaim,
          excerpt: operationClaim !== "unknown" ? context : null,
          operationEvidence: operationClaim !== "unknown"
            ? [{ claim: operationClaim, excerpt: context, pageUrl }]
            : [],
        });
      }

      // Detect Contact and Support Pages
      if (
        candidates.length < 20 &&
        url.origin === new URL(pageUrl).origin &&
        !url.search &&
        !url.hash &&
        contactPattern.test(
          decodeURIComponent(url.pathname)
        )
      ) {
        candidates.push(url.href);
      }
    } catch {
      // Ignore malformed links
    }

    if (
      links.length >= 20 &&
      candidates.length >= 20
    ) {
      break;
    }
  }

  // =====================================
  // 2. Detect Plain Text WhatsApp Numbers
  // =====================================

  const publishedNumbers =
    extractPublishedWhatsAppNumbers(
      textOnly(visible), countryCode
    );

  for (const number of publishedNumbers) {
    if (links.length >= 20) break;

    const alreadyExists = links.some(
      (item) => item.number === number
    );

    if (!alreadyExists) {
      links.push({
        number,

        link:
          "https://wa.me/" + number.slice(1),

        pageUrl,

        source: "published_text",

        operationClaim: "unknown",

        excerpt: null,
      });
    }
  }

  // =====================================
  // 3. Detect Chatbot and Chat Widgets
  // =====================================

  for (const match of uncommented.matchAll(
    /<(script|iframe)\b([^>]{0,4096})>/gi
  )) {
    try {
      const src = attr(match[2], "src");

      if (!src) continue;

      const url = new URL(src, pageUrl);

      if (
        !["https:", "http:"].includes(
          url.protocol
        ) ||
        url.username ||
        url.password
      ) {
        continue;
      }

      const vendor = widgets.find((item) =>
        item.domains.some((domain) =>
          sameOrChild(url.hostname, domain)
        )
      );

      if (
        vendor &&
        !chatWidgets.some(
          (item) => item.name === vendor.name
        )
      ) {
        chatWidgets.push({
          name: vendor.name,
          type: vendor.type,
          pageUrl,
          resourceHost: url.hostname,
        });
      }
    } catch {
      // Ignore malformed resources
    }
  }

  // =====================================
  // 4. Honor Website Opt-Out Policies
  // =====================================

  const blocked = [
    ...uncommented.matchAll(/<meta\b([^>]*)>/gi),
  ].some(
    (match) =>
      /^(robots|leadfinder)$/i.test(
        attr(match[1], "name")
      ) &&
      /\b(?:noindex|nosnippet|none)\b/i.test(
        attr(match[1], "content")
      )
  );

  // =====================================
  // 5. Return Page Evidence
  // =====================================

  return {
    optedOut: blocked,

    ...(!blocked
      ? extractBusinessContactEvidence(source, pageUrl)
      : {}),

    title: textOnly(
      source.match(
        /<title\b[^>]*>([\s\S]*?)<\/title>/i
      )?.[1]
    ).slice(0, 200),

    whatsappContacts: links.slice(0, 20),
    operationObservations: blocked ? [] : operationObservations(visible, pageUrl, countryCode),

    chatWidgets,

    candidatePages: [
      ...new Set(candidates),
    ].sort((a,b) => Number(/contact|reach[-_]?us|get[-_]?in[-_]?touch|support|help/i.test(new URL(b).pathname)) - Number(/contact|reach[-_]?us|get[-_]?in[-_]?touch|support|help/i.test(new URL(a).pathname))).slice(0, 20),
  };
}

// =====================================
// Summarize All Website Evidence
// =====================================

function summarizeEvidence(pages, complete) {
  const businessContactEvidence =
    summarizeBusinessContactEvidence(
      pages.filter(page => !page.optedOut)
    );
  const contacts = pages.filter(page => !page.optedOut).flatMap(
    (page) => page.whatsappContacts
  );

  const byNumber = new Map();

  // Remove Duplicate WhatsApp Numbers
  for (const contact of contacts) {
    const old = byNumber.get(contact.number);

    if (!old) {
      byNumber.set(contact.number, {
        ...contact,
      });
    } else if (
      old.operationClaim === "unknown" &&
      contact.operationClaim !== "unknown"
    ) {
      byNumber.set(contact.number, {
        ...contact,
      });
    } else if (
      contact.operationClaim !== "unknown" &&
      old.operationClaim !==
        contact.operationClaim
    ) {
      old.operationClaim = "conflicting_claim";
      old.excerpt = null;
      old.operationEvidence = [
        ...(old.operationEvidence || []),
        ...(contact.operationEvidence || []),
      ].slice(0,6);
    }
  }

  const whatsappContacts = [
    ...byNumber.values(),
  ];

  // Remove Duplicate Chat Widgets
  const observations = new Map();

  for (const page of pages) {
    for (const widget of page.chatWidgets) {
      if (!observations.has(widget.name)) {
        observations.set(widget.name, widget);
      }
    }
  }

  const chatWidgets = [
    ...observations.values(),
  ];

  // Select Primary WhatsApp Contact
  const primary =
    whatsappContacts.find(
      (item) =>
        item.operationClaim === "manual_claim"
    ) ||
    whatsappContacts.find(
      (item) =>
        item.source === "published_link"
    ) ||
    whatsappContacts[0];

  // Detect Known Bot Platform
  const bot = chatWidgets.find(
    (item) => item.type === "bot_platform"
  );

  // Final Website Evidence
  return {
    whatsappContacts,

    ...businessContactEvidence,

    whatsappFound: Boolean(primary),

    whatsappLink: primary?.link || null,

    whatsappNumber: primary?.number || null,

    whatsappSource: primary?.source || null,

    whatsappEvidenceUrl:
      primary?.pageUrl || null,

    whatsappOperationClaim:
      primary?.operationClaim || "unknown",

    whatsappClaimExcerpt:
      primary?.excerpt || null,

    whatsappVerified: false,

    whatsappType: "unknown",

    whatsappTypeVerified: false,

    chatWidgets,

    chatbotFound: bot ? true : null,

    chatbotName: bot?.name || null,

    chatWidgetStatus: chatWidgets.length
      ? "detected"
      : complete && pages.length
        ? "not_detected_static"
        : "unknown",
  };
}

// Export Functions
module.exports = {
  analyzePage,
  summarizeEvidence,
  enrichOperationClaims,
  extractPublishedWhatsAppNumbers,
  decode,
};

