// "Your model receives": what leaves Farhang for this message, and nothing else.
import { h, clear } from "../../lib/dom.js";
import { VERDICTS, lower, words, conf, pct0, reasonText, entityValue, packName } from "./format.js";
import { maskedNodes } from "./live.js";

function row(k, ...v) {
  return h("div", { class: "c-kv" }, h("dt", {}, k), h("dd", {}, ...v));
}

function payloadView(p) {
  return [
    h(
      "dl",
      { class: "c-payload" },
      row("Text", h("span", { class: "c-payload-text" }, maskedNodes(p.text))),
      row(
        "Intents",
        h(
          "ul",
          { class: "c-pmeters", role: "list" },
          (p.intents || []).map(([id, v]) =>
            h(
              "li",
              {},
              h("span", {}, lower(id)),
              h("div", { class: "meter", role: "img", "aria-label": `${lower(id)} ${conf(v)}` }, h("i", { style: `width:${Math.max(v * 100, 0.6)}%` })),
              h("span", { class: "c-pm-v" }, conf(v)),
            ),
          ),
        ),
      ),
      row("Entities", p.entities && p.entities.length ? p.entities.map((e) => entityValue(e)).join(", ") : "None"),
      row("Concepts", p.concepts && p.concepts.length ? p.concepts.join(", ") : "None"),
      row("Pack", packName(p.pack)),
      row("Instructions", h("span", { class: "mono" }, p.instructions_ref)),
      p.truncated ? row("Note", "Text was truncated to fit the payload.") : null,
    ),
    h(
      "details",
      { class: "c-raw" },
      h("summary", {}, "Raw payload JSON"),
      h("pre", { tabindex: "0" }, JSON.stringify(p, null, 2)),
    ),
  ];
}

export function renderModel(root, r) {
  const v = VERDICTS[r.route] || { title: words(r.route), line: "" };
  let body;
  if (r.route === "LLM" && r.llm_payload) {
    body = payloadView(r.llm_payload);
  } else if (r.route === "HUMAN_PRIORITY") {
    body = [
      h(
        "div",
        { class: "c-human" },
        h("span", { class: "badge", dataset: { urgent: String(r.urgency === "CRITICAL") } }, r.urgency),
        h("ul", { class: "c-reasons", role: "list" }, (r.urgency_reasons || []).map((c) => h("li", {}, reasonText(c)))),
      ),
    ];
  } else {
    body = [h("div", { class: "c-action" }, h("p", { class: "c-action-k" }, "Template action"), h("p", { class: "c-action-t" }, r.action || "No action text returned."))];
  }
  const facts = h(
    "dl",
    { class: "c-facts" },
    h("div", {}, h("dt", {}, "LLM calls"), h("dd", { class: "num" }, r.llm_payload ? "1" : "0")),
    h("div", {}, h("dt", {}, "private values masked"), h("dd", { class: "num" }, String(r.masked_spans.length))),
    h("div", {}, h("dt", {}, "intent confidence"), h("dd", { class: "num" }, pct0(r.intent.confidence))),
  );
  const parts = [
    h("p", { class: "c-verdict" }, v.title),
    h("p", { class: "c-verdict-line" }, v.line),
    h("div", { class: "c-model-body" }, body),
    facts,
    h("p", { class: "c-meta" }, `Message ${r.message_id.slice(0, 8)} · contract ${r.contract_version} · ${r.pack_version}`),
  ];
  clear(root, ...parts);
  return parts;
}
