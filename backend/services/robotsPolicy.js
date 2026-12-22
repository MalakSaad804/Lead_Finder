// Conservative robots policy for the bounded LeadFinder crawler.
// Does not treat robots permission as provider/site authorization.
const AGENT = "leadfinder";
const normalize = value => encodeURI(value).replace(/%25([a-f\d]{2})/gi, "%$1")
  .replace(/%([a-f\d]{2})/gi, (whole, hex) => {
    const char = String.fromCharCode(parseInt(hex, 16));
    return /[A-Za-z0-9._~-]/.test(char) ? char : whole.toUpperCase();
  });

function parseRobots(text) {
  const groups = [];
  let group = null;
  for (const raw of String(text).replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (!group || group.hadRule || group.delay !== null) {
        group = { agents: [], rules: [], delay: null, hadRule: false };
        groups.push(group);
      }
      if (value) group.agents.push(value.toLowerCase());
    } else if (group && ["allow", "disallow"].includes(key)) {
      group.hadRule = true;
      if (value) group.rules.push({ allow: key === "allow", pattern: normalize(value) });
    } else if (group && key === "crawl-delay" && /^\d+(\.\d+)?$/.test(value)) {
      group.delay = Number(value) * 1000;
    }
  }
  const specific = groups.filter(item => item.agents.includes(AGENT));
  const chosen = specific.length ? specific : groups.filter(item => item.agents.includes("*"));
  return {
    rules: chosen.flatMap(item => item.rules),
    crawlDelayMs: Math.max(1000, ...chosen.map(item => item.delay || 0)),
  };
}

// Glob-style prefix matching, without untrusted regular expressions.
function matches(pattern, value) {
  const end = pattern.endsWith("$");
  if (end) pattern = pattern.slice(0, -1);
  if (!pattern.includes("*")) return end ? value === pattern : value.startsWith(pattern);
  const parts = pattern.split("*");
  const first = parts.shift();
  if (!value.startsWith(first)) return false;
  let cursor = first.length;
  const last = end ? parts.pop() : "";
  const limit = end ? value.length - last.length : value.length;
  if (end && (!value.endsWith(last) || limit < cursor)) return false;
  for (const part of parts) {
    if (!part) continue;
    const index = value.indexOf(part, cursor);
    if (index < 0 || index + part.length > limit) return false;
    cursor = index + part.length;
  }
  return cursor <= limit;
}

function canFetch(policy, input) {
  const url = new URL(input);
  const path = normalize(url.pathname + url.search);
  let best = null;
  for (const rule of policy.rules) {
    if (!matches(rule.pattern, path)) continue;
    const length = rule.pattern.replace(/[*$]/g, "").length;
    if (!best || length > best.length || (length === best.length && rule.allow)) best = { length, allow: rule.allow };
  }
  return best ? best.allow : true;
}

module.exports = { parseRobots, canFetch, AGENT };
