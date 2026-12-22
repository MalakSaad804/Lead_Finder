const { test } = require("node:test");
const assert = require("node:assert/strict");
const { analyzePage, summarizeEvidence } = require("../services/websiteEvidenceService");
const { parseRobots, canFetch } = require("../services/robotsPolicy");
const { createInspector } = require("../services/websiteInspectorService");
const { qualifyLead, extractWhatsAppNumber } = require("../services/leadQualificationService");
const { discoveryVariants } = require("../services/discoveryKeywords");

const root = "https://example.com/";
const link = "https://wa.me/12345678901";
const html = (body) => `<html><head><title>Example</title></head><body>${body}</body></html>`;
const response = (body, status = 200, headers = {}) => ({ body, status, headers });

function fixture(responses, options = {}) {
  const requests = [];
  let time = 1;
  const inspect = createInspector(async (url, config) => {
    requests.push({ url, robots: config.robots });
    if (!Object.hasOwn(responses, url)) throw new Error("Unexpected fixture request: " + url);
    const result = responses[url];
    if (result instanceof Error) throw result;
    return result;
  }, { clock: () => time, sleep: async ms => { time += ms; }, ...options });
  return { inspect, requests };
}

test("robots groups, longest match, wildcard and exact end rules", () => {
  const policy = parseRobots(`User-agent: *
Disallow: /
User-agent: LeadFinder
Disallow: /private
Allow: /private/public
Disallow: /*.pdf$
Crawl-delay: 2
User-agent: leadfinder
Disallow: /private/public/hidden
`);
  assert.equal(canFetch(policy, "https://example.com/"), true);
  assert.equal(canFetch(policy, "https://example.com/private"), false);
  assert.equal(canFetch(policy, "https://example.com/private/public"), true);
  assert.equal(canFetch(policy, "https://example.com/private/public/hidden"), false);
  assert.equal(canFetch(policy, "https://example.com/a.pdf"), false);
  assert.equal(policy.crawlDelayMs, 2000);
  const encoded = parseRobots("User-agent: *\nDisallow: /contact/%7Eprivate");
  assert.equal(canFetch(encoded, "https://example.com/contact/~private"), false);
});

test("extracts actual WhatsApp anchors, ignores comments, fake resource domains and script text", () => {
  const page = analyzePage(html(`
    <!-- <a href="${link}">ignored</a> -->
    <script>const contact = "${link}";</script>
    <a href="https://wa.me.evil.invalid/12345678901">Fake</a>
    <a href="https://api.whatsapp.com/send?phone=12345678901&amp;text=hello">Speak to a human agent</a>
    <a href="https://example.com/contact">Contact</a>
    <script src="https://example.com/tidio.co"></script>
    <script src="https://code.tidio.co/widget.js"></script>`), root);
  assert.equal(page.whatsappContacts.length, 1);
  assert.equal(page.whatsappContacts[0].number, "+12345678901");
  assert.equal(page.whatsappContacts[0].operationClaim, "manual_claim");
  assert.equal(page.whatsappContacts[0].link, link);
  assert.deepEqual(page.candidatePages, ["https://example.com/contact"]);
  assert.equal(page.chatWidgets[0].name, "Tidio");
  assert.equal(page.chatWidgets.length, 1);
  assert.equal(extractWhatsAppNumber("https://test:secret@wa.me/12345678901"), null);
  assert.equal(extractWhatsAppNumber("https://api.whatsapp.com/other?phone=12345678901"), null);
});

test("explicit automation and competing claims are not actual verification", () => {
  const page = analyzePage(html(`<a href="${link}">Talk to a human agent</a><a href="${link}">Automated reply</a>
    <script src="https://cdn.botpress.cloud/widget.js"></script>`), root);
  const evidence = summarizeEvidence([page], true);
  assert.equal(evidence.whatsappOperationClaim, "conflicting_claim");
  assert.equal(evidence.whatsappVerified, false);
  assert.equal(evidence.whatsappType, "unknown");
  assert.equal(evidence.chatbotName, "Botpress");
  const widgetOnly = summarizeEvidence([analyzePage(html('<script src="https://code.tidio.co/widget.js"></script>'), root)], true);
  assert.equal(widgetOnly.chatbotFound, null);
  assert.equal(widgetOnly.chatWidgetStatus, "detected");
});

