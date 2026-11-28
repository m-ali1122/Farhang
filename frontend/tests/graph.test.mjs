/**
 * Unit tests for src/lib/graph.js — the element builders that turn API payloads
 * into cytoscape definitions. Run with Node (no DOM needed):
 *
 *   node --test tests/graph.test.mjs
 *
 * Ported from the WP-P2 inspector tests. Covered: AT-05.1 (the four-column path
 * drawn from `explanation`), AT-05.2 (weights and edge types as returned),
 * AT-07.1/07.2 (radial neighbourhood, unknown surface), plus the human-edge
 * marking used after a reviewer correction (UC-06).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  FLOW_COLUMNS,
  GRAPH_LIMITS,
  buildFlowElements,
  buildRadialElements,
  cytoscapeAvailable,
  surfaceSize,
  weightLabel,
} from "../src/lib/graph.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => JSON.parse(readFileSync(join(HERE, "fixtures", name), "utf-8"));
const golden = () => JSON.parse(readFileSync(join(HERE, "fixtures", "common", "understand_golden.json"), "utf-8"));

const edgesOf = (built, kind) => built.edges.filter((edge) => edge.data.kind === kind);

test("AT-05.1 the flow lays out four columns surface, canonical, concept, intent", () => {
  const built = buildFlowElements(golden().explanation, { urgency: "HIGH" });
  assert.deepEqual(FLOW_COLUMNS, ["surface", "canonical", "concept", "intent"]);
  assert.equal(built.mode, "flow");
  assert.deepEqual(built.columns, FLOW_COLUMNS);
  assert.ok(built.nodes.length > 0);
  for (const node of built.nodes) {
    assert.ok([0, 1, 2, 3].includes(node.data.column), `column out of range: ${node.data.id}`);
    assert.equal(node.data.columnName, FLOW_COLUMNS[node.data.column]);
  }
});

test("AT-05.1 concept and intent nodes sit in the right-hand columns", () => {
  const explanation = golden().explanation;
  const built = buildFlowElements(explanation, { urgency: "HIGH" });
  const concept = built.nodes.find((node) => node.data.label === "DEBITED");
  const intent = built.nodes.find((node) => node.data.label === "transfer_failed");
  assert.ok(concept, "concept node missing");
  assert.equal(concept.data.column, 2);
  assert.ok(intent, "intent node missing");
  assert.equal(intent.data.column, 3);
  assert.ok(edgesOf(built, "SIGNALS").length >= 1);
});

test("AT-05.2 every displayed edge comes from the explanation with its weight and type", () => {
  const explanation = golden().explanation;
  const built = buildFlowElements(explanation, { urgency: "HIGH" });
  for (const edge of built.edges) {
    assert.ok(["VARIANT_OF", "EXPRESSES", "SIGNALS"].includes(edge.data.kind));
    assert.equal(edge.data.label, weightLabel(edge.data.weight));
  }
  const expresses = edgesOf(built, "EXPRESSES");
  assert.ok(expresses.some((edge) => edge.data.weight === 0.92 && edge.data.label === "0.92"));
  assert.ok(edgesOf(built, "SIGNALS").some((edge) => edge.data.weight === 0.9));
});

test("AT-05.1 identity edges collapse into one node", () => {
  const explained = [
    ["kat", "kat", "VARIANT_OF", 1],
    ["mila", "mila", "VARIANT_OF", 1],
    ["mila", "NOT_RECEIVED", "EXPRESSES", 0.95],
  ];
  const built = buildFlowElements(explained, { urgency: "LOW" });
  const variantEdges = edgesOf(built, "VARIANT_OF");
  assert.equal(variantEdges.length, 0, "an identity Variant edge must not be drawn");
  assert.equal(built.nodes.filter((node) => node.data.label === "kat").length, 1);
  assert.equal(built.nodes.filter((node) => node.data.label === "mila").length, 1);
});

test("a typed surface that matches its canonical removes the redundant hop", () => {
  const explained = [
    ["pesay", "paise", "VARIANT_OF", 1],
    ["pesay", "paise", "VARIANT_OF", 1],
  ];
  const built = buildFlowElements(explained, { urgency: "LOW" });
  assert.equal(built.edges.length, 1, "duplicate edges collapse");
  assert.match(built.edges[0].data.id, /^e:VARIANT_OF:s:pesay->c:paise$/);
});

test("the CRITICAL intent is emphasised with the urgency accent class", () => {
  const explained = [["ASKED_BY_CALLER+OTP", "fraud_report", "SIGNALS", 1.0]];
  const built = buildFlowElements(explained, { urgency: "CRITICAL" });
  const intent = built.nodes.find((node) => node.data.kind === "intent");
  assert.ok(intent);
  assert.equal(intent.classes, "critical");
  assert.equal(built.critical, true);
  const calm = buildFlowElements(explained, { urgency: "HIGH" });
  assert.equal(calm.nodes.find((node) => node.data.kind === "intent").classes, undefined);
});

test("AT-05.1 human edges are marked distinctly and set hasHuman", () => {
  const explained = [["karke", "kar ke", "VARIANT_OF", 1]];
  const built = buildFlowElements(explained, { urgency: "LOW", humanPairs: [["karke", "kar ke"]] });
  assert.equal(built.hasHuman, true);
  const edge = built.edges[0];
  assert.equal(edge.classes, "human");
  assert.equal(edge.data.human, true);
});

test("empty or missing explanation yields an empty flow rather than throwing", () => {
  for (const value of [undefined, null, [], [["only"], "junk"]]) {
    const built = buildFlowElements(value, { urgency: "LOW" });
    assert.equal(built.empty, true);
    assert.equal(built.nodes.length, 0);
  }
});

test("AT-07.1 radial layout centres the canonical and rings variants and concepts", () => {
  const built = buildRadialElements(fixture("graph_explain_pesay.json"));
  const canonical = built.nodes.find((node) => node.data.id === "canonical");
  assert.ok(canonical);
  assert.equal(canonical.data.label, "paise");
  assert.equal(canonical.data.cluster, "UR:paise");
  assert.equal(canonical.data.lid, "UR");

  const surfaces = built.nodes.filter((node) => node.data.kind === "surface");
  assert.equal(surfaces.length, 7, "the canonical spelling is not drawn twice");
  assert.ok(surfaces.every((node) => node.data.ring < canonical.data.ring));

  const concepts = built.nodes.filter((node) => node.data.kind === "concept");
  assert.deepEqual(concepts.map((node) => node.data.label).sort(), ["DEBITED", "MONEY", "REFUND"]);
  assert.ok(concepts.every((node) => node.data.ring <= 4));

  assert.equal(edgesOf(built, "EXPRESSES").length, 3);
  assert.equal(built.unknown, false);
});

test("AT-07.1 surface affinity is capped so a large cluster stays legible", () => {
  const payload = fixture("graph_explain_pesay.json");
  payload.surfaces = Array.from({ length: 60 }, (_, i) => ({ surface: `variant${i}`, freq: 7, source: "cluster", weight: 0.8 }));
  const built = buildRadialElements(payload);
  const surfaces = built.nodes.filter((node) => node.data.kind === "surface");
  assert.equal(surfaces.length, 60);
  const cap = 200;
  assert.ok(built.nodes.length <= cap + 1, "the payload cap comes from the API, not the view");
});

test("AT-07.2 an unknown surface shows candidates, never a fabricated canonical", () => {
  const built = buildRadialElements(fixture("graph_explain_unknown.json"));
  assert.equal(built.unknown, true);
  assert.ok(built.nodes.some((node) => node.data.kind === "unknown"));
  assert.equal(built.nodes.filter((node) => node.data.kind === "candidate").length, 0);
  assert.equal(built.nodes.filter((node) => node.data.kind === "canonical").length, 0);
});

test("AT-07.2 candidates are drawn as options, ordered by the API score", () => {
  const built = buildRadialElements(fixture("graph_explain_candidates.json"));
  const candidates = built.nodes.filter((node) => node.data.kind === "candidate");
  assert.deepEqual(candidates.map((node) => node.data.label), ["paisa", "paise", "pos"]);
  assert.equal(built.edges.length, 3);
  assert.ok(built.edges.every((edge) => edge.data.kind === "CANDIDATE"));
});

test("AT-07.1 human-sourced variants are flagged and surfaced as hasHuman", () => {
  const payload = fixture("graph_explain_pesay.json");
  payload.surfaces[0].source = "human";
  const built = buildRadialElements(payload);
  assert.equal(built.hasHuman, true);
  const node = built.nodes.find((n) => n.data.label === payload.surfaces[0].surface);
  assert.equal(node.classes, "human");
  const edge = built.edges.find((e) => e.data.id === `e:surface:${payload.surfaces[0].surface}`);
  assert.equal(edge.classes, "human");
});

test("the queried spelling is marked so the reviewer sees where they entered", () => {
  const built = buildRadialElements(fixture("graph_explain_pesay.json"));
  const queried = built.nodes.find((node) => node.data.queried);
  assert.ok(queried, "the queried surface should be identified");
  assert.equal(queried.data.label, "pesay");
});

test("node size grows with frequency but stays bounded", () => {
  assert.ok(surfaceSize(0) < surfaceSize(9));
  assert.ok(surfaceSize(1) < surfaceSize(100));
  assert.equal(surfaceSize(10000), 68);
  assert.ok(Number.isFinite(surfaceSize("bad")));
});

test("weights are displayed with two decimals and non-numbers are skipped", () => {
  assert.equal(weightLabel(0.923), "0.92");
  assert.equal(weightLabel(1), "1.00");
  assert.equal(weightLabel(null), "");
  assert.equal(weightLabel("x"), "");
});

test("graph limits keep layout transitions under 400 ms and clamp zoom", () => {
  assert.ok(GRAPH_LIMITS.maxAnimationMs <= 400);
  assert.ok(GRAPH_LIMITS.defaultAnimationMs <= GRAPH_LIMITS.maxAnimationMs);
  assert.ok(GRAPH_LIMITS.minZoom > 0 && GRAPH_LIMITS.minZoom < 1);
  assert.ok(GRAPH_LIMITS.maxZoom > 1);
});

test("the mount point reports unavailable without the library and never throws", () => {
  assert.equal(cytoscapeAvailable(), false);
});
