// Live tab: the eight UC-05 sections, rendered only from one API response.
import { h, clear } from "../../lib/dom.js";
import { lidCounts } from "../../lib/view.js";
import {
  lidName,
  methodName,
  lower,
  words,
  entityValue,
  placeholderRuns,
  reasonText,
  ms,
  pct0,
  conf,
  PATTERNS,
  TIMING_KEYS,
  ROUTES,
} from "./format.js";

const SVG = "http://www.w3.org/2000/svg";

function svg(tag, attrs = {}) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

// Masked text: placeholders become solid chips; raw values never exist here.
export function maskedNodes(text) {
  return placeholderRuns(text).map((r) =>
    r.mask ? h("span", { class: "mask-chip", title: "Masked private value" }, r.mask) : r.text,
  );
}

function section(n, title, summary, ...body) {
  const id = `sec-${n}`;
  return h(
    "section",
    { class: "c-sec", id, "aria-labelledby": `${id}-t`, dataset: { i: n - 1 } },
    h(
      "header",
      { class: "c-sec-head" },
      h("span", { class: "label c-sec-n" }, String(n).padStart(2, "0")),
      h("h3", { class: "h3", id: `${id}-t` }, title),
      h("p", { class: "c-sec-sum" }, summary),
    ),
    h("div", { class: "c-sec-body" }, ...body),
  );
}

function plural(n, one, many = one + "s") {
  return `${n} ${n === 1 ? one : many}`;
}

// ------------------------------------------------------------------ tooltip
export function createTip(el) {
  let owner = null;
  function place(target) {
    const r = target.getBoundingClientRect();
    const w = el.offsetWidth;
    const hgt = el.offsetHeight;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(12, Math.min(left, window.innerWidth - w - 12));
    let top = r.top - hgt - 10;
    if (top < 70) {
      top = r.bottom + 10;
    }
    el.style.left = left + "px";
    el.style.top = top + "px";
  }
  return {
    show(target, lines) {
      owner = target;
      clear(el, ...lines.map((l, i) => h("p", { class: i ? "c-tip-sub" : "c-tip-main" }, l)));
      el.hidden = false;
      place(target);
    },
    hide(target) {
      if (target && target !== owner) {
        return;
      }
      owner = null;
      el.hidden = true;
    },
  };
}

// ------------------------------------------------------------------ 1 mask
function maskSection(r) {
  const n = r.masked_spans.length;
  const types = [...new Set(r.masked_spans.map((m) => m.type))];
  const line = n
    ? `The ${types.join(" and ")} ${n === 1 ? "was" : "were"} replaced before any other stage read the message.`
    : "No private values found. The text passes on unchanged.";
  return section(
    1,
    "Masked text",
    n ? `${plural(n, "private value")} masked` : "Nothing to mask",
    h("p", { class: "c-msg" }, maskedNodes(r.masked_text)),
    h("p", { class: "c-note" }, line),
  );
}

// ------------------------------------------------------------------ 2 language
function tokenLines(t, pack) {
  const parts = [`tagger ${t.src}`, methodName(t.method)];
  if (t.rule) {
    parts.push(`rule ${t.rule}`);
  }
  return [`${lidName(t.lid, pack)} · p ${Number(t.p).toFixed(2)}`, parts.join(" · ")];
}

function langSection(r, tip) {
  const pack = r.pack_version;
  const counts = lidCounts(r.tokens);
  const order = ["UR", "EN", "OTH"].filter((k) => counts[k]);
  const toks = r.tokens.map((t) => {
    const lines = tokenLines(t, pack);
    const b = h(
      "button",
      {
        type: "button",
        class: "tok",
        dataset: { lid: t.lid, method: t.method },
        "aria-label": `${t.t}: ${lines.join(", ")}`,
      },
      h("span", { class: "tok-t" }, t.t),
      h("span", { class: "tok-lid", "aria-hidden": "true" }, t.lid),
    );
    const show = () => tip.show(b, lines);
    const hide = () => tip.hide(b);
    b.addEventListener("mouseenter", show);
    b.addEventListener("mouseleave", hide);
    b.addEventListener("focus", show);
    b.addEventListener("blur", hide);
    return b;
  });
  const bar = h(
    "div",
    { class: "c-lidbar", role: "img", "aria-label": order.map((k) => `${lidName(k, pack)} ${counts[k]}`).join(", ") },
    order.map((k) => h("i", { class: `c-lid-${k}`, style: `flex-grow:${counts[k]}` })),
  );
  const legend = h(
    "ul",
    { class: "c-lidkey", role: "list" },
    order.map((k) => h("li", {}, h("i", { class: `c-lid-${k}`, "aria-hidden": "true" }), lidName(k, pack), h("b", {}, counts[k]))),
  );
  return section(
    2,
    "Language",
    order.map((k) => `${counts[k]} ${lidName(k, pack).toLowerCase()}`).join(" · "),
    h("div", { class: "c-toks" }, toks),
    h("div", { class: "c-lid" }, bar, legend),
  );
}

