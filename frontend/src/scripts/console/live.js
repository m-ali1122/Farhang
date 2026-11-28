// Renders one /v1/understand response as the 8 UC-05 sections.
// Each section returns { el, play } where play() runs its own detail motion.
import { gsap } from "gsap";
import { h, clear } from "../../lib/dom.js";
import { maskedRuns, changedTokens, fixed, isUrgent, words, lidCounts } from "../../lib/view.js";

export const TITLES = [
  "Masked text",
  "Language of each word",
  "Normalised forms",
  "Entities",
  "Concept path",
  "Intent",
  "Urgency and route",
  "Time per stage",
];

const SVG = "http://www.w3.org/2000/svg";

// gsap.from that quietly skips empty selections.
function gfrom(targets, vars) {
  if (!targets || (targets.length !== undefined && !targets.length)) {
    return null;
  }
  return gsap.from(targets, vars);
}

const LID_NAMES = {
  UR: "Roman Urdu or Hindi",
  EN: "English",
  OTH: "Other: names, numbers, placeholders",
};

const METHOD_NAMES = {
  lookup: "graph lookup",
  lower: "lower-cased",
  slang: "slang list",
  passthrough: "kept as is",
  unknown_variant: "not in the graph yet",
  phonetic: "phonetic key",
  cluster: "nearest cluster",
};

function methodName(m) {
  return METHOD_NAMES[m] ?? words(m ?? "");
}

function svg(tag, attrs = {}) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function section(i, summary, ...body) {
  const num = String(i + 1).padStart(2, "0");
  return h(
    "section",
    { class: "ps", id: `ps-${i}`, dataset: { i: String(i) }, "aria-labelledby": `ps-${i}-t` },
    h(
      "header",
      { class: "ps-head" },
      h("span", { class: "ps-n", "aria-hidden": "true" }, num),
      h("h3", { class: "ps-title", id: `ps-${i}-t` }, TITLES[i]),
      summary ? h("p", { class: "ps-sum" }, summary) : null,
    ),
    h("div", { class: "ps-body" }, ...body),
  );
}

function plural(n, one, many = one + "s") {
  return `${n} ${n === 1 ? one : many}`;
}

function bar(value, label) {
  const width = Math.max(0, Math.min(1, value)) * 100;
  return h("span", { class: "meter", role: "img", "aria-label": label }, h("i", { style: `width:${width}%`, dataset: { w: String(width) } }));
}

// ---------------------------------------------------------------- tooltip
export function createTip(el) {
  let current = null;
  return {
    show(target, tok) {
      current = target;
      const rows = [
        ["Language", `${tok.lid}${tok.p !== undefined ? ` · ${(tok.p * 100).toFixed(1)}%` : ""}`],
        ["Tagger", tok.src],
        ["Canonical", tok.norm],
        ["Method", methodName(tok.method)],
        ["Cluster", tok.cluster],
        ["Score", tok.score !== undefined ? fixed(tok.score) : undefined],
      ].filter(([, v]) => v !== undefined && v !== null && v !== "");
      clear(
        el,
        h("p", { class: "tip-head" }, tok.t),
        h("dl", {}, rows.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, String(v))))),
      );
      el.hidden = false;
      const r = target.getBoundingClientRect();
      const w = el.offsetWidth;
      const hgt = el.offsetHeight;
      let top = r.bottom + 8;
      if (top + hgt > window.innerHeight - 8) {
        top = r.top - hgt - 8;
      }
      const left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
      el.style.top = top + window.scrollY + "px";
      el.style.left = left + window.scrollX + "px";
    },
    hide(target) {
      if (!target || target === current) {
        el.hidden = true;
        current = null;
      }
    },
  };
}

// ---------------------------------------------------------------- 1 masked
function lockIcon() {
  const s = svg("svg", { viewBox: "0 0 12 14", width: 10, height: 12, "aria-hidden": "true", class: "lock" });
  s.append(
    svg("rect", { x: 1, y: 6, width: 10, height: 7.2, rx: 1.4, fill: "currentColor" }),
    svg("path", { d: "M3.4 6V4.2a2.6 2.6 0 0 1 5.2 0V6", fill: "none", stroke: "currentColor", "stroke-width": 1.5 }),
  );
  return s;
}

