// Benchmark tab: headline tiles, one accuracy-vs-cost dot plot, and a table.
// Numbers and labels all come from the API through lib/benchmark.js.
import { h, clear } from "../../lib/dom.js";
import { benchmarkModel, headlines, orderedSystems, shortLabel, footnote } from "../../lib/benchmark.js";

const NS = "http://www.w3.org/2000/svg";
let chartObserver = null;
let tipEl = null;

function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) {
      continue;
    }
    if (key === "class") {
      el.setAttribute("class", value);
    } else if (key === "text") {
      el.textContent = value;
    } else {
      el.setAttribute(key, String(value));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) {
      continue;
    }
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

function round(value) {
  return Math.round(value).toLocaleString("en-US");
}

function fmtLatency(ms) {
  if (ms === null || ms === undefined) {
    return "—";
  }
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms.toFixed(1)} ms`;
}

function fmtCost(cost) {
  if (cost === null || cost === undefined) {
    return "—";
  }
  return `$${cost.toFixed(3)}`;
}

function accuracyText(system) {
  if (!system.accuracy || system.accuracy.value === null) {
    return "n/a";
  }
  return system.accuracy.value.toFixed(2);
}

function ciText(system) {
  const a = system.accuracy;
  if (!a || a.ciLow === null || a.ciHigh === null) {
    return "";
  }
  return `[${a.ciLow.toFixed(2)}–${a.ciHigh.toFixed(2)}]`;
}

function criticalText(system, items) {
  if (system.criticalRecall === null) {
    return "—";
  }
  if (items) {
    return `${Math.round(system.criticalRecall * items)}/${items}`;
  }
  return `${Math.round(system.criticalRecall * 100)}%`;
}

function icon(kind) {
  const common = { viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true", class: "stat-mark" };
  if (kind === "down") {
    return s("svg", common, s("path", { d: "M8 2v10", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" }), s("path", { d: "M4.5 8.5 8 12l3.5-3.5", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" }));
  }
  if (kind === "up") {
    return s("svg", common, s("path", { d: "M8 14V4", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" }), s("path", { d: "M4.5 7.5 8 4l3.5 3.5", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" }));
  }
  return s("svg", common, s("path", { d: "M3 6h10M3 10h10", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" }));
}

function renderTiles(model) {
  const tiles = headlines(model);
  return h(
    "div",
    { class: "bench-tiles" },
    tiles.map((tile) =>
      h(
        "article",
        { class: "stat" },
        icon(tile.icon),
        h("p", { class: "stat-num" }, tile.value),
        h("p", { class: "stat-cap" }, tile.caption),
        h("p", { class: "stat-src mono" }, tile.source, " "),
      ),
    ),
  );
}

function swatch(filled) {
  return s(
    "svg",
    { viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true", class: "bench-key" },
    s("circle", { cx: "8", cy: "8", r: "5", class: filled ? "key-fill" : "key-ring" }),
  );
}

function renderLegend() {
  return h(
    "ul",
    { class: "bench-legend" },
    h("li", {}, swatch(true), h("span", {}, h("b", {}, "Farhang"), " · Farhang → LLM")),
    h("li", {}, swatch(false), h("span", {}, "LLM alone")),
  );
}

function renderTable(model) {
  const rows = orderedSystems(model.systems);
  const items = model.front.criticalItems;
  const head = ["System", "Accuracy (95% CI)", "Fraud escalated", "LLM calls / 1k", "Cost / 1k msgs", "p50 latency"];
  return h(
    "table",
    { class: "bench-table" },
    h("caption", { class: "sr-only" }, "Every system on the frozen benchmark, Farhang first"),
    h("thead", {}, h("tr", {}, head.map((label, i) => h("th", { scope: "col", class: i === 0 ? "" : "num" }, label)))),
    h(
      "tbody",
      {},
      rows.map((system) =>
        h(
          "tr",
          { class: system.kind === "llm" ? "is-llm" : "is-farhang" },
          h("th", { scope: "row" }, system.label),
          h("td", { class: "num" }, accuracyText(system), ciText(system) ? h("span", { class: "bench-ci" }, " ", ciText(system)) : null),
          h("td", { class: "num" }, criticalText(system, items)),
          h("td", { class: "num" }, system.llmCallsPer1000 === null ? "—" : round(system.llmCallsPer1000)),
          h("td", { class: "num" }, fmtCost(system.cost)),
          h("td", { class: "num" }, fmtLatency(system.p50)),
        ),
      ),
    ),
  );
}

function tooltipRows(system, model) {
  const rows = [
    ["accuracy", `${accuracyText(system)}${ciText(system) ? " " + ciText(system) : ""}`],
    ["LLM calls", system.llmCallsPer1000 === null ? "—" : `${round(system.llmCallsPer1000)} per 1k`],
    ["fraud caught", criticalText(system, model.front.criticalItems)],
  ];
  if (system.cost !== null) {
    rows.push(["cost", `${fmtCost(system.cost)} per 1k msgs`]);
  }
  if (system.p50 !== null) {
    rows.push(["p50", fmtLatency(system.p50)]);
  }
  return rows;
}

function ensureTip() {
  if (!tipEl) {
    tipEl = h("div", { class: "tip bench-tip", role: "tooltip" });
    document.body.append(tipEl);
  }
  return tipEl;
}

function showTip(target, system, model) {
  const el = ensureTip();
  clear(
    el,
    h("p", { class: "bench-tip-title" }, system.label),
    ...tooltipRows(system, model).map(([k, v]) => h("div", {}, h("span", { class: "tip-k" }, k), " ", v)),
  );
  el.hidden = false;
  const r = target.getBoundingClientRect();
  const width = 236;
  const left = clamp(r.left + r.width / 2 - width / 2, 8, window.innerWidth - width - 8);
  let top = r.bottom + 10;
  if (top + el.offsetHeight > window.innerHeight - 8) {
    top = r.top - el.offsetHeight - 10;
  }
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(Math.max(8, top))}px`;
  el.style.width = `${width}px`;
}

