// Packs, Benchmark, Insights & Review, and the graph drawer body.
import { gsap } from "gsap";
import { h, clear } from "../../lib/dom.js";
import { fixed, pct, words } from "../../lib/view.js";
import { samples, intents } from "../../lib/api.js";

export function packName(id) {
  if (id.startsWith("hi-")) {
    return "Hindi-English";
  }
  if (id.startsWith("ur-")) {
    return "Roman Urdu + English";
  }
  if (id.startsWith("pa-")) {
    return "Roman Punjabi + English";
  }
  return id;
}

function errorBox(error) {
  const id = error.requestId ? ` Request ${error.requestId}.` : "";
  return h("p", { class: "error", role: "alert" }, error.detail || String(error), id);
}

function loading(text) {
  return h("p", { class: "loading" }, h("span", { class: "spin", "aria-hidden": "true" }), text);
}

function enter(nodes, reduced) {
  if (reduced || !nodes.length) {
    return;
  }
  gsap.from(nodes, { autoAlpha: 0, y: 14, duration: 0.6, ease: "expo.out", stagger: 0.06 });
}

// ---------------------------------------------------------------- packs
export async function renderPacks(root, client, active, onPick, reduced) {
  if (!root.children.length) {
    clear(root, loading("Loading packs…"));
  }
  try {
    const { packs } = await client.packs();
    const stat = (n, label) => h("div", { class: "pstat" }, h("dt", {}, label), h("dd", {}, Number(n).toLocaleString("en-US")));
    const cards = packs.map((p) => {
      const on = p.id === active;
      return h(
        "article",
        { class: "pack-card" + (on ? " is-active" : ""), "aria-label": `${packName(p.id)} pack${on ? ", active" : ""}` },
        h(
          "div",
          { class: "pack-top" },
          h("p", { class: "pack-lang" }, packName(p.id)),
          on ? h("span", { class: "pack-on" }, h("span", { "aria-hidden": "true" }, "● "), "Active") : null,
        ),
        h("p", { class: "pack-id" }, `${p.id}@${p.version}`),
        h(
          "dl",
          { class: "pstats" },
          stat(p.n_surfaces, "spellings"),
          stat(p.n_canonicals, "canonical words"),
          stat(p.intent_labels, "intent labels"),
        ),
        h(
          "dl",
          { class: "pack-kv" },
          h("div", {}, h("dt", {}, "Languages"), h("dd", {}, p.languages.join(" + "))),
          h("div", {}, h("dt", {}, "Scripts"), h("dd", {}, p.scripts.join(", "))),
          h("div", {}, h("dt", {}, "Tuned"), h("dd", {}, p.tuned ? "yes" : "no")),
        ),
        on
          ? h("p", { class: "pack-note" }, "Used for every request from this console.")
          : h("button", { type: "button", class: "btn btn-ink", onclick: () => onPick(p.id) }, "Use this pack"),
      );
    });
    if (packs.length === 1) {
      cards.push(h("p", { class: "note" }, "Only one pack is installed. Add another under packs/ (see packs/CONTRACT.md)."));
    }
    clear(root, ...cards);
    return packs;
  } catch (error) {
    clear(root, errorBox(error));
    return [];
  }
}

// Runs the two recorded "money left, never arrived" samples, one per pack.
export async function renderCompare(root, client, reduced) {
  const pair = [samples.find((s) => s.id === "transfer"), samples.find((s) => s.id === "hinglish")];
  clear(root, loading("Running both messages…"));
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
        { class: "cmp-col" },
        h("p", { class: "cmp-pack" }, packName(pair[i].pack), h("span", {}, r.pack_version)),
        h("p", { class: "cmp-msg" }, r.masked_text),
        h(
          "ul",
          { class: "cmp-concepts" },
          r.concepts.map((c) =>
            h(
              "li",
              { class: shared.includes(c.id) ? "is-shared" : "" },
              h("b", {}, c.id),
              h("span", {}, "“", c.phrase, "”"),
            ),
          ),
        ),
        h("p", { class: "cmp-intent" }, h("span", { class: "pcol-k" }, "Intent"), h("b", {}, words(r.intent.id)), h("span", { class: "mono" }, fixed(r.intent.confidence))),
      );
    const middle = h(
      "div",
      { class: "cmp-mid" },
      h("p", { class: "pcol-k" }, "Shared concepts"),
      h("ul", {}, shared.map((id) => h("li", {}, id))),
      h("p", { class: "cmp-same" }, results[0].intent.id === results[1].intent.id ? "Same intent" : "Different intents"),
    );
    clear(root, col(results[0], 0), middle, col(results[1], 1));
    enter([...root.children], reduced);
  } catch (error) {
    clear(root, errorBox(error));
  }
}

