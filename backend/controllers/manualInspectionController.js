// Independent, user-directed website inspection. No Google API dependency.
function createManualInspectionController({ enabled, inspect, track }) {
  const availability = (_req, res) => {
    res.set("Cache-Control", "no-store");
    return res.json({ success: true, ready: enabled, message: enabled ? null : "Manual website inspection is disabled by the administrator." });
  };

  const inspectSite = async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!req.user?.id) return res.status(401).json({ success: false, message: "Login required." });
    if (!enabled) return res.status(503).json({ success: false, message: "Manual website inspection is disabled." });
    const { website, authorized } = req.body || {};
    if (authorized !== true) {
      return res.status(400).json({ success: false, message: "Confirm permission to inspect this website." });
    }
    let url;
    try {
      if (typeof website !== "string" || !website.trim() || website.length > 2048) throw new Error();
      const value = website.trim();
      if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) throw new Error();
      url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port || url.search || url.hash ||
          !url.hostname.includes(".") || require("node:net").isIP(url.hostname) ||
          /\.(?:localhost|local|internal|lan|home|test|invalid|onion)\.?$/i.test(url.hostname)) throw new Error();
    } catch {
      return res.status(400).json({ success: false, message: "Enter a public business website URL without login details, query or custom port." });
    }
    try {
      await track(req.user.id);
      const result = await inspect(url.href, () => !res.destroyed && !res.writableEnded);
      return res.status(result.success ? 200 : 422).json(result);
    } catch {
      return res.status(503).json({ success: false, message: "Website inspection could not be completed. Try again later." });
    }
  };
  return { availability, inspectSite };
}

module.exports = { createManualInspectionController };
