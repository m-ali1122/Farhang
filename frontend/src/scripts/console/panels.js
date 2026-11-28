// Packs, Benchmark, Insights & Review.
import { gsap } from "gsap";
import { h, clear } from "../../lib/dom.js";
import { samples, intents } from "../../lib/api.js";
import { packName, lower, words, conf, pct0 } from "./format.js";
import { maskedNodes } from "./live.js";

function errorNote(error) {
  const id = error.requestId ? ` Request ${error.requestId}.` : "";
  return h("p", { class: "c-error", role: "alert" }, error.detail || String(error), id);
}

function loading(text) {
  return h("p", { class: "c-loading" }, text);
}

function enter(nodes, reduced) {
  if (reduced || !nodes.length) {
    return;
  }
  gsap.from(nodes, { autoAlpha: 0, y: 16, duration: 0.7, ease: "expo.out", stagger: 0.06, clearProps: "transform,opacity,visibility" });
}

function fig(value, caption) {
  return h("div", { class: "stat c-stat" }, h("dt", {}, caption), h("dd", { class: "num" }, value));
}

// ------------------------------------------------------------------ packs
export async function renderPacks(root, client, active, onPick, reduced) {
  if (!root.children.length) {
    clear(root, loading("Loading packs…"));
  }
  try {
    const { packs } = await client.packs();
    packs.sort((a, b) => (a.id.startsWith("ur") ? -1 : b.id.startsWith("ur") ? 1 : 0));
    const cards = packs.map((p) => {
      const on = p.id === active;
      return h(
        "article",
        { class: "c-pack" + (on ? " is-on" : ""), "aria-label": `${packName(p.id)} pack` },
        h(
          "div",
          { class: "c-pack-top" },
          h("div", {}, h("h2", { class: "h3" }, packName(p.id)), h("p", { class: "c-pack-id" }, `${p.id}@${p.version}`)),
          on
            ? h("p", { class: "c-pack-on" }, h("span", { class: "c-dot", "aria-hidden": "true" }), "In use")
            : h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: () => onPick(p.id) }, "Use this pack"),
        ),
        h(
          "dl",
          { class: "c-pack-figs" },
          fig(Number(p.n_surfaces).toLocaleString("en-US"), "spellings"),
          fig(Number(p.n_canonicals).toLocaleString("en-US"), "canonical words"),
          fig(Number(p.intent_labels).toLocaleString("en-US"), "intent labels"),
        ),
      );
    });
    const first = !root.querySelector(".c-pack");
    clear(root, ...cards);
    if (first) {
      enter(cards, reduced);
    }
    return packs;
  } catch (error) {
    clear(root, errorNote(error));
    return [];
  }
}

// The two recorded "money left, never arrived" messages, one per pack.
export async function renderCompare(root, client, reduced) {
  const pair = [samples.find((s) => s.id === "transfer"), samples.find((s) => s.id === "hinglish")].filter(Boolean);
  if (pair.length < 2) {
    return;
  }
  if (!root.children.length) {
    clear(root, loading("Running both messages…"));
  }
  try {
    const results = [];
    for (const s of pair) {
      results.push(await client.understand(s.text, s.pack));
    }
    const sets = results.map((r) => r.concepts.map((c) => c.id));
    const shared = sets[0].filter((id) => sets[1].includes(id));
    const col = (r, i) =>
      h(
        "article",
        { class: "c-cmp" },
        h("p", { class: "c-cmp-pack" }, packName(pair[i].pack)),
        h("p", { class: "c-cmp-msg" }, maskedNodes(r.masked_text)),
        h(
          "ul",
          { class: "c-cmp-concepts", role: "list", "aria-label": "Concepts" },
          r.concepts.map((c) =>
            shared.includes(c.id)
              ? h("li", { class: "is-shared" }, h("span", {}, c.id), h("span", { class: "c-cmp-tag" }, "shared"))
              : h("li", {}, h("span", {}, c.id)),
          ),
        ),
        h("p", { class: "c-cmp-out" }, h("span", { "aria-hidden": "true" }, "→ "), lower(r.intent.id), h("span", { class: "c-cmp-conf" }, conf(r.intent.confidence))),
      );
    const same = results[0].intent.id === results[1].intent.id;
    const cols = [col(results[0], 0), col(results[1], 1)];
    clear(
      root,
      h("div", { class: "c-cmp-cols" }, cols),
      h(
        "p",
        { class: "c-cmp-foot" },
        same
          ? `${shared.length} shared concepts. Different words, the same intent: ${lower(results[0].intent.id)}.`
          : "The two messages resolve to different intents.",
      ),
    );
    enter(cols, reduced);
  } catch (error) {
    clear(root, errorNote(error));
  }
}