// ---------------------------------------------------------------- benchmark
function genericTable(rows) {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return h(
    "div",
    { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "Results table" },
    h(
      "table",
      { class: "table" },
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
              return h("td", { title: v === null ? "Metric not available for this system" : null }, text);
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
    const tableKey = Object.keys(body).find((k) => Array.isArray(body[k]) && body[k].every((r) => r && typeof r === "object"));
    const parts = [];
    if (tableKey) {
      parts.push(h("h2", { class: "h3" }, words(tableKey)), genericTable(body[tableKey]));
    }
    parts.push(h("details", { class: "raw" }, h("summary", {}, "scores.json as returned"), h("pre", { class: "json" }, JSON.stringify(body, null, 2))));
    clear(root, ...parts);
  } catch (error) {
    if (error.status === 404) {
      const steps = [
        ["Freeze", "The human-written test set is hashed and frozen."],
        ["Run", "Farhang and the LLM baseline answer every item."],
        ["Referee", "referee.py scores both and writes results/scores.json."],
      ];
      clear(
        root,
        h(
          "div",
          { class: "empty-state" },
          h("p", { class: "empty-title" }, "No results yet: run the referee."),
          h("p", { class: "empty-copy" }, "results/scores.json has not been generated. This page never shows placeholder or hand-typed numbers; it fills in from the referee's file."),
          h("pre", { class: "cmd" }, h("span", { class: "cmd-p", "aria-hidden": "true" }, "$ "), "python benchmark/referee.py"),
          h(
            "ol",
            { class: "empty-steps" },
            steps.map(([k, v]) => h("li", {}, h("b", {}, k), h("span", {}, v))),
          ),
        ),
      );
      enter([...root.querySelectorAll(".empty-state > *")], reduced);
      return;
    }
    clear(root, errorBox(error));
  }
}

// ---------------------------------------------------------------- insights
export async function renderInsights(root, client, pack, reduced) {
  clear(root, loading("Loading insights…"));
  try {
    const data = await client.insights(pack);
    const empty = !data.hourly.length && !data.top_intents.length && !data.new_spellings.length;
    if (empty) {
      clear(
        root,
        h(
          "div",
          { class: "quiet" },
          h("p", { class: "quiet-title" }, "No traffic in the last 24 hours."),
          h(
            "p",
            {},
            client.live
              ? "Send a few messages from the Live view and they will be counted here: top intents, rising concepts and new spellings."
              : "Replay holds no recorded traffic, so there is nothing to count. Connect a live API and send a few messages to fill this panel.",
          ),
        ),
      );
      return;
    }
    const fmt = (x) => (typeof x === "object" ? Object.values(x).map((v) => (typeof v === "number" && !Number.isInteger(v) ? fixed(v) : String(v))).join(" · ") : String(x));
    const list = (title, items) =>
      h(
        "div",
        { class: "ins-block" },
        h("p", { class: "pcol-k" }, title),
        items.length ? h("ul", { class: "ins-list" }, items.map((x) => h("li", {}, fmt(x)))) : h("p", { class: "note" }, "none"),
      );
    clear(
      root,
      h("p", { class: "ins-big" }, h("span", { class: "ins-n" }, pct(data.handled_share)), h("span", {}, " handled without an LLM")),
      list("Top intents", data.top_intents),
      list("Rising", data.rising),
      list("New spellings", data.new_spellings),
      data.includes_replay ? h("p", { class: "note" }, "Includes replayed traffic.") : null,
    );
    enter([...root.children], reduced);
  } catch (error) {
    clear(root, errorBox(error));
  }
}

// ---------------------------------------------------------------- review
let formSeq = 0;

function reviewForm(item, client, done) {
  const seq = ++formSeq;
  const error = h("p", { class: "error", role: "alert", id: `rf-err-${seq}`, hidden: true });
  const fields = item.flagged_tokens.map((t) => {
    const listId = `cand-${seq}-${t.idx}`;
    const inputId = `rf-${seq}-${t.idx}`;
    const datalist = h("datalist", { id: listId });
    const input = h("input", { id: inputId, type: "text", value: t.norm, list: listId, autocomplete: "off", spellcheck: "false", "aria-describedby": `rf-err-${seq}` });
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
      field: h(
        "div",
        { class: "field" },
        h("label", { for: inputId, class: "field-k" }, "Canonical spelling for ", h("b", { class: "mono" }, t.text)),
        input,
        datalist,
      ),
    };
  });
  const selId = `rf-int-${seq}`;
  const select = h(
    "select",
    { id: selId },
    h("option", { value: "" }, `Keep ${words(item.top3[0].intent)}`),
    intents.map((id) => h("option", { value: id }, words(id))),
  );
  const revId = `rf-rev-${seq}`;
  const reviewer = h("input", { id: revId, type: "text", value: "demo-reviewer", autocomplete: "off" });
  const confirm = h("input", { type: "checkbox", id: `rf-hg-${seq}` });
  const confirmRow = h(
    "div",
    { class: "confirm", hidden: true },
    confirm,
    h("label", { for: `rf-hg-${seq}` }, "This word is a homograph (it has another meaning). Apply the correction anyway."),
  );
  const submitBtn = h("button", { type: "submit", class: "btn btn-ink btn-sm", disabled: !client.live }, "Apply correction");

  async function submit(event) {
    event.preventDefault();
    error.hidden = true;
    fields.forEach((x) => x.input.removeAttribute("aria-invalid"));
    const empty = fields.find((x) => !x.input.value.trim());
    if (empty) {
      empty.input.setAttribute("aria-invalid", "true");
      clear(error, `Enter a spelling for “${empty.token.text}”, or keep the suggested one.`);
      error.hidden = false;
      empty.input.focus();
      return;
    }
    const corrections = fields
      .filter((x) => x.input.value.trim() !== x.token.text)
      .map((x) => ({ surface: x.token.text, canonical: x.input.value.trim(), create_canonical: true, confirm_homograph: confirm.checked }));
    const payload = { message_id: item.message_id, reviewer: reviewer.value.trim() || "demo-reviewer", corrections };
    if (select.value) {
      payload.correct_intent = select.value;
    }
    submitBtn.disabled = true;
    try {
      await client.feedback(payload);
      done("resolved");
    } catch (e) {
      if (e.code === "homograph_requires_confirmation") {
        confirmRow.hidden = false;
        confirm.focus();
      }
      clear(error, e.detail || "Request failed.");
      error.hidden = false;
    } finally {
      submitBtn.disabled = !client.live;
    }
  }

  async function dismiss() {
    try {
      await client.dismiss(item.message_id);
      done("dismissed");
    } catch (e) {
      clear(error, e.detail || "Request failed.");
      error.hidden = false;
    }
  }

  return h(
    "form",
    { class: "review-form", onsubmit: submit, novalidate: true },
    h("div", { class: "rf-grid" }, fields.map((x) => x.field)),
    h(
      "div",
      { class: "rf-grid" },
      h("div", { class: "field" }, h("label", { for: selId, class: "field-k" }, "Correct intent"), select),
      h("div", { class: "field" }, h("label", { for: revId, class: "field-k" }, "Reviewer"), reviewer),
    ),
    confirmRow,
    error,
    h(
      "div",
      { class: "row" },
      submitBtn,
      h("button", { type: "button", class: "btn btn-line btn-sm", onclick: dismiss, disabled: !client.live }, "Dismiss"),
    ),
  );
}