function maskChip(run, len) {
  return h(
    "span",
    { class: "mask-chip", role: "img", "aria-label": `${run.type} masked as ${run.mask}` },
    lockIcon(),
    h("span", { class: "mask-dots", "aria-hidden": "true" }, "•".repeat(Math.min(16, Math.max(3, len)))),
    h("span", { class: "mask-ph", "aria-hidden": "true" }, run.mask),
  );
}

function maskedSection(result, text) {
  const spans = result.masked_spans;
  const lens = new Map(spans.map((m) => [m.placeholder, m.span[1] - m.span[0]]));
  const runs = maskedRuns(text, spans);
  const quote = h("p", { class: "quote" }, runs.map((run) => (run.mask ? maskChip(run, lens.get(run.mask)) : run.text)));
  const ledger = spans.length
    ? h(
        "ul",
        { class: "ledger" },
        spans.map((m) =>
          h(
            "li",
            {},
            h("span", { class: "ledger-type" }, m.type),
            h("span", { class: "muted" }, `${m.span[1] - m.span[0]} characters replaced`),
            h("span", { class: "ledger-arrow", "aria-hidden": "true" }, "→"),
            h("code", {}, m.placeholder),
          ),
        ),
      )
    : h("p", { class: "note" }, "No CNIC, phone, card or account numbers found. The text passes on unchanged.");
  const el = section(0, spans.length ? `${plural(spans.length, "private value")} masked` : "Nothing private found", quote, ledger);
  const play = (reduced) => {
    if (reduced) {
      return;
    }
    const chips = el.querySelectorAll(".mask-chip");
    chips.forEach((chip, k) => {
      const dots = chip.querySelector(".mask-dots");
      const ph = chip.querySelector(".mask-ph");
      const tl = gsap.timeline({ delay: 0.25 + k * 0.2 });
      tl.set(ph, { display: "none" })
        .set(dots, { display: "inline-block" })
        .to(dots, { letterSpacing: "-0.4em", opacity: 0.3, duration: 0.5, ease: "power2.in" })
        .set(dots, { display: "none" })
        .set(ph, { display: "inline" })
        .from(ph, { opacity: 0, scale: 0.7, duration: 0.45, ease: "back.out(2)" });
    });
  };
  return { el, play };
}

// ---------------------------------------------------------------- 2 LID
function tokenChip(tok, tip) {
  const showNorm = tok.lid !== "OTH" && tok.norm !== tok.t;
  const el = h(
    "span",
    {
      class: "tok",
      tabindex: "0",
      dataset: { lid: tok.lid, method: tok.method },
      "aria-label": `${tok.t}, ${tok.lid}${showNorm ? `, becomes ${tok.norm}` : ""}${tok.method === "unknown_variant" ? ", unknown spelling" : ""}`,
    },
    h("sup", { "aria-hidden": "true" }, tok.lid),
    h("span", { class: "tok-t", "aria-hidden": "true" }, tok.t),
    showNorm ? h("span", { class: "tok-norm", "aria-hidden": "true" }, "→ ", tok.norm) : null,
  );
  const show = () => tip.show(el, tok);
  const hide = () => tip.hide(el);
  el.addEventListener("mouseenter", show);
  el.addEventListener("focus", show);
  el.addEventListener("mouseleave", hide);
  el.addEventListener("blur", hide);
  return el;
}

