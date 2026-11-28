// Unit tests for src/lib/benchmark.js — derives the console's Benchmark view
// from the recorded /v1/benchmark payload. Run with `node --test tests/`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { benchmarkModel, footnote, headlines, orderedSystems, shortLabel } from "../src/lib/benchmark.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const replay = JSON.parse(readFileSync(join(HERE, "..", "src", "data", "replay.json"), "utf-8"));
const body = replay.benchmark.body;

test("model reads the cascade figures from the recorded payload", () => {
  const model = benchmarkModel(body);
  assert.ok(model);
  assert.equal(model.systems.length, 7);
  assert.equal(model.front.criticalItems, 10);
  assert.equal(model.front.llmShare, 0.1389);
  assert.equal(model.nItems, 72);
  assert.equal(model.version, "v1");
  assert.equal(model.itemsSha.slice(0, 8), "17cdb556");
});

test("headline tiles tell the one story from the data", () => {
  const [never, fraud, accuracy] = headlines(benchmarkModel(body));
  assert.equal(never.value, "86%");
  assert.equal(never.source, "13.9% routed to a model");
  assert.equal(fraud.value, "10/10");
  assert.match(fraud.source, /9\/10/);
  assert.equal(accuracy.value, "0.93");
  assert.match(accuracy.source, /0\.99/);
});

test("table order puts Farhang first, then cascades, then LLMs", () => {
  const kinds = orderedSystems(benchmarkModel(body).systems).map((s) => s.kind);
  assert.deepEqual(kinds, ["farhang", "cascade", "cascade", "cascade", "llm", "llm", "llm"]);
});

test("chart labels stay short and keep the Farhang prefix on cascades", () => {
  const model = benchmarkModel(body);
  const labels = model.systems.map(shortLabel);
  assert.ok(labels.includes("Farhang"));
  assert.ok(labels.some((l) => l.startsWith("Farhang → ")));
  assert.ok(labels.includes("DeepSeek"));
});

test("footnote names the frozen set, sha prefix and interval", () => {
  const text = footnote(benchmarkModel(body));
  assert.match(text, /72 human-written/);
  assert.match(text, /7 writers/);
  assert.match(text, /frozen benchmark v1/);
  assert.match(text, /17cdb556/);
  assert.match(text, /95% bootstrap CIs/);
});

test("without cascade figures it falls back to farhang plus LLMs from scores", () => {
  const fallback = { systems: body.systems, benchmark: body.benchmark, bootstrap: body.bootstrap };
  const model = benchmarkModel(fallback);
  assert.ok(model);
  assert.equal(model.systems.filter((s) => s.kind === "farhang").length, 1);
  assert.ok(model.systems.some((s) => s.kind === "llm"));
  assert.equal(model.systems.some((s) => s.kind === "cascade"), false);
  assert.ok(Math.abs(model.front.llmShare - 0.1389) < 0.0001);
});

test("an empty payload yields no model", () => {
  assert.equal(benchmarkModel(null), null);
  assert.equal(benchmarkModel({}), null);
});