function highlightFlagged(text, flagged) {
  const words_ = new Set(flagged.map((t) => t.text));
  return text.split(/(\s+)/).map((w) => (words_.has(w) ? h("span", { class: "unknown-word" }, w) : w));
}

export async function renderReview(root, client, pack, focusId, handlers, reduced) {
  clear(root, loading("Loading queue…"));
  try {
    const { items } = await client.review(pack);
    const notice = client.live
      ? null
      : h(
          "div",
          { class: "notice" },
          h("p", {}, h("b", {}, "Replay is read-only. "), "These are real queue items recorded from the API. Connect a live API to apply or dismiss corrections."),
          h("button", { type: "button", class: "btn btn-line btn-sm", onclick: handlers.connect }, "Connect an API"),
        );
    if (!items.length) {
      clear(root, notice, h("div", { class: "quiet" }, h("p", { class: "quiet-title" }, "The queue is empty for this pack."), h("p", {}, "Unknown spellings and low-confidence messages land here.")));
      return;
    }
    const cards = items.map((item) => {
      const slot = h("div", { class: "rc-slot" });
      const done = (status) => {
        clear(
          slot,
          h("p", { class: "rc-done", role: "status" }, h("span", { "aria-hidden": "true" }, "● "), status === "resolved" ? "Correction applied. The graph has learned it." : "Dismissed."),
          status === "resolved"
            ? h("button", { type: "button", class: "btn btn-ink btn-sm", onclick: () => handlers.rerun(item.masked_text) }, "Send it again in Live")
            : null,
        );
      };
      const focused = item.message_id === focusId;
      const formId = `rc-form-${item.message_id}`;
      const toggle = h(
        "button",
        { type: "button", class: "btn btn-line btn-sm rc-toggle", "aria-expanded": String(focused), "aria-controls": formId },
        focused ? "Hide correction" : "Correct it",
      );
      slot.id = formId;
      slot.hidden = !focused;
      toggle.addEventListener("click", () => {
        const open = slot.hidden;
        slot.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        toggle.textContent = open ? "Hide correction" : "Correct it";
        if (open && !reduced) {
          gsap.from(slot, { autoAlpha: 0, y: -6, duration: 0.35, ease: "power3.out" });
        }
      });
      const card = h(
        "article",
        { class: "rc" + (focused ? " is-focus" : ""), tabindex: "-1", "aria-label": `Review item: ${item.masked_text}` },
        focused ? h("p", { class: "rc-from" }, "Sent from Live") : null,
        h("p", { class: "rc-text" }, highlightFlagged(item.masked_text, item.flagged_tokens)),
        h(
          "div",
          { class: "rc-meta" },
          h(
            "div",
            { class: "rc-flags" },
            h("span", { class: "pcol-k" }, "Flagged"),
            item.flagged_tokens.length
              ? item.flagged_tokens.map((t) => h("span", { class: "flag" }, h("b", {}, t.text), " ", words(t.method)))
              : h("span", { class: "flag" }, "low confidence"),
          ),
          h(
            "ul",
            { class: "rc-top" },
            item.top3.map((x) =>
              h(
                "li",
                {},
                h("span", {}, words(x.intent)),
                h("span", { class: "meter", role: "img", "aria-label": `${x.intent} ${fixed(x.confidence)}` }, h("i", { style: `width:${x.confidence * 100}%` })),
                h("span", { class: "mono" }, fixed(x.confidence)),
              ),
            ),
          ),
        ),
        h("div", { class: "rc-actions" }, toggle, h("span", { class: "rc-time" }, new Date(item.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))),
        slot,
      );
      slot.append(reviewForm(item, client, done));
      return card;
    });
    clear(root, notice, h("p", { class: "note" }, `${items.length} open for ${pack}`), ...cards);
    const focusedCard = cards.find((c) => c.classList.contains("is-focus"));
    if (focusedCard) {
      focusedCard.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      focusedCard.focus({ preventScroll: true });
    }
    enter(cards, reduced);
  } catch (error) {
    clear(root, errorBox(error));
  }
}