test("evidence filters accept explicit claims but not strict manual/no-chatbot verification", () => {
  const evidence = summarizeEvidence([analyzePage(html(`<a href="${link}">Speak with a human</a>`), root)], true);
  const base = { business: { website: root }, inspection: { success: true, ...evidence } };
  const qualified = qualifyLead({ ...base, filters: { manualWhatsAppClaimOnly: true, noKnownChatWidgetOnly: true } });
  assert.equal(qualified.qualified, true);
  assert.equal(qualified.category, "Warm");
  assert.equal(qualifyLead({ ...base, filters: { manualWhatsAppOnly: true } }).qualified, false);
  assert.equal(qualifyLead({ ...base, filters: { withoutChatbotOnly: true } }).qualified, false);
  assert.equal(qualifyLead({ ...base, inspection: { ...base.inspection, chatWidgetStatus: "unknown" },
    filters: { noKnownChatWidgetOnly: true } }).qualified, false);
});

test("actual inspector visits linked contact page after robots, finds evidence without contacting WhatsApp", async () => {
  const f = fixture({
    "https://example.com/robots.txt": response("User-agent: *\nDisallow: /private"),
    [root]: response(html('<a href="/contact">Contact</a><a href="/about">About</a><a href="https://other.invalid/contact">External</a>')),
    "https://example.com/contact": response(html(`<a href="${link}">Talk to a human agent</a>`)),
    "https://example.com/about": response(html("<p>Public about page</p>")),
  });
  const report = await f.inspect(root);
  assert.equal(report.success, true);
  assert.equal(report.whatsappNumber, "+12345678901");
  assert.equal(report.whatsappEvidenceUrl, "https://example.com/contact");
  assert.equal(report.pagesInspected.length, 3);
  assert.equal(report.chatWidgetStatus, "not_detected_static");
  assert.equal(report.websiteRequests, 4);
  assert.equal(report.whatsappVerified, false);
  assert.deepEqual(f.requests.map(item => item.url), ["https://example.com/robots.txt", root,
    "https://example.com/contact", "https://example.com/about"]);
});

test("robots denial prevents page request", async () => {
  const f = fixture({ "https://example.com/robots.txt": response("User-agent: *\nDisallow: /") });
  const report = await f.inspect(root);
  assert.equal(report.success, false);
  assert.equal(f.requests.length, 1);
});

test("robots unavailable fails closed and 429 is never bypassed", async () => {
  const f = fixture({ "https://example.com/robots.txt": response("", 429) });
  const report = await f.inspect(root);
  assert.equal(report.success, false);
  assert.equal(f.requests.length, 1);
});

test("cross-domain redirects are not followed", async () => {
  const f = fixture({ "https://example.com/robots.txt": response("", 404),
    [root]: response("", 302, { location: "https://other.invalid/" }) });
  const report = await f.inspect(root);
  assert.equal(report.success, false);
  assert.equal(f.requests.length, 2);
});

test("partial contact inspection does not claim absence of a widget", async () => {
  const f = fixture({
    "https://example.com/robots.txt": response("User-agent: *\nDisallow: /contact"),
    [root]: response(html(`<a href="/contact">Contact</a><a href="${link}">WhatsApp</a>`)),
  });
  const report = await f.inspect(root);
  assert.equal(report.success, true);
  assert.equal(report.whatsappFound, true);
  assert.equal(report.inspectionComplete, false);
  assert.equal(report.chatWidgetStatus, "unknown");
  assert.equal(report.skippedPages.length, 1);
  assert.equal(f.requests.length, 2);
});

test("page opt-out prevents extraction", async () => {
  const f = fixture({
    "https://example.com/robots.txt": response("", 404),
    [root]: response(html(`<meta name="robots" content="noindex"><a href="${link}">WhatsApp</a>`)),
  });
  const report = await f.inspect(root);
  assert.equal(report.success, false);
  assert.equal(report.whatsappFound, undefined);
});

test("five-page cap, no offsite or guessed links", async () => {
  const pages = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`https://example.com/contact-${i}`, response(html("Contact"))]));
  const f = fixture({ "https://example.com/robots.txt": response("", 404),
    [root]: response(html(Object.keys(pages).map(url => `<a href="${url}">Contact</a>`).join(""))), ...pages });
  const report = await f.inspect(root);
  assert.equal(report.pagesInspected.length, 5);
  assert.equal(report.inspectionComplete, false);
  assert.equal(f.requests.length, 6);
});

test("English and Arabic variants are restricted to configured Gulf niches", () => {
  assert.deepEqual(discoveryVariants("AE", "REAL_ESTATE").map(item => item.languageCode), ["en", "ar"]);
  assert.deepEqual(discoveryVariants("SA", "CLINICS").map(item => item.languageCode), ["en", "ar"]);
  assert.deepEqual(discoveryVariants("GB", "CLINICS"), [{ languageCode: "en" }]);
  assert.deepEqual(discoveryVariants("BH", "__proto__"), [{ languageCode: "en" }]);
});
