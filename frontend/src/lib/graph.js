/**
 * Knowledge-graph element builders ported from the no-build inspector (WP-P2).
 *
 * Presentation only: the API payload decides the nodes, edges, weights and
 * provenance. The browser never derives a canonical, concept or intent of its
 * own (frontend/CONTRACT.md, R-59). Builders return plain cytoscape element
 * definitions so they run under Node with no DOM.
 */

export const FLOW_COLUMNS = ["surface", "canonical", "concept", "intent"];

export const GRAPH_LIMITS = Object.freeze({
  minZoom: 0.3,
  maxZoom: 2.6,
  maxAnimationMs: 400,
  defaultAnimationMs: 320,
});

const FLOW_STYLES = Object.freeze({ VARIANT_OF: "variant", EXPRESSES: "expresses", SIGNALS: "signals" });
const FLOW_LAYOUT_EDGE_KINDS = new Set(Object.keys(FLOW_STYLES));

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export function weightLabel(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "";
}

export function surfaceSize(freq) {
  const number = Math.max(0, Number(freq) || 0);
  return Math.min(68, 44 + Math.round(7 * Math.sqrt(number)));
}

function pairKey(from, to) {
  return `${from}\u0000${to}`;
}

function humanPairSet(pairs) {
  const set = new Set();
  for (const entry of pairs || []) {
    if (Array.isArray(entry) && entry.length >= 2) set.add(pairKey(text(entry[0]), text(entry[1])));
  }
  return set;
}

function withClasses(element, classes) {
  const trimmed = classes.trim();
  return trimmed ? { ...element, classes: trimmed } : element;
}

/**
 * Surface -> Canonical -> Concept -> Intent, laid out in four columns.
 *
 * `explanation` is the API's `[[from, to, edge, weight], ...]` list. Identity
 * edges (`from === to` VARIANT_OF) collapse into a single node so the diagram
 * stays legible.
 */
export function buildFlowElements(explanation, options = {}) {
  const edgesIn = Array.isArray(explanation) ? explanation : [];
  const humanPairs = humanPairSet(options.humanPairs);
  const urgency = text(options.urgency).toUpperCase();

  const canonicalTexts = new Set();
  for (const edge of edgesIn) {
    if (Array.isArray(edge) && text(edge[2]) === "VARIANT_OF" && text(edge[0]) !== text(edge[1])) {
      canonicalTexts.add(text(edge[1]));
    }
  }

  const nodes = new Map();
  const edges = new Map();
  const rowCounts = new Map();
  let hasHuman = false;

  function addNode(id, label, column, kind, extra = {}) {
    const existing = nodes.get(id);
    if (existing) return existing;
    const row = rowCounts.get(column) || 0;
    rowCounts.set(column, row + 1);
    const node = withClasses(
      { data: { id, label, column, columnName: FLOW_COLUMNS[column], row, kind, ...extra } },
      kind === "intent" && urgency === "CRITICAL" ? "critical" : "",
    );
    nodes.set(id, node);
    return node;
  }

  function addEdge(fromId, toId, kind, weight, from, to) {
    const id = `e:${kind}:${fromId}->${toId}`;
    if (edges.has(id)) return;
    const human = humanPairs.has(pairKey(from, to));
    if (human) hasHuman = true;
    edges.set(
      id,
      withClasses(
        {
          data: {
            id,
            source: fromId,
            target: toId,
            kind,
            style: FLOW_STYLES[kind],
            from,
            to,
            weight: Number(weight),
            label: weightLabel(weight),
            human,
          },
        },
        human ? "human" : "",
      ),
    );
  }

  for (const edge of edgesIn) {
    if (!Array.isArray(edge) || edge.length < 3) continue;
    const from = text(edge[0]);
    const to = text(edge[1]);
    const kind = text(edge[2]);
    if (!from || !to || !FLOW_LAYOUT_EDGE_KINDS.has(kind)) continue;

    if (kind === "VARIANT_OF") {
      if (from === to) {
        const canonical = canonicalTexts.has(to);
        addNode(canonical ? `c:${to}` : `s:${to}`, to, canonical ? 1 : 0, canonical ? "canonical" : "surface", { identity: true });
        continue;
      }
      addNode(`s:${from}`, from, 0, "surface");
      addNode(`c:${to}`, to, 1, "canonical");
      addEdge(`s:${from}`, `c:${to}`, "VARIANT_OF", edge[3], from, to);
      continue;
    }

    if (kind === "EXPRESSES") {
      let fromId;
      if (canonicalTexts.has(from)) fromId = `c:${from}`;
      else if (nodes.has(`s:${from}`)) fromId = `s:${from}`;
      else fromId = `p:${from}`;
      if (!nodes.has(fromId)) addNode(fromId, from, 1, canonicalTexts.has(from) ? "canonical" : "phrase");
      addNode(`k:${to}`, to, 2, "concept");
      addEdge(fromId, `k:${to}`, "EXPRESSES", edge[3], from, to);
      continue;
    }

    addNode(`k:${from}`, from.split("+").join(" + "), 2, "signature", { signature: from });
    addNode(`i:${to}`, to, 3, "intent", { intent: to });
    addEdge(`k:${from}`, `i:${to}`, "SIGNALS", edge[3], from, to);
  }

  return {
    mode: "flow",
    columns: FLOW_COLUMNS.slice(),
    nodes: [...nodes.values()],
    edges: [...edges.values()],
    hasHuman,
    critical: urgency === "CRITICAL",
    empty: nodes.size === 0,
  };
}

