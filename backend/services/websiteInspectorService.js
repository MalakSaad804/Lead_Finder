const http = require("node:http");
const https = require("node:https");
const { parseRobots, canFetch } = require("./robotsPolicy");
const { analyzePage, summarizeEvidence, enrichOperationClaims } = require("./websiteEvidenceService");
const { qualifyLead } = require("./leadQualificationService");
const publicContacts = require("./publicContactExtras");

const MAX_PAGES = 5;
const MAX_REQUESTS = 12; // Includes robots.txt and redirects.
const MAX_REDIRECTS = 3;
const MAX_BYTES = 2 * 1024 * 1024;
const PER_REQUEST_MS = 8000;
const TOTAL_MS = 30000;
const USER_AGENT = "LeadFinder/1.0 (public website inspection)";
const activeHosts = new Set();

const timed = (promise, ms) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Website inspection timed out.")), ms);
  })]).finally(() => clearTimeout(timer));
};

const safeUrl = value => {
  if (typeof value !== "string" || !value.trim() || value.length > 2048) throw new Error("Invalid website URL.");
  value = value.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) && !/^https?:\/\//i.test(value)) throw new Error("Unsupported website protocol.");
  const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port || url.search) {
    throw new Error("Website inspection requires a public HTTP(S) page without credentials, custom ports or query parameters.");
  }
  url.hash = "";
  return url.href;
};

const canonicalHost = url => new URL(url).hostname.toLowerCase().replace(/^www\./, "");
const allowedRedirect = (from, to) => canonicalHost(from) === canonicalHost(to) &&
  !(new URL(from).protocol === "https:" && new URL(to).protocol !== "https:");

// Validate all DNS answers and pin the connection to one validated address.
// Redirects are intentionally not followed by this function.
async function fetchRaw(input, { timeoutMs, robots = false }) {
  const { validatePublicUrl } = require("./websiteSecurityService");
  const began = Date.now();
  const validated = await timed(validatePublicUrl(input), timeoutMs);
  const url = new URL(validated.url);
  const address = validated.addresses[0];
  const family = address.includes(":") ? 6 : 4;
  const remaining = timeoutMs - (Date.now() - began);
  if (remaining <= 0) throw new Error("Website inspection timed out.");
  const transport = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.get(url, {
      agent: false, autoSelectFamily: false, family,
      lookup: (_hostname, options, callback) => {
        if (options.all) callback(null, [{ address, family }]);
        else callback(null, address, family);
      },
      headers: { "User-Agent": USER_AGENT, Accept: robots ? "text/plain" : "text/html,application/xhtml+xml",
        "Accept-Encoding": "identity" },
    }, response => {
      const status = response.statusCode || 0;
      const headers = response.headers;
      if (status < 200 || status >= 300) {
        response.destroy();
        resolve({ status, headers, body: "" });
        return;
      }
      const type = headers["content-type"] || "";
      const encoding = headers["content-encoding"];
      if ((encoding && encoding !== "identity") ||
        (robots ? (type && !/^text\/plain\b/i.test(type)) : !/^(text\/html|application\/xhtml\+xml)\b/i.test(type))) {
        response.destroy();
        reject(new Error("Unsupported website response.")); return;
      }
      let size = 0;
      const chunks = [];
      response.on("data", chunk => {
        size += chunk.length;
        if (size > MAX_BYTES) { request.destroy(new Error("Website response too large.")); return; }
        chunks.push(chunk);
      });
      response.on("end", () => resolve({ status, headers, body: Buffer.concat(chunks).toString("utf8") }));
      response.on("error", reject);
      response.on("aborted", () => reject(new Error("Website response interrupted.")));
    });
    const timer = setTimeout(() => request.destroy(new Error("Website inspection timed out.")), remaining);
    request.once("close", () => clearTimeout(timer));
    request.on("error", reject);
  });
}