// ------------------------------------------------------------------ 3 normalise
function normSection(r, actions) {
  const changed = r.tokens.filter((t) => t.lid !== "OTH" && (t.norm !== t.t || t.method === "unknown_variant"));
  const respelled = changed.filter((t) => t.method !== "unknown_variant");
  const unknown = changed.filter((t) => t.method === "unknown_variant");
  const joined = r.tokens.map((t) => t.norm).join(" ");
  let sentence;
  if (joined === r.normalised_text) {
    sentence = [];
    r.tokens.forEach((t, i) => {
      if (i) {
        sentence.push(" ");
      }
      if (/^<[A-Z]+_\d+>$/.test(t.norm)) {
        sentence.push(h("span", { class: "mask-chip" }, t.norm));
      } else if (t.method === "unknown_variant") {
        sentence.push(h("span", { class: "c-unknown" }, t.norm));
      } else if (t.norm !== t.t && t.lid !== "OTH") {
        sentence.push(h("b", { class: "c-changed" }, t.norm));
      } else {
        sentence.push(t.norm);
      }
    });
  } else {
    sentence = maskedNodes(r.normalised_text);
  }
  const rows = [
    ...respelled.map((t) =>
      h(
        "li",
        {},
        h("span", { class: "c-from" }, t.t),
        h("span", { class: "c-arrow", "aria-hidden": "true" }, "→"),
        h("span", { class: "sr-only" }, " becomes "),
        h("b", {}, t.norm),
        h("span", { class: "c-how" }, methodName(t.method)),
      ),
    ),
    ...unknown.map((t) =>
      h("li", {}, h("span", { class: "c-unknown" }, t.t), h("span", { class: "c-how" }, "not in the graph yet")),
    ),
  ];
  const canReview = unknown.length && (r.review_flags || []).includes("unknown_variant");
  const summary = [respelled.length ? `${respelled.length} respelled` : "", unknown.length ? `${unknown.length} unknown` : ""]
    .filter(Boolean)
    .join(" · ");
  return section(
    3,
    "Normalised",
    summary || "Nothing to respell",
    h("p", { class: "c-norm" }, sentence),
    rows.length ? h("ul", { class: "c-changes", role: "list" }, rows) : h("p", { class: "c-note" }, "Every word was already in its canonical spelling."),
    canReview
      ? h(
          "div",
          { class: "c-review-cta" },
          h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: () => actions.review(r) }, "Send to review"),
          h("p", { class: "c-note" }, `One correction teaches the graph ${unknown.length === 1 ? "this spelling" : "these spellings"}.`),
        )
      : null,
  );
}

// ------------------------------------------------------------------ 4 entities
function entitySection(r) {
  const rows = r.entities.map((e) =>
    h(
      "li",
      {},
      h("b", { class: "c-ent-v" }, entityValue(e)),
      h("span", { class: "c-ent-s" }, h("span", { "aria-hidden": "true" }, "← "), h("span", { class: "sr-only" }, "from "), e.surface),
      h("span", { class: "c-how" }, words(e.type)),
    ),
  );
  return section(
    4,
    "Entities",
    r.entities.length ? `${r.entities.length} found` : "None found",
    rows.length ? h("ul", { class: "c-ents", role: "list" }, rows) : h("p", { class: "c-note" }, "No amounts, wallets, banks or dates in this message."),
  );
}