function lidSection(result, tip) {
  const counts = lidCounts(result.tokens);
  const total = result.tokens.length;
  const codes = Object.keys(counts).filter((k) => counts[k] > 0);
  const comp = h(
    "div",
    { class: "lid-comp", role: "img", "aria-label": codes.map((c) => `${counts[c]} ${c}`).join(", ") },
    codes.map((c) => h("span", { class: "lid-seg", dataset: { lid: c }, style: `flex-grow:${counts[c]}` }, h("span", {}, `${c} ${counts[c]}`))),
  );
  const legend = h(
    "ul",
    { class: "lid-legend" },
    codes.map((c) => h("li", {}, h("span", { class: "lid-key", dataset: { lid: c }, "aria-hidden": "true" }), h("b", {}, c), " ", LID_NAMES[c] ?? c)),
  );
  const row = h("div", { class: "tok-row" }, result.tokens.map((t) => tokenChip(t, tip)));
  const el = section(
    1,
    `${plural(total, "word")} · ${codes.map((c) => `${counts[c]} ${c}`).join(" · ")}`,
    comp,
    legend,
    row,
    h("p", { class: "note" }, "Hover or focus a word for its tagger details. Shape carries the language: filled, outlined, dashed."),
  );
  const play = (reduced) => {
    if (reduced) {
      return;
    }
    gfrom(el.querySelectorAll(".lid-seg"), { flexGrow: 0.0001, duration: 0.8, ease: "expo.out", stagger: 0.06 });
    gfrom(el.querySelectorAll(".tok"), { autoAlpha: 0, y: 8, duration: 0.5, ease: "power3.out", stagger: 0.025 });
  };
  return { el, play };
}

// ---------------------------------------------------------------- 3 normalised
function normSection(result, actions) {
  const changed = changedTokens(result.tokens);
  const unknown = changed.filter((t) => t.method === "unknown_variant");
  const respelled = changed.filter((t) => t.method !== "unknown_variant");
  const changedIdx = new Set(changed.map((t) => t.i));
  const sentence = h(
    "p",
    { class: "norm-line" },
    result.tokens.map((t, k) => [
      k ? " " : "",
      changedIdx.has(t.i)
        ? h("span", { class: t.method === "unknown_variant" ? "is-unknown" : "is-changed" }, t.norm)
        : t.norm,
    ]),
  );
  const pair = (t) => {
    const known = t.method !== "unknown_variant";
    const target = h("b", { class: "pair-to", dataset: { from: t.t, to: t.norm } }, t.norm);
    return h(
      "li",
      { class: "pair" + (known ? "" : " is-unknown") },
      h("span", { class: "pair-from" }, t.t),
      h("span", { class: "pair-arrow", "aria-hidden": "true" }, known ? "→" : "?"),
      known ? target : h("span", { class: "pair-to unknown-word" }, t.t),
      h("span", { class: "pair-how" }, methodName(t.method)),
      h(
        "span",
        { class: "pair-act" },
        t.cluster || !known
          ? h("button", { type: "button", class: "btn btn-line btn-sm", onclick: () => actions.graph(t.t) }, "Graph")
          : null,
        known ? null : h("button", { type: "button", class: "btn btn-ink btn-sm", onclick: () => actions.review(result) }, "Send to review"),
      ),
    );
  };
  const body = [];
  body.push(sentence);
  if (respelled.length || unknown.length) {
    body.push(h("ul", { class: "pairs" }, [...respelled, ...unknown].map(pair)));
  } else {
    body.push(h("p", { class: "note" }, "Every word was already in its canonical form."));
  }
  if (unknown.length) {
    body.push(
      h("p", { class: "note" }, "Dotted words are spellings the graph has not seen. One review correction teaches it, with no retraining."),
    );
  }
  const summary = [respelled.length ? `${respelled.length} respelled` : "none respelled", unknown.length ? `${unknown.length} unknown` : null]
    .filter(Boolean)
    .join(" · ");
  const el = section(2, summary, ...body);
  const play = (reduced) => {
    if (reduced) {
      return;
    }
    el.querySelectorAll(".pair-to[data-to]").forEach((b, k) => {
      b.textContent = b.dataset.from;
      gsap.to(b, {
        delay: 0.2 + k * 0.15,
        duration: 0.9,
        scrambleText: { text: b.dataset.to, chars: "lowercase", speed: 0.6, revealDelay: 0.2 },
        ease: "none",
      });
    });
    gfrom(el.querySelectorAll(".pair"), { autoAlpha: 0, x: -10, duration: 0.5, ease: "power3.out", stagger: 0.07 });
  };
  return { el, play };
}