// Dependency injection keeps tests offline; only production calls use fetchRaw.
function createInspector(fetch = fetchRaw, options = {}) {
  const clock = options.clock || Date.now;
  const sleep = options.sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  return async function inspectWebsite(websiteUrl, shouldContinue = async () => true, countryCode) {
    let input, host;
    const pages = [];
    const skipped = [];
    const robotsCache = new Map();
    const visited = new Set();
    const deadline = clock() + TOTAL_MS;
    let requests = 0;
    let lastRequest = null;
    let acquired = false;
    let halted = false;
    try {
      input = safeUrl(websiteUrl);
      host = canonicalHost(input);
      if (activeHosts.has(host) || activeHosts.size >= 2) throw new Error("Website inspection is busy. Try later.");
      activeHosts.add(host);
      acquired = true;

      async function request(url, robots = false, delayMs = 1000) {
        if (halted || !(await shouldContinue())) throw new Error("Website inspection cancelled.");
        if (requests >= MAX_REQUESTS) throw new Error("Website request budget reached.");
        const wait = lastRequest === null ? 0 : Math.max(0, lastRequest + delayMs - clock());
        if (clock() + wait >= deadline) throw new Error("Website inspection time budget reached.");
        if (wait) await sleep(wait);
        const remaining = Math.min(PER_REQUEST_MS, deadline - clock());
        if (remaining <= 0 || !(await shouldContinue())) throw new Error("Website inspection stopped.");
        requests++;
        lastRequest = clock();
        const result = await fetch(url, { timeoutMs: remaining, robots });
        if ([401, 403, 429, 503].includes(result.status)) halted = true;
        return result;
      }

      async function getRobots(origin) {
        if (robotsCache.has(origin)) return robotsCache.get(origin);
        let url = origin + "/robots.txt";
        let response = await request(url, true);
        // Follow same-origin robots redirect only, at most 3, with validated URLs.
        for (let i = 0; [301, 302, 303, 307, 308].includes(response.status); i++) {
          if (i >= MAX_REDIRECTS || !response.headers?.location) throw new Error("Robots policy redirect unavailable.");
          const next = safeUrl(new URL(response.headers.location, url).href);
          if (!allowedRedirect(url,next)) throw new Error("Cross-domain or insecure robots redirect refused.");
          url = next;
          response = await request(next, true);
        }
        let policy;
        if ([404, 410].includes(response.status)) policy = parseRobots("");
        else if (response.status >= 200 && response.status < 300 && !/^\s*</.test(response.body)) policy = parseRobots(response.body);
        else throw new Error("Robots policy unavailable; website not inspected.");
        robotsCache.set(origin, policy);
        return policy;
      }

      async function readPage(initial) {
        let url = safeUrl(initial);
        for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
          if (visited.has(url)) return null;
          visited.add(url);
          const policy = await getRobots(new URL(url).origin);
          if (!canFetch(policy, url)) throw new Error("Website path is excluded by robots.txt.");
          const response = await request(url, false, policy.crawlDelayMs);
          if ([301, 302, 303, 307, 308].includes(response.status)) {
            if (!response.headers?.location || redirects === MAX_REDIRECTS) throw new Error("Too many website redirects.");
            const target = safeUrl(new URL(response.headers.location, url).href);
            if (!allowedRedirect(url, target)) throw new Error("Cross-domain or insecure website redirect refused.");
            url = target;
            continue;
          }
          if (response.status < 200 || response.status >= 300) throw new Error("Website page unavailable.");
          const directives = String(response.headers?.["x-robots-tag"] || "");
          if (/\b(?:noindex|nosnippet|none)\b/i.test(directives)) throw new Error("Page opts out of inspection.");
          const report = analyzePage(response.body, url, countryCode);
          if (report.optedOut) throw new Error("Page opts out of inspection.");
          return { ...report, url, publicContacts: publicContacts.extract(response.body, url) };
        }
        return null;
      }

      const home = await readPage(input);
      if (!home) throw new Error("Website page unavailable.");
      pages.push(home);
      // At most two hops: linked contact, help and FAQ pages only.
      const queue = [];
      const queued = new Set();

      const priority = url =>
        /faq|support|help|contact|customer[-_]?care/i.test(
          new URL(url).pathname
        ) ? 1 : 0;

      function addTargets(urls, depth) {
        for (const url of urls) {
          if (
            visited.has(url) ||
            queued.has(url) ||
            canonicalHost(url) !== host
          ) continue;

          queued.add(url);
          queue.push({ url, depth });
        }

        queue.sort((a,b) =>
          priority(b.url) - priority(a.url) ||
          a.depth - b.depth
        );
      }

      addTargets(home.candidatePages, 1);

      let attempted = 0;

      while (
        queue.length &&
        attempted < MAX_PAGES - 1
      ) {
        if (
          halted ||
          clock() >= deadline ||
          requests >= MAX_REQUESTS
        ) break;

        const { url: target, depth } = queue.shift();

        if (visited.has(target)) continue;

        attempted++;

        try {
          const page = await readPage(target);

          if (page) {
            pages.push(page);

            if (depth === 1) {
              addTargets(page.candidatePages, 2);
            }
          }
        } catch (error) {
          skipped.push({
            url: target,
            reason: error.message
          });
        }
      }

      const complete =
        !halted &&
        skipped.length === 0 &&
        queue.every(x => visited.has(x.url));

      const evidence = enrichOperationClaims(
        publicContacts.merge(
          summarizeEvidence(pages, complete),
          pages
        ),
        pages
      );
      const qualification = qualifyLead({
        business: { website: home.url }, inspection: { success: true, ...evidence },
      });
      return {
        success: true, url: home.url, title: home.title, ...evidence,
        inspectedAt: new Date().toISOString(),
        pagesInspected: pages.map(page => ({ url: page.url, title: page.title })),
        skippedPages: skipped, inspectionComplete: complete,
        inspectionMethod: "bounded_static_html", websiteRequests: requests,
        leadScore: qualification.score, leadCategory: qualification.category,
      };
    } catch (error) {
      return { success: false, url: input || null, message: error.message, websiteRequests: requests,
        inspectionComplete: false, chatWidgetStatus: "unknown", whatsappVerified: false };
    } finally {
      if (acquired) activeHosts.delete(host);
    }
  };
}

const inspectWebsite = createInspector();
module.exports = { inspectWebsite, createInspector };