// ------------------------------------------------------------------ 5 concepts
function conceptSection(r, actions) {
  const intent = r.intent.id;
  const signalled = new Set();
  for (const [from, to, rel] of r.explanation || []) {
    if (rel === "SIGNALS" && to === intent) {
      String(from)
        .split("+")
        .forEach((c) => signalled.add(c));
    }
  }
  const n = r.concepts.length;
  if (!n) {
    return {
      el: section(5, "Concept path", "No concepts", h("p", { class: "c-note" }, "No concept in the graph matched this message.")),
      draw() {},
    };
  }
  const head = ["Surface", "Canonical", "Concept", "Intent"].map((t, c) =>
    h("span", { class: "c-path-h", style: `grid-column:${c + 1};grid-row:1` }, t),
  );
  const rows = r.concepts.map((c, k) => {
    const toks = c.tokens.map((i) => r.tokens[i]).filter(Boolean);
    const row = k + 2;
    const live = signalled.has(c.id);
    return h(
      "div",
      { class: "c-path-row" + (live ? "" : " is-context") },
      h("span", { class: "c-node c-node-s", style: `grid-column:1;grid-row:${row}` }, toks.map((t) => t.t).join(" ") || c.phrase),
      h("span", { class: "c-arr", "aria-hidden": "true" }, "→"),
      h(
        "span",
        { class: "c-node c-node-c", style: `grid-column:2;grid-row:${row}` },
        toks.length
          ? toks.map((t) =>
              h(
                "button",
                { type: "button", class: "c-canon", onclick: () => actions.graph(t.t), "aria-label": `${t.norm}: open in the graph` },
                t.norm,
              ),
            )
          : c.phrase,
      ),
      h("span", { class: "c-arr", "aria-hidden": "true" }, "→"),
      h("span", { class: "c-node c-node-k", style: `grid-column:3;grid-row:${row}` }, c.id),
    );
  });
  const target = h(
    "span",
    { class: "c-node c-node-i", style: `grid-column:4;grid-row:2 / span ${n}` },
    h("span", { class: "c-arr c-arr-i", "aria-hidden": "true" }, "→ "),
    lower(intent),
  );
  const lines = svg("svg", { class: "c-path-svg", "aria-hidden": "true" });
  const grid = h("div", { class: "c-path" }, lines, head, rows, target);
  const wrap = h("div", { class: "c-path-wrap" }, grid);

  function draw() {
    lines.replaceChildren();
    if (getComputedStyle(lines).display === "none") {
      return [];
    }
    const box = grid.getBoundingClientRect();
    if (!box.width) {
      return [];
    }
    const paths = [];
    const rel = (el) => {
      const b = el.getBoundingClientRect();
      return { l: b.left - box.left, r: b.right - box.left, y: b.top - box.top + b.height / 2 };
    };
    const ti = rel(target);
    lines.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    lines.setAttribute("width", box.width);
    lines.setAttribute("height", box.height);
    rows.forEach((row) => {
      const [s, c, k] = [...row.querySelectorAll(".c-node")].map(rel);
      const ctx = row.classList.contains("is-context");
      const seg = (a, b, cls) => {
        const mid = (a.r + b.l) / 2;
        const d = `M${a.r + 8} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${b.l - 8} ${b.y}`;
        const p = svg("path", { d, class: cls });
        lines.append(p);
        paths.push(p);
      };
      seg(s, c, "c-ln");
      seg(c, k, "c-ln");
      seg(k, { l: ti.l, y: ti.y }, ctx ? "c-ln is-ctx" : "c-ln is-strong");
    });
    return paths;
  }

  const ctxCount = r.concepts.filter((c) => !signalled.has(c.id)).length;
  return {
    el: section(
      5,
      "Concept path",
      `${plural(n, "concept")} → ${lower(intent)}`,
      wrap,
      h(
        "p",
        { class: "c-note" },
        "Select a canonical word to open it in the graph.",
        ctxCount ? ` Dashed lines are context; solid lines signal the intent.` : "",
      ),
    ),
    draw,
  };
}

// ------------------------------------------------------------------ 6 intent
function intentSection(r) {
  const i = r.intent;
  return section(
    6,
    "Intent",
    `${pct0(i.confidence)} confidence`,
    h("p", { class: "c-intent" }, lower(i.id)),
    h(
      "div",
      { class: "c-conf" },
      h("div", { class: "meter", role: "img", "aria-label": `Confidence ${conf(i.confidence)}` }, h("i", { style: `width:${i.confidence * 100}%` })),
      h("b", { class: "c-conf-v" }, conf(i.confidence)),
    ),
    i.alternatives.length
      ? h(
          "ul",
          { class: "c-alts", role: "list", "aria-label": "Runners-up" },
          i.alternatives.slice(0, 2).map(([id, p]) =>
            h(
              "li",
              {},
              h("span", {}, lower(id)),
              h("div", { class: "meter", role: "img", "aria-label": `${lower(id)} ${conf(p)}` }, h("i", { style: `width:${Math.max(p * 100, 0.6)}%` })),
              h("span", { class: "c-alt-v" }, conf(p)),
            ),
          ),
        )
      : null,
  );
}

