import { test } from "node:test";
import assert from "node:assert/strict";
import { withRetryAndFallback } from "../lib/interview/retry.js";

const noSleep = async () => {};
const quiet = { info() {}, warn() {} };
const err = (status, message = "x") => Object.assign(new Error(message), { status });

test("retries an overloaded model and succeeds", async () => {
  let calls = 0;
  const { result, model } = await withRetryAndFallback(["a", "b"], async (m) => {
    calls++;
    if (calls < 2) throw err(503, "high demand");
    return `ok from ${m}`;
  }, { sleep: noSleep, log: quiet });
  assert.equal(result, "ok from a");
  assert.equal(model, "a");
  assert.equal(calls, 2);
});

test("falls back to the next model after repeated overload", async () => {
  const tried = [];
  const { model } = await withRetryAndFallback(["a", "b"], async (m) => {
    tried.push(m);
    if (m === "a") throw err(503);
    return "ok";
  }, { sleep: noSleep, log: quiet });
  assert.equal(model, "b");
  assert.deepEqual(tried, ["a", "a", "b"]); // 2 attempts per model
});

test("a missing model is skipped without retries", async () => {
  const tried = [];
  await withRetryAndFallback(["old", "new"], async (m) => {
    tried.push(m);
    if (m === "old") throw err(404);
    return "ok";
  }, { sleep: noSleep, log: quiet });
  assert.deepEqual(tried, ["old", "new"]);
});

test("non-retryable errors stop immediately", async () => {
  let calls = 0;
  await assert.rejects(
    withRetryAndFallback(["a", "b"], async () => { calls++; throw err(400, "API key not valid"); }, { sleep: noSleep, log: quiet }),
    /API key not valid/
  );
  assert.equal(calls, 1);
});

test("all models busy gives a clear 503", async () => {
  await assert.rejects(
    withRetryAndFallback(["a", "b"], async () => { throw err(503); }, { sleep: noSleep, log: quiet }),
    (e) => e.status === 503 && /busy/.test(e.message)
  );
});

test("waits 1s between attempts", async () => {
  const waits = [];
  await assert.rejects(withRetryAndFallback(["a"], async () => { throw err(503); }, { sleep: async (ms) => waits.push(ms), log: quiet }));
  assert.deepEqual(waits, [1000]);
});

test("a timeout moves straight to the next model", async () => {
  const tried = [];
  const { model } = await withRetryAndFallback(["slow", "fast"], async (m) => {
    tried.push(m);
    if (m === "slow") throw Object.assign(new Error("Request aborted when fetching"), { name: "GoogleGenerativeAIAbortError" });
    return "ok";
  }, { sleep: noSleep, log: quiet });
  assert.equal(model, "fast");
  assert.deepEqual(tried, ["slow", "fast"]);
});
