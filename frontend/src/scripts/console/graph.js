// Cytoscape mounting for the console graph views. Builders stay pure in lib/graph.js;
// this module is the only place that touches the library and the document.
import cytoscape from "cytoscape";
import { h, clear } from "../../lib/dom.js";
import { buildFlowElements, buildRadialElements, GRAPH_LIMITS } from "../../lib/graph.js";

const FALLBACK_PALETTE = Object.freeze({
  paper: "#F2F0E6",
  surface: "#E6E8D8",
  ink: "#0B1D13",
  muted: "#4A5A4F",
  line: "#C9CCB6",
  accent: "#B3261E",
  human: "#08743A",
  sand: "#E9F4C8",
});

function palette() {
  try {
    if (typeof getComputedStyle !== "function" || typeof document === "undefined") return FALLBACK_PALETTE;
    const computed = getComputedStyle(document.documentElement);
    const read = (name, fallback) => (computed.getPropertyValue(name) || "").trim() || fallback;
    return {
      paper: read("--paper", FALLBACK_PALETTE.paper),
      surface: read("--paper-deep", FALLBACK_PALETTE.surface),
      ink: read("--ink", FALLBACK_PALETTE.ink),
      muted: read("--ink-soft", FALLBACK_PALETTE.muted),
      line: read("--rule", FALLBACK_PALETTE.line),
      accent: read("--rubric", FALLBACK_PALETTE.accent),
      human: read("--sig-ink", FALLBACK_PALETTE.human),
      sand: read("--wash", FALLBACK_PALETTE.sand),
    };
  } catch {
    return FALLBACK_PALETTE;
  }
}

function styleSheet(color) {
  return [
    {
      selector: "node",
      style: {
        "background-color": color.paper,
        "border-color": color.line,
        "border-width": 1,
        shape: "round-rectangle",
        width: 84,
        height: 30,
        padding: "4px",
        label: "data(label)",
        color: color.ink,
        "font-family": "Recursive, Arial, sans-serif",
        "font-size": 11,
        "text-wrap": "wrap",
        "text-max-width": "92px",
        "text-valign": "center",
        "text-halign": "center",
        "overlay-opacity": 0,
      },
    },
    { selector: 'node[kind = "surface"]', style: { shape: "ellipse", "background-color": color.surface, "border-color": color.muted, "font-family": "Recursive, monospace", "font-size": 10 } },
    { selector: 'node[kind = "canonical"]', style: { "border-width": 2, "border-color": color.ink, "font-weight": "bold", width: 96, height: 36 } },
    { selector: 'node[kind = "phrase"]', style: { "border-style": "dashed", "border-color": color.muted } },
    { selector: 'node[kind = "concept"]', style: { "background-color": color.sand, "border-color": color.muted, "font-family": "Recursive, monospace", "font-size": 10, width: 100 } },
    { selector: 'node[kind = "signature"]', style: { "background-color": color.sand, "border-color": color.ink, "border-width": 2, "font-family": "Recursive, monospace", "font-size": 10, width: 128, height: 32, "text-wrap": "wrap" } },
    { selector: 'node[kind = "unknown"]', style: { "border-style": "dashed", "border-width": 2, "border-color": color.muted } },
    { selector: 'node[kind = "candidate"]', style: { "border-color": color.muted, "font-family": "Recursive, monospace" } },
    { selector: 'node[kind = "intent"]', style: { width: 120, height: 38, "font-weight": "bold", "border-width": 2, "border-color": color.ink } },
    { selector: "node.critical", style: { "background-color": color.accent, "border-color": color.accent, color: color.paper } },
    { selector: "node.human", style: { "border-color": color.human, "border-width": 3, "border-style": "dashed" } },
    { selector: "node.queried", style: { "border-width": 3 } },
    {
      selector: "edge",
      style: {
        width: 1.4,
        "line-color": color.muted,
        "target-arrow-color": color.muted,
        "target-arrow-shape": "triangle",
        "arrow-scale": 0.7,
        "curve-style": "bezier",
        label: "data(label)",
        "font-family": "Recursive, monospace",
        "font-size": 9,
        color: color.muted,
        "text-background-color": color.paper,
        "text-background-opacity": 1,
        "text-background-padding": "2px",
      },
    },
    { selector: 'edge[style = "expresses"]', style: { width: 2.2, "line-color": color.ink, "target-arrow-color": color.ink, color: color.ink } },
    { selector: 'edge[style = "signals"]', style: { width: 3.6, "line-color": color.ink, "target-arrow-color": color.ink, color: color.ink, "font-weight": "bold", "font-size": 10 } },
    { selector: "edge.human", style: { "line-color": color.human, "target-arrow-color": color.human, color: color.human, width: 3 } },
  ];
}