// ---------------------------------------------------------------- 4 entities
function entityValue(e) {
  if (e.id) {
    const [, rest] = e.id.includes(":") ? e.id.split(/:(.+)/) : [null, e.id];
    return rest ?? e.id;
  }
  if (typeof e.value === "number") {
    return `${e.currency ? e.currency + " " : ""}${e.value.toLocaleString("en-US")}`;
  }
  return `${e.value ?? ""} ${e.currency ?? ""}`.trim();
}

function entitySection(result) {
  const ents = result.entities;
  if (!ents.length) {
    return { el: section(3, "None found", h("p", { class: "note" }, "No amounts, wallets, banks or dates in this message.")), play() {} };
  }
  const cards = ents.map((e) =>
    h(
      "li",
      { class: "ent" },
      h("span", { class: "ent-type" }, e.type),
      h("span", { class: "ent-value" }, entityValue(e)),
      h("span", { class: "ent-from" }, "from ", h("q", {}, e.surface), ` · ${e.method}${e.id ? ` · ${e.id}` : ""}`),
    ),
  );
  const el = section(3, plural(ents.length, "entity", "entities"), h("ul", { class: "ents" }, cards));
  const play = (reduced) => !reduced && gfrom(el.querySelectorAll(".ent"), { autoAlpha: 0, y: 12, duration: 0.6, ease: "expo.out", stagger: 0.08 });
  return { el, play };
}

// ---------------------------------------------------------------- 5 concept path
function buildPath(result) {
  const ex = result.explanation || [];
  const toks = result.tokens;
  const phrases = new Map();
  for (const c of result.concepts) {
    const key = c.phrase;
    if (!phrases.has(key)) {
      const surface = (c.tokens || []).map((i) => toks.find((t) => t.i === i)?.t ?? "").join(" ").trim() || key;
      phrases.set(key, { phrase: key, surface, concepts: [] });
    }
    phrases.get(key).concepts.push(c.id);
  }
  const conceptIds = result.concepts.map((c) => c.id);
  const signals = ex.filter((e) => e[2] === "SIGNALS");
  const intents = new Map();
  for (const [set, intent, , weight] of signals) {
    if (!intents.has(intent)) {
      intents.set(intent, { id: intent, sets: [] });
    }
    intents.get(intent).sets.push({ members: String(set).split("+"), weight });
  }
  if (!intents.size && result.intent) {
    intents.set(result.intent.id, { id: result.intent.id, sets: [{ members: conceptIds, weight: null }] });
  }
  const variants = ex.filter((e) => e[2] === "VARIANT_OF");
  const exact = variants.filter((e) => e[0] === e[1]).length;
  return { phrases: [...phrases.values()], conceptIds, intents: [...intents.values()], exact };
}