// ------------------------------------------------------------------ benchmark
function genericTable(rows) {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return h(
    "div",
    { class: "c-table-wrap", tabindex: "0", role: "region", "aria-label": "Results table" },
    h(
      "table",
      { class: "c-table" },
      h("thead", {}, h("tr", {}, keys.map((k) => h("th", { scope: "col" }, words(k))))),
      h(
        "tbody",
        {},
        rows.map((r) =>
          h(
            "tr",
            {},
            keys.map((k) => {
              const v = r[k];
              const text = v === null || v === undefined ? "n/a" : typeof v === "object" ? JSON.stringify(v) : String(v);
              return h("td", {}, text);
            }),
          ),
        ),
      ),
    ),
  );
}

export async function renderBenchmark(root, client, reduced) {
  clear(root, loading("Loading results…"));
  try {
    const body = await client.benchmark();
    const tables = Object.keys(body).filter((k) => Array.isArray(body[k]) && body[k].length && body[k].every((r) => r && typeof r === "object" && !Array.isArray(r)));
    clear(
      root,
      h("header", { class: "c-page-head" }, h("h1", { class: "h2" }, "Benchmark results"), h("p", { class: "lede" }, "As written by the referee to results/scores.json.")),
      ...tables.flatMap((k) => [h("h2", { class: "h3 c-table-title" }, words(k)), genericTable(body[k])]),
      h("details", { class: "c-raw c-raw-paper" }, h("summary", {}, "scores.json as returned"), h("pre", { tabindex: "0" }, JSON.stringify(body, null, 2))),
    );
  } catch (error) {
    if (error.status === 404) {
      const steps = [
        ["Freeze", "The human-written test set is hashed and frozen."],
        ["Run", "Farhang and the LLM baseline answer every item."],
        ["Score", "The referee scores both and writes results/scores.json."],
      ];
      const parts = [
        h("h1", { class: "h2" }, "No results yet: run the referee."),
        h("p", { class: "lede" }, "This page fills in from the referee's file. It never shows typed-in or placeholder numbers."),
        h("pre", { class: "c-cmd" }, h("span", { class: "c-cmd-p", "aria-hidden": "true" }, "$ "), "python benchmark/referee.py"),
        h(
          "ol",
          { class: "c-steps", role: "list" },
          steps.map(([k, v], i) => h("li", {}, h("span", { class: "c-step-n", "aria-hidden": "true" }, String(i + 1)), h("b", {}, k), h("span", {}, v))),
        ),
      ];
      clear(root, h("div", { class: "c-empty" }, parts));
      enter(parts, reduced);
      return;
    }
    clear(root, errorNote(error));
  }
}

// ------------------------------------------------------------------ insights
function pairOf(x) {
  if (Array.isArray(x)) {
    return [String(x[0]), x[1]];
  }
  if (x && typeof x === "object") {
    const name = x.intent ?? x.concept ?? x.surface ?? x.text ?? x.id ?? x.name ?? Object.values(x)[0];
    const n = x.count ?? x.n ?? x.share ?? x.delta ?? x.freq ?? null;
    return [String(name), n];
  }
  return [String(x), null];
}

export async function renderInsights(root, client, pack, reduced) {
  clear(root, loading("Loading insights…"));
  try {
    const data = await client.insights(pack);
    const empty = !(data.hourly || []).length && !(data.top_intents || []).length && !(data.new_spellings || []).length;
    if (empty) {
      clear(
        root,
        h(
          "div",
          { class: "c-quiet" },
          h("p", { class: "c-quiet-t" }, "No traffic yet."),
          h(
            "p",
            {},
            client.live
              ? "Send a few messages from Live. Top intents and new spellings from the last 24 hours appear here."
              : "Replay holds no recorded traffic, so there is nothing to count. Connect a live API and send a few messages.",
          ),
        ),
      );
      return;
    }
    const list = (title, items, fmt) =>
      h(
        "div",
        { class: "c-ins-block" },
        h("h3", { class: "c-ins-t" }, title),
        items.length
          ? h(
              "ul",
              { class: "c-ins-list", role: "list" },
              items.slice(0, 6).map((x) => {
                const [name, n] = pairOf(x);
                return h("li", {}, h("span", {}, fmt(name)), n === null || n === undefined ? null : h("b", {}, typeof n === "number" && !Number.isInteger(n) ? conf(n) : String(n)));
              }),
            )
          : h("p", { class: "c-note" }, "None yet."),
      );
    const parts = [
      h("div", { class: "stat c-ins-big" }, h("p", { class: "num" }, pct0(data.handled_share)), h("p", {}, "handled without an LLM call")),
      list("Top intents", data.top_intents || [], lower),
      list("New spellings", data.new_spellings || [], (s) => s),
      data.includes_replay ? h("p", { class: "c-note" }, "Includes replayed traffic.") : null,
    ];
    clear(root, ...parts);
    enter(parts.filter(Boolean), reduced);
  } catch (error) {
    clear(root, errorNote(error));
  }
}

