// Model lane: what the application or LLM receives for one message.
import { h, clear } from "../../lib/dom.js";
import { fixed, isUrgent, words } from "../../lib/view.js";
import { reasonText } from "./live.js";

const VERDICTS = {
  HANDLE: {
    title: "No LLM call",
    line: "Farhang is confident and the intent has a template. Your app runs the action below.",
    calls: 0,
  },
  LLM: {
    title: "LLM gets this payload",
    line: "Too open for a template. The model receives only the compact, masked payload, never the raw message.",
    calls: 1,
  },
  HUMAN_PRIORITY: {
    title: "A person first",
    line: "Money or credentials may be leaving now. The message jumps the queue to a human agent. No LLM call.",
    calls: 0,
  },
};

function scalar(v) {
  if (v === null || v === undefined) {
    return h("span", { class: "kv-none" }, "none");
  }
  if (typeof v === "boolean") {
    return h("span", { class: "kv-mono" }, v ? "yes" : "no");
  }
  if (typeof v === "number") {
    return h("span", { class: "kv-mono" }, Number.isInteger(v) ? String(v) : fixed(v, 3));
  }
  return h("span", { class: "kv-mono" }, String(v));
}

function isPairList(v) {
  return Array.isArray(v) && v.length > 0 && v.every((x) => Array.isArray(x) && x.length === 2 && typeof x[1] === "number");
}

// Key/value view of any JSON value. Arrays of [label, p] become bars.
function valueView(key, v, depth = 0) {
  if (key === "text" && typeof v === "string") {
    return h("p", { class: "kv-text" }, v);
  }
  if (isPairList(v)) {
    return h(
      "ul",
      { class: "kv-bars" },
      v.map(([label, p]) =>
        h(
          "li",
          {},
          h("span", { class: "kv-bl" }, typeof label === "string" ? words(label) : String(label)),
          h("span", { class: "meter", role: "img", "aria-label": `${label} ${fixed(p)}` }, h("i", { style: `width:${Math.max(0, Math.min(1, p)) * 100}%` })),
          h("span", { class: "kv-mono" }, fixed(p)),
        ),
      ),
    );
  }
  if (Array.isArray(v)) {
    if (!v.length) {
      return h("span", { class: "kv-none" }, "none");
    }
    if (v.every((x) => typeof x !== "object" || x === null)) {
      return h("span", { class: "kv-chips" }, v.map((x) => h("span", { class: "kv-chip" }, String(x))));
    }
    return h("div", { class: "kv-list" }, v.map((x, i) => valueView(String(i), x, depth + 1)));
  }
  if (v && typeof v === "object") {
    if (depth > 2) {
      return h("code", { class: "kv-mono" }, JSON.stringify(v));
    }
    return kvTable(v, depth + 1);
  }
  return scalar(v);
}

function kvTable(obj, depth = 0) {
  return h(
    "dl",
    { class: "kv" + (depth ? " kv-nested" : "") },
    Object.entries(obj).map(([k, v]) => h("div", { class: "kv-row" }, h("dt", {}, words(k)), h("dd", {}, valueView(k, v, depth)))),
  );
}

export function renderModel(root, result) {
  const urgent = isUrgent(result);
  const v = VERDICTS[result.route] ?? { title: result.route, line: words(result.route_reason), calls: result.llm_payload ? 1 : 0 };
  const parts = [];

  parts.push(
    h(
      "div",
      { class: "verdict", dataset: { route: result.route, urgent: String(urgent) } },
      h("p", { class: "verdict-route" }, h("span", { class: "verdict-dot", "aria-hidden": "true" }), result.route),
      h("p", { class: "verdict-title" }, v.title),
      h("p", { class: "verdict-line" }, v.line),
    ),
  );

  const masked = result.masked_spans.length;
  parts.push(
    h(
      "dl",
      { class: "facts" },
      h("div", {}, h("dt", {}, "LLM calls"), h("dd", {}, String(v.calls))),
      h("div", {}, h("dt", {}, "Private values masked"), h("dd", {}, String(masked))),
      h("div", {}, h("dt", {}, "Intent"), h("dd", { class: "facts-sm" }, words(result.intent.id))),
    ),
  );

  if (result.action) {
    parts.push(h("section", { class: "mcard" }, h("p", { class: "mcard-k" }, "Template action"), h("p", { class: "mcard-action" }, result.action)));
  }

  if (result.route === "HUMAN_PRIORITY") {
    parts.push(
      h(
        "section",
        { class: "mcard" },
        h("p", { class: "mcard-k" }, "Agent sees why"),
        h("ul", { class: "mcard-list" }, result.urgency_reasons.map((r) => h("li", {}, reasonText(r)))),
      ),
    );
  }

  if (result.llm_payload) {
    parts.push(
      h(
        "section",
        { class: "mcard mcard-payload" },
        h("p", { class: "mcard-k" }, "LLM payload · all the model sees"),
        kvTable(result.llm_payload),
        h("details", { class: "raw" }, h("summary", {}, "Payload as JSON"), h("pre", { class: "json" }, JSON.stringify(result.llm_payload, null, 2))),
      ),
    );
  } else {
    parts.push(h("p", { class: "model-note" }, "No payload is built for an LLM on this route."));
  }

  parts.push(
    h(
      "details",
      { class: "raw raw-full" },
      h("summary", {}, "Full API response"),
      h("pre", { class: "json" }, JSON.stringify(result, null, 2)),
    ),
    h(
      "dl",
      { class: "model-meta" },
      h("div", {}, h("dt", {}, "message"), h("dd", {}, result.message_id)),
      h("div", {}, h("dt", {}, "pack"), h("dd", {}, result.pack_version)),
      h("div", {}, h("dt", {}, "contract"), h("dd", {}, result.contract_version)),
    ),
  );
  clear(root, ...parts);
  return parts;
}