function pathSection(result) {
  const p = buildPath(result);
  if (!p.conceptIds.length) {
    const msg = result.explanation ? "No concept phrases matched, so the intent comes from the classifier alone." : "The API returned no explanation for this request.";
    return { el: section(4, "No concepts", h("p", { class: "note" }, msg)), play() {} };
  }
  const node = (kind, key, label, extra = {}) =>
    h("span", { class: `pn pn-${kind}` + (extra.cls ? " " + extra.cls : ""), tabindex: "0", dataset: { kind, key } }, label);
  const col = (title, nodes) => h("div", { class: "pcol" }, h("p", { class: "pcol-k" }, title), h("div", { class: "pcol-nodes" }, nodes));
  const surf = p.phrases.map((ph) => node("s", ph.phrase, ph.surface, { cls: ph.surface !== ph.phrase ? "is-changed" : "" }));
  const canon = p.phrases.map((ph) => node("c", ph.phrase, ph.phrase));
  const concepts = p.conceptIds.map((id) => node("k", id, id.replaceAll("_", "_\u200B")));
  const intents = p.intents.map((it) => node("i", it.id, words(it.id), { cls: it.id === result.intent.id ? "is-chosen" : "" }));

  // Edges between node keys: [fromKind, fromKey, toKind, toKey].
  const edges = [];
  for (const ph of p.phrases) {
    edges.push(["s", ph.phrase, "c", ph.phrase]);
    for (const id of ph.concepts) {
      edges.push(["c", ph.phrase, "k", id]);
    }
  }
  for (const it of p.intents) {
    for (const set of it.sets) {
      for (const m of set.members) {
        if (p.conceptIds.includes(m) && !edges.some((e) => e[1] === m && e[3] === it.id)) {
          edges.push(["k", m, "i", it.id]);
        }
      }
    }
  }

  const stage = h(
    "div",
    { class: "path" },
    col("Surface", surf),
    col("Canonical", canon),
    col("Concept", concepts),
    col("Intent", intents),
  );
  const lines = svg("svg", { class: "path-lines", "aria-hidden": "true" });
  stage.prepend(lines);

  const sets = p.intents.flatMap((it) =>
    it.sets.map((s) =>
      h("li", {}, h("span", { class: "sig-set" }, s.members.join(" + ")), h("span", { "aria-hidden": "true" }, " → "), h("b", {}, words(it.id))),
    ),
  );
  const el = section(
    4,
    `${plural(p.conceptIds.length, "concept")} → ${words(result.intent.id)}`,
    stage,
    h("div", { class: "path-foot" }, h("p", { class: "pcol-k" }, "Signals"), h("ul", { class: "sig-list" }, sets)),
    p.exact ? h("p", { class: "note" }, `${plural(p.exact, "other word")} matched the graph in canonical form already.`) : null,
  );

  const find = (kind, key) => stage.querySelector(`.pn[data-kind="${kind}"][data-key="${CSS.escape(key)}"]`);
  let paths = [];
  function draw() {
    clear(lines);
    paths = [];
    const box = stage.getBoundingClientRect();
    if (getComputedStyle(lines).display === "none" || box.width < 10) {
      return;
    }
    lines.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    lines.setAttribute("width", box.width);
    lines.setAttribute("height", box.height);
    for (const [fk, fkey, tk, tkey] of edges) {
      const a = find(fk, fkey);
      const b = find(tk, tkey);
      if (!a || !b) {
        continue;
      }
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const x1 = ra.right - box.left + 2;
      const y1 = ra.top + ra.height / 2 - box.top;
      const x2 = rb.left - box.left - 2;
      const y2 = rb.top + rb.height / 2 - box.top;
      const mx = (x1 + x2) / 2;
      const path = svg("path", { d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}` });
      path.dataset.a = `${fk}:${fkey}`;
      path.dataset.b = `${tk}:${tkey}`;
      if (tk === "i" && tkey === result.intent.id) {
        path.classList.add("is-chosen");
      }
      lines.append(path);
      paths.push(path);
    }
  }

  // Hover or focus a node: light up every edge chain that touches it.
  function linked(kind, key) {
    const on = new Set([`${kind}:${key}`]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const [fk, fkey, tk, tkey] of edges) {
        const a = `${fk}:${fkey}`;
        const b = `${tk}:${tkey}`;
        if (on.has(a) && !on.has(b) && rank(tk) > rank(kind)) {
          on.add(b);
          grew = true;
        }
        if (on.has(b) && !on.has(a) && rank(fk) < rank(kind)) {
          on.add(a);
          grew = true;
        }
      }
    }
    return on;
  }
  function rank(k) {
    return "scki".indexOf(k);
  }
  function highlight(target) {
    const on = target ? linked(target.dataset.kind, target.dataset.key) : null;
    stage.classList.toggle("is-focus", Boolean(on));
    stage.querySelectorAll(".pn").forEach((n) => n.classList.toggle("is-lit", Boolean(on && on.has(`${n.dataset.kind}:${n.dataset.key}`))));
    paths.forEach((pth) => pth.classList.toggle("is-lit", Boolean(on && on.has(pth.dataset.a) && on.has(pth.dataset.b))));
  }
  stage.addEventListener("mouseover", (e) => {
    const n = e.target.closest(".pn");
    highlight(n);
  });
  stage.addEventListener("mouseleave", () => highlight(null));
  stage.addEventListener("focusin", (e) => highlight(e.target.closest(".pn")));
  stage.addEventListener("focusout", () => highlight(null));

  const ro = new ResizeObserver(() => draw());
  ro.observe(stage);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(draw);
  }
  el.destroy = () => ro.disconnect();

  const play = (reduced) => {
    draw();
    if (reduced) {
      return;
    }
    const cols = stage.querySelectorAll(".pcol");
    const tl = gsap.timeline();
    cols.forEach((c, k) => {
      tl.from(c.querySelectorAll(".pn"), { autoAlpha: 0, x: -10, duration: 0.45, ease: "power3.out", stagger: 0.05 }, k * 0.35);
      const group = paths.filter((pth) => rank(pth.dataset.a[0]) === k);
      if (group.length) {
        tl.from(group, { drawSVG: "0%", duration: 0.5, ease: "power2.inOut", stagger: 0.04 }, k * 0.35 + 0.25);
      }
    });
  };
  return { el, play };
}

// ---------------------------------------------------------------- 6 intent
function intentSection(result) {
  const conf = result.intent.confidence;
  const alts = result.intent.alternatives.map(([id, pr]) =>
    h("li", {}, h("span", { class: "alt-name" }, words(id)), bar(pr, `${words(id)} ${fixed(pr)}`), h("span", { class: "alt-p" }, fixed(pr))),
  );
  const num = h("span", { class: "conf-num", dataset: { v: String(conf) } }, fixed(conf));
  const el = section(
    5,
    `confidence ${fixed(conf)}`,
    h("p", { class: "intent-name" }, words(result.intent.id)),
    h("p", { class: "intent-id" }, result.intent.id),
    h("div", { class: "conf" }, h("span", { class: "conf-k" }, "Confidence"), bar(conf, `confidence ${fixed(conf)}`), num),
    alts.length ? h("div", { class: "alts" }, h("p", { class: "pcol-k" }, "Runners-up"), h("ul", {}, alts)) : null,
  );
  const play = (reduced) => {
    if (reduced) {
      return;
    }
    el.querySelectorAll(".meter > i").forEach((i, k) => gfrom(i, { width: 0, duration: 1.1, delay: k * 0.08, ease: "expo.out" }));
    const o = { v: 0 };
    gsap.to(o, { v: conf, duration: 1.1, ease: "expo.out", onUpdate: () => (num.textContent = fixed(o.v)) });
  };
  return { el, play };
}

// ---------------------------------------------------------------- 7 urgency + route
const ROUTES = [
  { id: "HANDLE", name: "Handle", line: "Template, no LLM" },
  { id: "LLM", name: "LLM", line: "Compact payload only" },
  { id: "HUMAN_PRIORITY", name: "Human priority", line: "A person first" },
];

export function reasonText(r) {
  const [kind, rest] = String(r).includes(":") ? String(r).split(/:(.+)/) : [null, r];
  return kind ? `${words(kind)}: ${rest.split("+").join(" + ")}` : words(rest);
}

function routeSection(result) {
  const critical = result.urgency === "CRITICAL";
  const urgent = isUrgent(result);
  const fork = svg("svg", { class: "fork", viewBox: "0 0 300 40", preserveAspectRatio: "none", "aria-hidden": "true" });
  ROUTES.forEach((r, k) => {
    const x = 50 + k * 100;
    const chosen = r.id === result.route;
    const path = svg("path", { d: `M150,0 C150,24 ${x},14 ${x},40`, class: chosen ? "is-chosen" : "", "vector-effect": "non-scaling-stroke" });
    if (chosen && urgent) {
      path.classList.add("is-urgent");
    }
    fork.append(path);
  });
  const cards = h(
    "ol",
    { class: "routes" },
    ROUTES.map((r) => {
      const chosen = r.id === result.route;
      return h(
        "li",
        { class: "route" + (chosen ? " is-chosen" : ""), dataset: { urgent: String(chosen && urgent) }, "aria-current": chosen ? "true" : null },
        h("span", { class: "route-id" }, r.id),
        h("span", { class: "route-line" }, r.line),
        chosen ? h("span", { class: "route-pick" }, "chosen") : null,
      );
    }),
  );
  const el = section(
    6,
    `${result.urgency} · ${result.route}`,
    h(
      "div",
      { class: "urgency" },
      h("p", { class: "pcol-k" }, "Urgency"),
      h("span", { class: "badge urg", dataset: { urgent: String(critical) } }, result.urgency),
      h("ul", { class: "reasons" }, result.urgency_reasons.map((r) => h("li", {}, reasonText(r)))),
    ),
    h("div", { class: "route-wrap" }, h("p", { class: "pcol-k" }, "Route"), fork, cards),
    h("p", { class: "route-reason" }, "Reason: ", h("b", {}, words(result.route_reason))),
    result.review_flags.length
      ? h("p", { class: "flags" }, h("span", { class: "pcol-k" }, "Review flags"), result.review_flags.map((f) => h("span", { class: "flag" }, words(f))))
      : null,
  );
  const play = (reduced) => {
    if (reduced) {
      return;
    }
    gfrom(fork.querySelectorAll("path"), { drawSVG: "0%", duration: 0.7, ease: "power2.inOut", stagger: 0.08 });
    gfrom(el.querySelectorAll(".route"), { autoAlpha: 0, y: 10, duration: 0.5, ease: "power3.out", stagger: 0.08, delay: 0.3 });
    gfrom(el.querySelector(".urg"), { scale: 0.8, autoAlpha: 0, duration: 0.5, ease: "back.out(2)" });
  };
  return { el, play };
}

// ---------------------------------------------------------------- 8 timing
function timingSection(result) {
  const entries = Object.entries(result.timing_ms).filter(([k]) => k !== "total");
  const sum = entries.reduce((s, [, v]) => s + v, 0);
  const total = result.timing_ms.total || sum;
  const ms = (v) => (v < 0.1 ? v.toFixed(3) : v.toFixed(2));
  const stack = h(
    "div",
    { class: "stack", role: "img", "aria-label": `Total ${ms(total)} milliseconds across ${entries.length} stages` },
    entries.map(([k, v], i) => h("i", { style: `flex-grow:${Math.max(v, 0.0001)}`, dataset: { k, n: String(i % 4) }, title: `${k} ${ms(v)} ms` })),
  );
  const max = Math.max(...entries.map(([, v]) => v), 0.0001);
  const legend = h(
    "ul",
    { class: "stack-legend" },
    entries.map(([k, v], i) =>
      h(
        "li",
        { dataset: { k } },
        h("span", { class: "sw", dataset: { n: String(i % 4) }, "aria-hidden": "true" }),
        h("span", { class: "sl-k" }, words(k)),
        h("span", { class: "sl-bar", "aria-hidden": "true" }, h("i", { style: `width:${(v / max) * 100}%` })),
        h("span", { class: "sl-v" }, `${ms(v)} ms`),
        h("span", { class: "sl-p" }, `${((v / sum) * 100).toFixed(0)}%`),
      ),
    ),
  );
  const big = h("p", { class: "total" }, h("span", { class: "total-n" }, ms(total)), h("span", { class: "total-u" }, " ms end to end"));
  const el = section(7, `${ms(total)} ms total`, big, stack, legend, h("p", { class: "note" }, `${result.pack_version} · on the API's CPU, network not included`));
  // Hovering a legend row points at its segment.
  legend.addEventListener("mouseover", (e) => {
    const li = e.target.closest("li");
    stack.querySelectorAll("i").forEach((i) => i.classList.toggle("is-lit", Boolean(li) && i.dataset.k === li.dataset.k));
  });
  legend.addEventListener("mouseleave", () => stack.querySelectorAll("i").forEach((i) => i.classList.remove("is-lit")));
  const play = (reduced) => {
    if (reduced) {
      return;
    }
    gfrom(stack.querySelectorAll("i"), { scaleX: 0, transformOrigin: "0 50%", duration: 0.6, ease: "expo.out", stagger: 0.05 });
    gfrom(legend.querySelectorAll(".sl-bar i"), { width: 0, duration: 0.8, ease: "expo.out", stagger: 0.04 });
  };
  return { el, play };
}

export function renderResult(root, result, text, tip, actions) {
  root.querySelectorAll(".ps").forEach((s) => s.destroy && s.destroy());
  const parts = [
    maskedSection(result, text),
    lidSection(result, tip),
    normSection(result, actions),
    entitySection(result),
    pathSection(result),
    intentSection(result),
    routeSection(result),
    timingSection(result),
  ];
  clear(root, ...parts.map((p) => p.el));
  return parts;
}