function hideTip() {
  if (tipEl) {
    tipEl.hidden = true;
  }
}

function drawChart(host, systems, model) {
  hideTip();
  const W = Math.max(300, Math.floor(host.clientWidth || 900));
  const mobile = W < 640;
  const H = mobile ? 430 : 552;
  const m = { l: mobile ? 46 : 74, r: 14, t: mobile ? 52 : 56, b: mobile ? 72 : 82 };
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;

  const X = (pct) => m.l + (pct / 100) * pw;
  const Y = (acc) => m.t + (1 - (clamp(acc, 0.7, 1.0) - 0.7) / 0.3) * ph;

  const root = s("svg", {
    class: "bench-svg",
    viewBox: `0 0 ${W} ${H}`,
    width: "100%",
    height: H,
    role: "img",
    "aria-label": "Intent accuracy against the share of messages sent to an LLM. Farhang and the cascades sit near 14 percent of messages; the LLMs alone sit at 100 percent.",
  });

  const yTicks = [0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0];
  for (const t of yTicks) {
    const y = Y(t);
    root.append(s("line", { x1: m.l, x2: m.l + pw, y1: y, y2: y, class: "bench-grid" }));
    root.append(s("text", { x: m.l - 8, y, class: "bench-axis", "text-anchor": "end", "dominant-baseline": "middle" }, t.toFixed(2)));
  }

  const xTicks = [0, 25, 50, 75, 100];
  for (const t of xTicks) {
    const x = X(t);
    root.append(s("line", { x1: x, x2: x, y1: m.t, y2: m.t + ph, class: "bench-grid" }));
    root.append(s("text", { x, y: m.t + ph + 20, class: "bench-axis", "text-anchor": "middle" }, `${t}%`));
  }

  root.append(s("line", { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, class: "bench-axis-line" }));
  root.append(s("line", { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ph, class: "bench-axis-line" }));

  root.append(s("text", { x: m.l, y: m.t - 18, class: "bench-axis", "text-anchor": "start" }, "intent accuracy · axis starts at 0.70"));
  root.append(
    s("text", { x: m.l + pw / 2, y: H - 16, class: "bench-axis", "text-anchor": "middle" }, "share of messages sent to an LLM →"),
  );

  const regionX = X(mobile ? 34 : 38);
  const regionY = Y(0.92);
  root.append(s("rect", { x: m.l, y: m.t, width: regionX - m.l, height: regionY - m.t, class: "bench-region", rx: "4" }));
  root.append(
    s("text", { x: m.l + 10, y: m.t + 18, class: "bench-region-label", "text-anchor": "start", "dominant-baseline": "middle" }, mobile ? "better" : "better: accurate and cheap"),
  );

  const placed = systems.map((system) => {
    const share = system.llmCallsPer1000 === null ? 100 : system.llmCallsPer1000 / 10;
    const px = X(clamp(share, 0, 100));
    const py = Y(system.accuracy && system.accuracy.value !== null ? system.accuracy.value : 0.7);
    const side = px < W * 0.5 ? "right" : "left";
    return { system, px, py, side, labelY: py };
  });

  for (const side of ["right", "left"]) {
    const group = placed.filter((p) => p.side === side).sort((a, b) => a.labelY - b.labelY);
    for (let i = 1; i < group.length; i += 1) {
      if (group[i].labelY - group[i - 1].labelY < 20) {
        group[i].labelY = group[i - 1].labelY + 20;
      }
    }
  }

  for (const p of placed) {
    const sys = p.system;
    const kindClass = sys.kind === "llm" ? "llm" : "farhang";
    const g = s("g", {
      class: `dot dot-${kindClass}`,
      tabindex: "0",
      role: "img",
      "aria-label": `${sys.label}: accuracy ${accuracyText(sys)}${ciText(sys) ? " " + ciText(sys) : ""}, ${criticalText(sys, model.front.criticalItems)} fraud caught, ${sys.llmCallsPer1000 === null ? "no LLM calls" : round(sys.llmCallsPer1000) + " LLM calls per 1k"}`,
    });
    g.append(s("circle", { cx: p.px, cy: p.py, r: "14", class: "dot-hit" }));

    const a = sys.accuracy;
    if (a && a.ciLow !== null && a.ciHigh !== null) {
      g.append(s("line", { x1: p.px, x2: p.px, y1: Y(a.ciHigh), y2: Y(a.ciLow), class: "dot-whisker" }));
    }
    g.append(s("circle", { cx: p.px, cy: p.py, r: "5", class: "dot-mark" }));

    const labelX = p.side === "right" ? p.px + 12 : p.px - 12;
    if (Math.abs(p.labelY - p.py) > 2) {
      const endX = p.side === "right" ? labelX - 2 : labelX + 2;
      g.append(s("line", { x1: p.side === "right" ? p.px + 6 : p.px - 6, y1: p.py, x2: endX, y2: p.labelY, class: "dot-leader" }));
    }
    g.append(
      s("text", { x: labelX, y: p.labelY, class: "bench-label", "text-anchor": p.side === "right" ? "start" : "end", "dominant-baseline": "middle" }, shortLabel(sys)),
    );

    g.addEventListener("mouseenter", () => showTip(g, sys, model));
    g.addEventListener("focus", () => showTip(g, sys, model));
    g.addEventListener("mouseleave", hideTip);
    g.addEventListener("blur", hideTip);
    root.append(g);
  }

  host.replaceChildren(root);
}

