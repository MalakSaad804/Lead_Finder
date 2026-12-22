const test = require("node:test");
const assert = require("node:assert/strict");
const { createManualInspectionController } = require("../controllers/manualInspectionController");
const { createInspector } = require("../services/websiteInspectorService");

function response() {
  return {
    statusCode: 200, headers: {}, body: null,
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}
function setup(enabled = true) {
  let inspections = 0;
  let tracked = 0;
  const requests = [];
  let clock = 0;
  const raw = createInspector(async (url) => {
    requests.push(url);
    if (url === "https://example.com/robots.txt") return { status: 200, body: "User-agent: *\nDisallow:", headers: {} };
    if (url === "https://example.com/") return { status: 200, body: '<a href="/contact">Contact</a>', headers: {} };
    if (url === "https://example.com/contact") return { status: 200, body: '<a href="https://wa.me/12345678901">Talk to a human agent</a><script src="https://code.tidio.co/widget.js"></script>', headers: {} };
    throw new Error("Unexpected network request");
  }, { clock: () => clock, sleep: async ms => { clock += ms; } });
  const controller = createManualInspectionController({
    enabled,
    inspect: async (...args) => { inspections++; return raw(...args); },
    track: async () => { tracked++; },
  });
  const call = async (body, user = { id: "test" }) => {
    const res = response();
    await controller.inspectSite({ user, body }, res);
    return res;
  };
  return { controller, call, requests, counts: () => ({ inspections, tracked }) };
}

test("manual inspection disabled by default cannot fetch", async () => {
  const f = setup(false);
  const res = await f.call({ website: "https://example.com", authorized: true });
  assert.equal(res.statusCode, 503);
  assert.deepEqual(f.counts(), { inspections: 0, tracked: 0 });
});

test("authentication and explicit site permission are required", async () => {
  const f = setup();
  assert.equal((await f.call({ website: "example.com", authorized: true }, null)).statusCode, 401);
  assert.equal((await f.call({ website: "example.com", authorized: false })).statusCode, 400);
  assert.equal((await f.call({ website: "example.com", authorized: "true" })).statusCode, 400);
  assert.deepEqual(f.counts(), { inspections: 0, tracked: 0 });
});

test("unsafe and credentialed URLs rejected before inspection", async () => {
  const f = setup();
  for (const website of ["localhost", "127.0.0.1", "https://[::1]/", "https://user:password@example.com", "https://example.com:8080", "https://example.com/?token=secret", "file:///etc/passwd", "https://a.internal"]) {
    const res = await f.call({ website, authorized: true });
    assert.equal(res.statusCode, 400, website);
  }
  assert.deepEqual(f.counts(), { inspections: 0, tracked: 0 });
});

test("user-directed inspection returns published number and widget evidence, no Google API or WhatsApp calls", async () => {
  const f = setup();
  const res = await f.call({ website: "example.com", authorized: true });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.equal(res.body.whatsappNumber, "+12345678901");
  assert.equal(res.body.whatsappContacts[0].pageUrl, "https://example.com/contact");
  assert.equal(res.body.whatsappVerified, false);
  assert.equal(res.body.chatWidgets[0].name, "Tidio");
  assert.deepEqual(f.requests, ["https://example.com/robots.txt", "https://example.com/", "https://example.com/contact"]);
  assert.deepEqual(f.counts(), { inspections: 1, tracked: 1 });
});

test("tracking failure stops inspection without network access", async () => {
  const controller = createManualInspectionController({ enabled: true, track: async () => { throw Error(); }, inspect: async () => { assert.fail("must not fetch"); } });
  const res = response();
  await controller.inspectSite({ user: { id: "test" }, body: { website: "example.com", authorized: true } }, res);
  assert.equal(res.statusCode, 503);
});