/**
 * Radial neighbourhood from `GET /v1/graph/explain`: the canonical sits at the
 * centre, spelling variants form the middle ring (node size by `freq`), concepts
 * the outer ring. Unknown surfaces fall back to the candidate list the API returns.
 */
export function buildRadialElements(payload, options = {}) {
  const data = payload && typeof payload === "object" ? payload : {};
  const humanPairs = humanPairSet(options.humanPairs);
  const nodes = [];
  const edges = [];
  const canonical = data.canonical && typeof data.canonical === "object" ? data.canonical : null;
  const query = text(data.surface).trim();

  if (!canonical) {
    nodes.push({ data: { id: "query", label: query || "unknown surface", kind: "unknown", ring: 10, size: 62 } });
    for (const candidate of data.candidates || []) {
      const label = text(candidate?.canonical ?? candidate?.cluster);
      if (!label) continue;
      const score = Number(candidate?.score);
      nodes.push({
        data: {
          id: `candidate:${label}`,
          label,
          kind: "candidate",
          ring: 7,
          size: surfaceSize(1),
          score: Number.isFinite(score) ? score : 0,
          cluster: text(candidate?.cluster),
        },
      });
      edges.push({
        data: {
          id: `e:candidate:${label}`,
          source: "query",
          target: `candidate:${label}`,
          kind: "CANDIDATE",
          style: "variant",
          label: weightLabel(score),
        },
      });
    }
    return { mode: "radial", nodes, edges, hasHuman: false, unknown: true, truncated: Boolean(data.truncated), centre: query };
  }

  const centre = text(canonical.text) || query;
  nodes.push({
    data: {
      id: "canonical",
      label: centre,
      kind: "canonical",
      ring: 10,
      size: 64,
      cluster: text(canonical.cluster),
      lid: text(canonical.lid),
    },
  });

  for (const item of data.surfaces || []) {
    const surface = text(item?.surface);
    if (!surface || surface === centre) continue;
    const human = item?.source === "human" || humanPairs.has(pairKey(surface, centre));
    nodes.push(
      withClasses(
        {
          data: {
            id: `surface:${surface}`,
            label: surface,
            kind: "surface",
            ring: 7,
            size: surfaceSize(item?.freq),
            freq: Number(item?.freq) || 0,
            source: text(item?.source),
            weight: Number(item?.weight),
            queried: surface === query,
            human,
          },
        },
        [surface === query ? "queried" : "", human ? "human" : ""].filter(Boolean).join(" "),
      ),
    );
    edges.push(
      withClasses(
        {
          data: {
            id: `e:surface:${surface}`,
            source: "canonical",
            target: `surface:${surface}`,
            kind: "VARIANT_OF",
            style: "variant",
            weight: Number(item?.weight),
            label: weightLabel(item?.weight),
            source_kind: text(item?.source),
            human,
          },
        },
        human ? "human" : "",
      ),
    );
  }

  for (const item of data.concepts || []) {
    const concept = text(item?.concept);
    if (!concept) continue;
    const human = item?.source === "human";
    nodes.push(
      withClasses(
        {
          data: {
            id: `concept:${concept}`,
            label: concept,
            kind: "concept",
            ring: 4,
            weight: Number(item?.weight),
            source: text(item?.source),
            via: text(item?.via),
            human,
          },
        },
        human ? "human" : "",
      ),
    );
    edges.push(
      withClasses(
        {
          data: {
            id: `e:concept:${concept}`,
            source: "canonical",
            target: `concept:${concept}`,
            kind: "EXPRESSES",
            style: "expresses",
            weight: Number(item?.weight),
            label: weightLabel(item?.weight),
            source_kind: text(item?.source),
            human,
          },
        },
        human ? "human" : "",
      ),
    );
  }

  return {
    mode: "radial",
    nodes,
    edges,
    hasHuman: false || nodes.some((node) => node.classes?.includes("human")),
    unknown: false,
    truncated: Boolean(data.truncated),
    centre,
    rows: {
      canonical: canonical ? 1 : 0,
      surfaces: nodes.filter((node) => node.data.kind === "surface").length,
      concepts: nodes.filter((node) => node.data.kind === "concept").length,
      intents: Array.isArray(data.intents) ? data.intents.length : 0,
    },
  };
}

export function cytoscapeAvailable() {
  return typeof globalThis.cytoscape === "function";
}