// ------------------------------------------------------------------ review
let seq = 0;

function flaggedText(item) {
  const flags = [...item.flagged_tokens].sort((a, b) => a.start - b.start);
  const text = item.masked_text;
  const exact = flags.every((t) => text.slice(t.start, t.end) === t.text);
  if (!exact) {
    const set = new Set(flags.map((t) => t.text));
    return text.split(/(\s+)/).flatMap((w) => (set.has(w) ? [h("span", { class: "c-unknown" }, w)] : maskedNodes(w)));
  }
  const out = [];
  let cursor = 0;
  for (const t of flags) {
    out.push(...maskedNodes(text.slice(cursor, t.start)));
    out.push(h("span", { class: "c-unknown" }, t.text));
    cursor = t.end;
  }
  out.push(...maskedNodes(text.slice(cursor)));
  return out;
}

function reviewForm(item, client, done) {
  const n = ++seq;
  const errId = `rf-err-${n}`;
  const error = h("p", { class: "c-error", role: "alert", id: errId, hidden: true });
  const fields = item.flagged_tokens.map((t) => {
    const listId = `rf-list-${n}-${t.idx}`;
    const inputId = `rf-${n}-${t.idx}`;
    const datalist = h("datalist", { id: listId });
    const input = h("input", { id: inputId, type: "text", value: t.norm, list: listId, autocomplete: "off", spellcheck: "false", "aria-describedby": errId });
    client
      .graph(t.text, item.pack)
      .then((g) => {
        const options = (g.candidates || []).map((c) => c.canonical || c.text || c.surface || c);
        clear(datalist, ...options.map((o) => h("option", { value: String(o) })));
      })
      .catch(() => {});
    return {
      token: t,
      input,
      el: h("div", { class: "c-field" }, h("label", { for: inputId }, "Canonical spelling for ", h("b", { class: "mono" }, t.text)), input, datalist),
    };
  });
  const selId = `rf-int-${n}`;
  const select = h(
    "select",
    { id: selId },
    h("option", { value: "" }, `Keep ${lower(item.top3[0]?.intent || "")}`),
    intents.map((id) => h("option", { value: id }, lower(id))),
  );
  const revId = `rf-rev-${n}`;
  const reviewer = h("input", { id: revId, type: "text", value: "demo-reviewer", autocomplete: "off" });
  const confirm = h("input", { type: "checkbox", id: `rf-hg-${n}` });
  const confirmRow = h(
    "div",
    { class: "c-check", hidden: true },
    confirm,
    h("label", { for: `rf-hg-${n}` }, "This word has another meaning elsewhere. Apply the correction anyway."),
  );
  const submit = h("button", { type: "submit", class: "btn btn-primary btn-sm", disabled: !client.live }, "Apply correction");
  const dismissBtn = h("button", { type: "button", class: "btn btn-ghost btn-sm", disabled: !client.live }, "Dismiss");

  function fail(message, field) {
    clear(error, message);
    error.hidden = false;
    if (field) {
      field.setAttribute("aria-invalid", "true");
      field.focus();
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    error.hidden = true;
    fields.forEach((x) => x.input.removeAttribute("aria-invalid"));
    const empty = fields.find((x) => !x.input.value.trim());
    if (empty) {
      fail(`Enter a spelling for “${empty.token.text}”, or keep the suggested one.`, empty.input);
      return;
    }
    if (!reviewer.value.trim()) {
      fail("Enter a reviewer name.", reviewer);
      return;
    }
    const corrections = fields
      .filter((x) => x.input.value.trim() !== x.token.text)
      .map((x) => ({ surface: x.token.text, canonical: x.input.value.trim(), create_canonical: true, confirm_homograph: confirm.checked }));
    const payload = { message_id: item.message_id, reviewer: reviewer.value.trim(), corrections };
    if (select.value) {
      payload.correct_intent = select.value;
    }
    if (!corrections.length && !select.value) {
      fail("Change a spelling or pick an intent, or dismiss the item.", fields[0]?.input || select);
      return;
    }
    submit.disabled = true;
    try {
      await client.feedback(payload);
      done("resolved");
    } catch (e) {
      if (e.code === "homograph_requires_confirmation") {
        confirmRow.hidden = false;
        fail(e.detail || "This correction touches a word with another meaning. Confirm to apply it.", confirm);
      } else {
        fail(e.detail || "Request failed.");
      }
    } finally {
      submit.disabled = !client.live;
    }
  }

  dismissBtn.addEventListener("click", async () => {
    try {
      await client.dismiss(item.message_id);
      done("dismissed");
    } catch (e) {
      fail(e.detail || "Request failed.");
    }
  });

  return h(
    "form",
    { class: "c-rform", onsubmit: onSubmit, novalidate: true },
    h("div", { class: "c-rgrid" }, fields.map((x) => x.el)),
    h(
      "div",
      { class: "c-rgrid" },
      h("div", { class: "c-field" }, h("label", { for: selId }, "Correct intent"), select),
      h("div", { class: "c-field" }, h("label", { for: revId }, "Reviewer"), reviewer),
    ),
    confirmRow,
    error,
    h("div", { class: "c-ractions" }, submit, dismissBtn),
  );
}

export async function renderReview(root, client, pack, focusId, handlers, reduced) {
  clear(root, loading("Loading queue…"));
  try {
    const { items } = await client.review(pack);
    const notice = client.live
      ? null
      : h(
          "div",
          { class: "c-notice" },
          h("p", {}, "Replay is read-only. These are real queue items; connect an API to apply or dismiss."),
          h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: handlers.connect }, "Connect an API"),
        );
    if (!items.length) {
      clear(
        root,
        notice,
        h("div", { class: "c-quiet" }, h("p", { class: "c-quiet-t" }, "Nothing to review."), h("p", {}, `Unknown spellings and unsure messages for ${packName(pack)} land here.`)),
      );
      return;
    }
    const cards = items.map((item) => {
      const focused = item.message_id === focusId;
      const slot = h("div", { class: "c-rslot", id: `rslot-${item.message_id}`, hidden: !focused });
      const toggle = h(
        "button",
        { type: "button", class: "btn btn-ghost btn-sm", "aria-expanded": String(focused), "aria-controls": slot.id },
        focused ? "Hide correction" : "Correct it",
      );
      toggle.addEventListener("click", () => {
        const open = slot.hidden;
        slot.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        toggle.textContent = open ? "Hide correction" : "Correct it";
        if (open && !reduced) {
          gsap.from(slot, { autoAlpha: 0, y: -8, duration: 0.4, ease: "expo.out", clearProps: "all" });
        }
      });
      const done = (status) => {
        toggle.remove();
        clear(
          slot,
          h("p", { class: "c-done", role: "status" }, status === "resolved" ? "Correction applied. The graph has learned it." : "Dismissed."),
          status === "resolved" ? h("button", { type: "button", class: "btn btn-primary btn-sm", onclick: () => handlers.rerun(item.masked_text) }, "Run it again in Live") : null,
        );
        slot.hidden = false;
      };
      slot.append(reviewForm(item, client, done));
      const n = item.flagged_tokens.length;
      return h(
        "article",
        { class: "c-rcard" + (focused ? " is-focus" : ""), tabindex: "-1", dataset: { id: item.message_id }, "aria-label": "Review item" },
        h("p", { class: "c-rtext" }, flaggedText(item)),
        h(
          "div",
          { class: "c-rmeta" },
          h("p", { class: "c-rflag" }, n ? `${n} unknown ${n === 1 ? "spelling" : "spellings"}` : "Low confidence"),
          h(
            "ul",
            { class: "c-rtop", role: "list", "aria-label": "Top intents" },
            item.top3.map((x) =>
              h(
                "li",
                {},
                h("span", {}, lower(x.intent)),
                h("div", { class: "meter", role: "img", "aria-label": `${lower(x.intent)} ${conf(x.confidence)}` }, h("i", { style: `width:${Math.max(x.confidence * 100, 0.6)}%` })),
                h("span", { class: "c-alt-v" }, conf(x.confidence)),
              ),
            ),
          ),
        ),
        h("div", { class: "c-rfoot" }, toggle),
        slot,
      );
    });
    clear(root, notice, h("div", { class: "c-rlist" }, cards));
    const focusedCard = cards.find((c) => c.classList.contains("is-focus"));
    if (focusedCard) {
      focusedCard.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      focusedCard.focus({ preventScroll: true });
    } else {
      enter(cards, reduced);
    }
  } catch (error) {
    clear(root, errorNote(error));
  }
}
