const decode = value => String(value || "")
  .replace(/&amp;/gi, "&")
  .replace(/&commat;|&#0*64;|&#x0*40;/gi, "@")
  .replace(/&period;|&#0*46;|&#x0*2e;/gi, ".");

const emailPattern = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const phonePattern = /^\+[1-9]\d{7,14}$/;

function attribute(tag, name) {
  const match = tag.match(new RegExp(
    "(?:^|\\s)" + name +
    "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'=<>]+))", "i"
  ));

  return decode(match?.[1] ?? match?.[2] ?? match?.[3] ?? "");
}

function whatsappNumber(raw) {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let number = "";

    if (url.username || url.password) return null;

    if (["https:", "http:"].includes(url.protocol)) {
      if (host === "wa.me") {
        number = decodeURIComponent(url.pathname.slice(1));
      } else if (
        ["api.whatsapp.com", "web.whatsapp.com", "whatsapp.com"].includes(host) &&
        /^\/send\/?$/i.test(url.pathname)
      ) {
        number = url.searchParams.get("phone") || "";
      }
    } else if (url.protocol === "whatsapp:" && host === "send") {
      number = url.searchParams.get("phone") || "";
    }

    number = number.replace(/[\s().-]/g, "");

    if (!number.startsWith("+")) number = "+" + number;

    return phonePattern.test(number) ? number : null;
  } catch {
    return null;
  }
}

function extract(html, pageUrl) {
  const raw = String(html || "").replace(/<!--[\s\S]*?-->/g, "");

  const visible = raw.replace(
    /<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    " "
  );

  const emails = new Map();
  const contacts = new Map();
  let chatbotName = null;

  function addEmail(value) {
    try {
      value = decodeURIComponent(value);
    } catch {
      return;
    }

    const email = value.trim().toLowerCase();

    if (
      !emailPattern.test(email) ||
      email.length > 254 ||
      /@example\.(com|org|net)$|\.invalid$|^(no-?reply|donotreply)@/i.test(email)
    ) return;

    if (emails.size < 20) {
      emails.set(email, {
        email,
        pageUrl,
        verified: false
      });
    }
  }

  for (const match of visible.matchAll(/<a\b[^>]*>/gi)) {
    const href = attribute(match[0], "href");

    if (/^mailto:/i.test(href)) {
      addEmail(href.slice(7).split("?")[0]);
    }

    const number = whatsappNumber(href);

    if (number && contacts.size < 20) {
      contacts.set(number, {
        number,
        pageUrl,
        link: "https://wa.me/" + number.slice(1),
        source: "published_link",
        verified: false
      });
    }
  }

  const hostname = new URL(pageUrl).hostname
    .toLowerCase().replace(/^www\./, "");

  const body = decode(visible.replace(/<[^>]*>/g, " "));

  for (const match of body.matchAll(
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
  )) {
    const email = match[0];
    const domain = email.split("@")[1].toLowerCase();

    if (
      hostname === domain ||
      hostname.endsWith("." + domain) ||
      /^(info|contact|sales|office|support|hello|enquiries|reception)@/i.test(email)
    ) addEmail(email);
  }

  if (/<df-messenger\b/i.test(visible)) {
    chatbotName = "Dialogflow";
  }

  for (const match of raw.matchAll(/<script\b[^>]*>/gi)) {
    try {
      const url = new URL(attribute(match[0], "src"), pageUrl);

      if (!["http:", "https:"].includes(url.protocol)) continue;

      if (
        url.hostname === "cdn.botpress.cloud" &&
        url.pathname.startsWith("/webchat/")
      ) chatbotName ||= "Botpress";

      if (
        url.hostname === "cdn.voiceflow.com" &&
        url.pathname.startsWith("/widget-next/")
      ) chatbotName ||= "Voiceflow";

    } catch {}
  }

  return {
    emails: [...emails.values()],
    contacts: [...contacts.values()],
    chatbotName,
    pageUrl
  };
}

function merge(evidence, pages) {
  const extras = pages.map(p => p.publicContacts).filter(Boolean);

  const emails = [...new Map(
    extras.flatMap(x => x.emails).map(x => [x.email, x])
  ).values()];

  const newContacts = extras.flatMap(x => x.contacts);

  const oldContacts = Array.isArray(evidence.whatsappContacts)
    ? evidence.whatsappContacts : [];

  const contacts = [...new Map(
    [...oldContacts, ...newContacts.filter(n => !oldContacts.some(o => o.number === n.number))]
      .filter(x => x?.number)
      .map(x => [x.number, x])
  ).values()];

  const primary = newContacts[0];
  const bot = extras.find(x => x.chatbotName);

  return {
    ...evidence,

    email: emails[0]?.email || "",
    emailSource: emails[0]?.pageUrl || null,
    businessEmails: emails,

    ...(primary ? {
      whatsappContacts: contacts,
      whatsappFound: true
    } : {}),

    ...(primary && !evidence.whatsappNumber ? {
      whatsappNumber: primary.number,
      whatsappLink: primary.link,
      whatsappSource: primary.source,
      whatsappEvidenceUrl: primary.pageUrl,
      whatsappVerified: false,
      whatsappType: "unknown",
      whatsappOperationClaim: "unknown",
      whatsappClaimExcerpt: null
    } : {}),

    ...(bot && evidence.chatbotFound !== true ? {
      chatbotFound: true,
      chatbotName: bot.chatbotName,
      chatbotEvidenceUrl: bot.pageUrl,
      chatWidgetStatus: "detected"
    } : {})
  };
}

module.exports = { extract, merge };