// ------------------------------------------------------------------ 7 route
function routeSection(r) {
  const urgent = r.urgency === "CRITICAL";
  const chosen = ROUTES.find((x) => x.id === r.route);
  const rowH = 64;
  const W = 96;
  const H = rowH * ROUTES.length;
  const fork = svg("svg", { class: "c-fork-svg", viewBox: `0 0 ${W} ${H}`, width: W, height: H, preserveAspectRatio: "none", "aria-hidden": "true" });
  const mid = H / 2;
  ROUTES.forEach((x, k) => {
    const y = rowH * k + rowH / 2;
    const on = x.id === r.route;
    fork.append(
      svg("path", {
        d: `M0 ${mid} L24 ${mid} C56 ${mid} 56 ${y} ${W - 4} ${y}`,
        class: "c-branch" + (on ? " is-on" : "") + (on && x.id === "HUMAN_PRIORITY" ? " is-urgent" : ""),
      }),
    );
  });
  // Chosen branch drawn last so it sits on top.
  const onPath = [...fork.querySelectorAll(".is-on")];
  onPath.forEach((p) => fork.append(p));
  const options = ROUTES.map((x) =>
    h(
      "li",
      {
        class: "c-route" + (x.id === r.route ? " is-on" : "") + (x.id === r.route && x.id === "HUMAN_PRIORITY" ? " is-urgent" : ""),
        "aria-current": x.id === r.route ? "true" : null,
      },
      h("b", { class: "c-route-n" }, x.name),
      h("span", { class: "c-route-d" }, x.desc),
    ),
  );
  return section(
    7,
    "Urgency and route",
    `${words(r.urgency).toLowerCase()} · ${chosen ? chosen.name.toLowerCase() : r.route}`,
    h(
      "div",
      { class: "c-urgency" },
      h("span", { class: "badge", dataset: { urgent: String(urgent) } }, r.urgency),
      h("ul", { class: "c-reasons", role: "list" }, (r.urgency_reasons || []).map((c) => h("li", {}, reasonText(c)))),
    ),
    h("div", { class: "c-fork" }, fork, h("ol", { class: "c-routes", role: "list", "aria-label": "Routes" }, options)),
    h("p", { class: "c-note" }, `Why: ${words(r.route_reason)}.`),
  );
}

// ------------------------------------------------------------------ 8 timing
function timeSection(r) {
  const t = r.timing_ms;
  const keys = TIMING_KEYS.filter(([k]) => typeof t[k] === "number");
  const slowest = keys.reduce((a, b) => (t[b[0]] > t[a[0]] ? b : a), keys[0]);
  const bar = h(
    "div",
    { class: "c-tbar", role: "img", "aria-label": keys.map(([k, n]) => `${n} ${ms(t[k])} ms`).join(", ") },
    keys.map(([k, n], i) => h("i", { class: PATTERNS[i % PATTERNS.length], style: `flex-grow:${t[k]}`, title: `${n} ${ms(t[k])} ms` })),
  );
  const legend = h(
    "ul",
    { class: "c-tkey", role: "list" },
    keys.map(([k, n], i) =>
      h("li", {}, h("i", { class: PATTERNS[i % PATTERNS.length], "aria-hidden": "true" }), h("span", {}, n), h("b", {}, ms(t[k]), " ms")),
    ),
  );
  return section(
    8,
    "Time per stage",
    slowest ? `Slowest: ${slowest[1].toLowerCase()}` : "",
    h("p", { class: "c-total" }, h("span", { class: "num" }, ms(t.total)), h("span", { class: "c-total-u" }, "ms in total")),
    bar,
    legend,
  );
}

// ------------------------------------------------------------------ render
export function renderResult(root, result, tip, actions) {
  const concept = conceptSection(result, actions);
  const sections = [
    maskSection(result),
    langSection(result, tip),
    normSection(result, actions),
    entitySection(result),
    concept.el,
    intentSection(result),
    routeSection(result),
    timeSection(result),
  ];
  clear(root, ...sections);
  return { sections, drawPath: concept.draw };
}