// ---------------------------------------------------------------- graph
export async function renderGraph(body, title, client, surface, pack) {
  clear(title, surface);
  clear(body, loading("Loading neighbourhood…"));
  try {
    const g = await client.graph(surface, pack);
    const layer = (name, items, hint) =>
      h(
        "section",
        { class: "g-layer" },
        h("p", { class: "pcol-k" }, name, hint ? h("span", { class: "g-hint" }, hint) : null),
        items.length ? h("div", { class: "g-chips" }, items) : h("p", { class: "note" }, "none"),
      );
    const canonical = g.canonical
      ? h("div", { class: "g-canon" }, h("span", { class: "tok", dataset: { lid: g.canonical.lid } }, h("sup", {}, g.canonical.lid), g.canonical.text), h("span", { class: "mono muted" }, g.canonical.cluster))
      : h("p", { class: "g-unknown" }, h("span", { class: "unknown-word" }, surface), " is not attached to any canonical word yet. A review correction will attach it.");
    clear(
      body,
      h("dl", { class: "g-facts" }, h("div", {}, h("dt", {}, "Phonetic key"), h("dd", {}, `/${g.phonetic_key}/`)), h("div", {}, h("dt", {}, "Pack"), h("dd", {}, g.pack))),
      h("section", { class: "g-layer" }, h("p", { class: "pcol-k" }, "Canonical"), canonical),
      layer("Spellings in this cluster", g.surfaces.map((s) => h("span", { class: "chip" + (s.surface === surface ? " is-me" : "") }, s.surface)), g.surfaces.length ? `${g.surfaces.length}` : null),
      layer("Concepts", g.concepts.map((c) => h("span", { class: "chip" }, h("b", {}, c.concept), " via “", c.via, "”"))),
      layer(
        "Intents",
        g.intents.map((i) => h("span", { class: "chip" + (i.matched ? "" : " is-off") }, h("b", {}, words(i.intent)), ` ${i.role} · ${i.concept_set}`)),
      ),
      g.canonical ? null : layer("Candidates", (g.candidates || []).map((c) => h("span", { class: "chip" }, c.canonical || c.text || JSON.stringify(c)))),
      g.truncated ? h("p", { class: "note" }, "Truncated at 200 nodes.") : null,
    );
  } catch (error) {
    clear(
      body,
      h(
        "div",
        { class: "quiet" },
        h("p", { class: "quiet-title" }, error.code === "replay_miss" ? "Not in the recording." : "Could not load the graph."),
        h("p", {}, error.detail || String(error)),
      ),
    );
  }
}