function noResults() {
  return h(
    "div",
    { class: "empty-state" },
    h("p", { class: "h3" }, "No results yet: run the referee."),
    h("p", { class: "muted" }, "results/scores.json has not been generated. Placeholder numbers are never shown here."),
    h("pre", { class: "json" }, "python benchmark/referee.py"),
  );
}

export async function renderBenchmark(root, client) {
  if (chartObserver) {
    chartObserver.disconnect();
    chartObserver = null;
  }
  hideTip();
  clear(root, h("p", { class: "muted" }, "Loading results…"));
  try {
    const body = await client.benchmark();
    const model = benchmarkModel(body);
    if (!model) {
      clear(root, noResults());
      return;
    }

    const chartHost = h("div", { class: "bench-chart" });
    const wrap = h(
      "div",
      { class: "bench-wrap bench-fade" },
      renderTiles(model),
      h(
        "section",
        { class: "bench-plot", "aria-labelledby": "bench-chart-title" },
        h(
          "div",
          { class: "bench-plot-head" },
          h("h2", { class: "bench-h", id: "bench-chart-title" }, "Accuracy vs. how often you pay for an LLM"),
          h(
            "p",
            { class: "bench-sub muted" },
            "Each mark is one system. Up is more accurate; left means fewer LLM calls. The dot is intent accuracy; the whisker is its 95% interval.",
          ),
        ),
        chartHost,
        renderLegend(),
      ),
      h(
        "section",
        { class: "bench-table-sec", "aria-labelledby": "bench-table-title" },
        h("h2", { class: "bench-h", id: "bench-table-title" }, "The same numbers"),
        h("div", { class: "bench-table-wrap" }, renderTable(model)),
      ),
      h("p", { class: "bench-foot" }, footnote(model)),
      h("details", { class: "raw" }, h("summary", {}, "scores.json as returned"), h("pre", { class: "json" }, JSON.stringify(body, null, 2))),
    );
    clear(root, wrap);

    const draw = () => drawChart(chartHost, model.systems, model);
    draw();
    if (typeof ResizeObserver !== "undefined") {
      let last = chartHost.clientWidth;
      chartObserver = new ResizeObserver(() => {
        const width = chartHost.clientWidth;
        if (width && Math.abs(width - last) > 2) {
          last = width;
          draw();
        }
      });
      chartObserver.observe(chartHost);
    }
  } catch (error) {
    if (error.status === 404) {
      clear(root, noResults());
      return;
    }
    clear(root, h("p", { class: "error" }, error.detail || String(error)));
  }
}
