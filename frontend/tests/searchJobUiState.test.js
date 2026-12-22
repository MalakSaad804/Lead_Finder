import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../src/hooks/useSearchJob.js", import.meta.url), "utf8")
  .replace(/^import .*;\n/gm, "")
  .replace("export default function useSearchJob", "function useSearchJob");

function mount(job, availability, history = []) {
  const state = [job, [], history, availability];
  let index = 0;
  const effects = [];
  let requests = 0;
  const context = {
    AbortController,
    useState(initial) {
      const i = index++;
      if (!(i in state)) state[i] = initial;
      return [state[i], value => { state[i] = typeof value === "function" ? value(state[i]) : value; }];
    },
    useCallback(fn) { return fn; },
    useRef(current) { return { current }; },
    useEffect(fn) { effects.push(fn); },
    backendApi: {
      get: async path => ({ data: path.endsWith("/availability") ? { data: availability } : { searchJobs: history } }),
      post: async () => { requests++; throw new Error("Unexpected request"); },
    }
  };
  vm.createContext(context);
  vm.runInContext(source + "\nthis.hook = useSearchJob;", context);
  return { hook: context.hook(), state, effects, requests: () => requests };
}

test("disabled worker: old pending job remains cancellable but does not lock filters", () => {
  const { hook, state } = mount({ _id: "old", status: "pending" }, { ready: false });
  assert.equal(hook.isRunning, true);
  assert.equal(hook.blocksNewSearch, false);
  hook.resetJob();
  assert.equal(state[0], null);
});

test("running or ready pending jobs still block a new search", () => {
  for (const [status, ready] of [["running", false], ["pending", true]]) {
    const { hook, state } = mount({ _id: "active", status }, { ready });
    assert.equal(hook.blocksNewSearch, true);
    hook.resetJob();
    assert.equal(state[0].status, status);
  }
});

test("unavailable worker cannot start background request", () => {
  const mounted = mount(null, { ready: false });
  assert.equal(mounted.hook.startJob({}), undefined);
  assert.equal(mounted.requests(), 0);
});

test("old pending history is not automatically opened while worker is disabled", async () => {
  const mounted = mount(null, { ready: false }, [{ _id: "old", status: "pending" }]);
  const cleanup = mounted.effects[0]();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(mounted.state[0], null);
  assert.equal(mounted.state[2].length, 1);
  cleanup();
});

test("ready worker restores pending job history", async () => {
  const mounted = mount(null, { ready: true }, [{ _id: "old", status: "pending" }]);
  const cleanup = mounted.effects[0]();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(mounted.state[0]._id, "old");
  cleanup();
});
