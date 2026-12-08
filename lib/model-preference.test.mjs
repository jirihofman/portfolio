import test from "node:test";
import assert from "node:assert/strict";
import { getModelPreference } from "./model-preference.mjs";
const usage = (first, second = 0, model = "openai/gpt-5.6-luna") => ({
  requests: first + second,
  models: [
    { model, requests: first },
    { model: "anthropic/claude-opus-4.8", requests: second },
  ],
});
test("requires enough requests and consistent counts", () => {
  for (const value of [
    null,
    usage(9),
    { ...usage(10), requests: 11 },
  ])
    assert.equal(getModelPreference(value), null);
  assert.equal(
    getModelPreference(usage(6, 4)),
    "My most-used model on OpenRouter over the last 30 days was OpenAI GPT 5.6 Luna (60.0% of requests).",
  );
});
test("reports the leading model and share below the strong preference threshold", () => {
  assert.equal(
    getModelPreference(usage(120, 100, "qwen/qwen3-30b-a3b-instruct-2507")),
    "My most-used model on OpenRouter over the last 30 days was qwen/qwen3-30b-a3b-instruct-2507 (54.5% of requests).",
  );
});
test("acknowledges a tie for most-used model", () => {
  assert.equal(
    getModelPreference(usage(5, 5)),
    "OpenAI GPT 5.6 Luna tied for most-used on OpenRouter over the last 30 days (50.0% of requests).",
  );
});
test("strong preference requires 100 requests to the winning model and a 60% share", () => {
  assert.match(getModelPreference(usage(99, 66)), /^My most-used model/);
  assert.match(getModelPreference(usage(100, 67)), /^My most-used model/);
  assert.match(getModelPreference(usage(100, 66)), /^I use .* a lot/);
  assert.match(getModelPreference(usage(102, 68)), /^I use .* a lot/);
});
test("preserves names, handles unsorted models, and suppresses unknown labels", () => {
  assert.match(
    getModelPreference(usage(20, 0, "anthropic/claude-opus-4.8")),
    /Claude Opus 4.8/,
  );
  assert.match(
    getModelPreference(usage(20, 0, "z-ai/glm-5.3")),
    /z-ai\/glm-5.3/,
  );
  assert.equal(getModelPreference(usage(20, 0, "Unknown model")), null);
  const value = usage(33, 14);
  value.models.reverse();
  assert.match(getModelPreference(value), /Luna/);
  assert.equal(value.models[0].requests, 14);
});
