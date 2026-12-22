const { extractWhatsAppNumber } = require("./leadQualificationService");

// Static, bounded extraction. Script contents and comments are not treated as business statements.
const decode = value => String(value || "").replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (match, code) => {
  const names = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
  const lower = code.toLowerCase();
  if (Object.hasOwn(names, lower)) return names[lower];
  const n = lower.startsWith("#x") ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
  return Number.isSafeInteger(n) && n >= 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "";
});
const textOnly = value => decode(String(value || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const stripHidden = html => html.replace(/<!--[\s\S]*?-->/g, "")
  .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\x60]+))`, "i"));
  return m ? decode(m[1] ?? m[2] ?? m[3]) : "";
};

const widgets = [
  { name: "Botpress", domains: ["cdn.botpress.cloud", "mediafiles.botpress.cloud"], type: "bot_platform" },
  { name: "Chatbase", domains: ["chatbase.co"], type: "bot_platform" },
  { name: "Tidio", domains: ["code.tidio.co"], type: "chat_widget" },
  { name: "Intercom", domains: ["widget.intercom.io", "js.intercomcdn.com"], type: "chat_widget" },
  { name: "Crisp", domains: ["client.crisp.chat"], type: "chat_widget" },
  { name: "Tawk.to", domains: ["embed.tawk.to"], type: "chat_widget" },
  { name: "Zendesk", domains: ["static.zdassets.com"], type: "chat_widget" },
  { name: "LiveChat", domains: ["cdn.livechatinc.com"], type: "chat_widget" },
  { name: "Manychat", domains: ["widget.manychat.com"], type: "automation_platform" },
  { name: "HubSpot Chat", domains: ["js.usemessages.com"], type: "chat_widget" },
  { name: "Drift", domains: ["js.driftt.com"], type: "chat_widget" },
];
const sameOrChild = (host, base) => host === base || host.endsWith("." + base);
const contactPattern = /(?:contact(?:[\s_-]*us)?|about(?:[\s_-]*us)?|support|customer[\s_-]*service|اتصل|تواصل|من[\s_-]*نحن|الدعم)/i;
// Explicit published statements are indicative only, never actual account verification.
const humanClaim = /(?:chat|speak|talk|connect)\s+(?:directly\s+)?(?:with|to)\s+(?:a\s+|our\s+)?(?:real\s+)?(?:human|person|agent|staff)|(?:human|live)\s+(?:agent|support)|(?:فريقنا|موظف|ممثل خدمة العملاء)/i;
const automatedClaim = /(?:automated\s+(?:reply|response|assistant|chat)|(?:AI|virtual)\s+(?:assistant|agent)|chatbot|رد\s*آلي|مساعد\s*(?:افتراضي|آلي)|روبوت\s*محادثة)/i;

function analyzePage(html, pageUrl) {
  const source = String(html || "");
  const uncommented = source.replace(/<!--[\s\S]*?-->/g, "").replace(/<(template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const visible = stripHidden(source);
  const links = [];
  const candidates = [];
  const chatWidgets = [];
  for (const match of visible.matchAll(/<a\b([^>]{0,4096})>/gi)) {
    try {
      const href = attr(match[1], "href");
      if (!href) continue;
      const url = new URL(href, pageUrl);
      if (url.username || url.password) continue;
      const fragment = visible.slice(match.index + match[0].length, match.index + match[0].length + 1024);
      const close = fragment.search(/<\/a\s*>/i);
      const nextAnchor = fragment.search(/<a\b/i);
      const label = textOnly(close >= 0 && (nextAnchor < 0 || close < nextAnchor) ? fragment.slice(0, close) : "").slice(0, 180);
      const number = extractWhatsAppNumber(url.href);
      if (number) {
        // Only the anchor's own published words can support a statement about this contact.
        const context = [label, attr(match[1], "title"), attr(match[1], "aria-label")].filter(Boolean).join(" ").slice(0, 300);
        const manual = humanClaim.test(context);
        const automated = automatedClaim.test(context) && !/\b(?:not|no|without)\s+(?:an?\s+)?(?:automated|chatbot|bot|AI|virtual)/i.test(context);
        links.push({ number, link: "https://wa.me/" + number.slice(1), pageUrl,
          operationClaim: manual && automated ? "conflicting_claim" : manual ? "manual_claim" : automated ? "automated_claim" : "unknown",
          excerpt: manual || automated ? context : null });
      }
      if (url.origin === new URL(pageUrl).origin && !url.search && !url.hash && contactPattern.test(decodeURIComponent(url.pathname))) {
        candidates.push(url.href);
      }
    } catch { /* Ignore malformed anchors. */ }
    if (links.length >= 20 && candidates.length >= 20) break;
  }

  for (const match of uncommented.matchAll(/<(script|iframe)\b([^>]{0,4096})>/gi)) {
    try {
      const src = attr(match[2], "src");
      if (!src) continue;
      const url = new URL(src, pageUrl);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
      const vendor = widgets.find(item => item.domains.some(domain => sameOrChild(url.hostname, domain)));
      if (vendor && !chatWidgets.some(item => item.name === vendor.name)) {
        // Resource URL path only: never retain a widget's query parameters.
        chatWidgets.push({ name: vendor.name, type: vendor.type, pageUrl, resourceHost: url.hostname });
      }
    } catch { /* Ignore malformed src. */ }
  }

  // Honor page-level opt-out signals conservatively.
  const blocked = [...uncommented.matchAll(/<meta\b([^>]*)>/gi)].some(match =>
    /^(robots|leadfinder)$/i.test(attr(match[1], "name")) && /\b(?:noindex|nosnippet|none)\b/i.test(attr(match[1], "content")));
  return {
    optedOut: blocked,
    title: textOnly(source.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]).slice(0, 200),
    whatsappContacts: links.slice(0, 20),
    chatWidgets,
    candidatePages: [...new Set(candidates)].slice(0, 20),
  };
}

function summarizeEvidence(pages, complete) {
  const contacts = pages.flatMap(page => page.whatsappContacts);
  const byNumber = new Map();
  for (const contact of contacts) {
    const old = byNumber.get(contact.number);
    if (!old) byNumber.set(contact.number, { ...contact });
    else if (old.operationClaim === "unknown" && contact.operationClaim !== "unknown") byNumber.set(contact.number, { ...contact });
    else if (contact.operationClaim !== "unknown" && old.operationClaim !== contact.operationClaim) {
      old.operationClaim = "conflicting_claim";
      old.excerpt = null;
    }
  }
  const whatsappContacts = [...byNumber.values()];
  const observations = new Map();
  for (const page of pages) for (const widget of page.chatWidgets) {
    if (!observations.has(widget.name)) observations.set(widget.name, widget);
  }
  const chatWidgets = [...observations.values()];
  const primary = whatsappContacts.find(item => item.operationClaim === "manual_claim") || whatsappContacts[0];
  const bot = chatWidgets.find(item => item.type === "bot_platform");
  return {
    whatsappContacts, whatsappFound: Boolean(primary),
    whatsappLink: primary?.link || null, whatsappNumber: primary?.number || null,
    whatsappEvidenceUrl: primary?.pageUrl || null,
    whatsappOperationClaim: primary?.operationClaim || "unknown",
    whatsappClaimExcerpt: primary?.excerpt || null,
    whatsappVerified: false, whatsappType: "unknown", whatsappTypeVerified: false,
    chatWidgets, chatbotFound: bot ? true : null, chatbotName: bot?.name || null,
    // No widget observed is NOT proof that no chatbot exists.
    chatWidgetStatus: chatWidgets.length ? "detected" : complete && pages.length ? "not_detected_static" : "unknown",
  };
}

module.exports = { analyzePage, summarizeEvidence, decode };