function prefersReducedMotion() {
  try {
    return typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function positionFlow(nodes, width) {
  const counts = new Map();
  for (const node of nodes) {
    const column = Number(node.data.column) || 0;
    counts.set(column, (counts.get(column) || 0) + 1);
  }
  const widest = Math.max(...counts.values(), 1);
  const gapX = Math.max(104, Math.min(210, Math.round((Number(width) || 640) / 4.4)));
  const gapY = widest > 6 ? 48 : 58;
  for (const node of nodes) {
    const column = Number(node.data.column) || 0;
    const row = Number(node.data.row) || 0;
    const rows = counts.get(column) || 1;
    node.position = { x: column * gapX, y: (row - (rows - 1) / 2) * gapY };
  }
}

function createCy(container, built, options) {
  const mode = options.mode || built.mode || "flow";
  const reduced = prefersReducedMotion();
  const animate = options.animate !== false && !reduced;
  const duration = animate ? Math.min(GRAPH_LIMITS.maxAnimationMs, Number(options.duration) || GRAPH_LIMITS.defaultAnimationMs) : 0;
  const width = Number(container.clientWidth) || 0;

  const nodes = built.nodes.map((node) => ({ data: { ...node.data }, ...(node.classes ? { classes: node.classes } : {}) }));
  if (mode === "flow") positionFlow(nodes, width);
  const elements = [...nodes, ...built.edges.map((edge) => ({ data: { ...edge.data }, ...(edge.classes ? { classes: edge.classes } : {}) }))];

  const layout =
    mode === "flow"
      ? { name: "preset", animate: duration > 0, animationDuration: duration, fit: true, padding: 28 }
      : {
          name: "concentric",
          concentric: (node) => Number(node.data("ring")) || 1,
          levelWidth: () => 16,
          minNodeSpacing: 24,
          avoidOverlap: true,
          animate: duration > 0,
          animationDuration: duration,
          fit: true,
          padding: 28,
        };

  return cytoscape({
    container,
    elements,
    style: styleSheet(palette()),
    layout,
    minZoom: GRAPH_LIMITS.minZoom,
    maxZoom: GRAPH_LIMITS.maxZoom,
    boxSelectionEnabled: false,
    autoungrabify: true,
    userPanningEnabled: true,
    userZoomingEnabled: true,
    selectionType: "single",
  });
}

const mounted = new WeakMap();

function destroy(container) {
  const cy = mounted.get(container);
  if (cy) {
    try {
      cy.destroy();
    } catch {
      /* the container may already have been replaced */
    }
    mounted.delete(container);
  }
}

function mount(container, built, options = {}) {
  destroy(container);
  clear(container);
  if (!built || !built.nodes.length) return null;
  const canvas = h("div", { class: "graph-canvas" });
  container.append(canvas);
  const cy = createCy(canvas, built, options);
  mounted.set(container, cy);
  return cy;
}

// Four-column path from one /v1/understand response's `explanation`.
export function mountFlow(container, result) {
  const built = buildFlowElements(result?.explanation, { urgency: result?.urgency });
  if (!built.nodes.length) {
    clear(container, h("p", { class: "muted" }, "The API returned no explanation for this message."));
    return null;
  }
  return mount(container, built, { mode: "flow" });
}

// Radial neighbourhood from one /v1/graph/explain payload.
export function mountRadial(container, payload) {
  const built = buildRadialElements(payload);
  if (!built.nodes.length) {
    clear(container, h("p", { class: "muted" }, "The API returned no neighbourhood for this surface."));
    return null;
  }
  return mount(container, built, { mode: "radial" });
}

export { destroy as destroyGraph };
