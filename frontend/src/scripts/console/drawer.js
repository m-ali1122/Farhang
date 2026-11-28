// Graph drawer: one word's neighbourhood. Focus trap, Escape and backdrop close.
import { gsap } from "gsap";
import { $, $$, h, clear } from "../../lib/dom.js";
import { lower } from "./format.js";

function block(title, ...body) {
  return h("section", { class: "c-g-block" }, h("h3", { class: "c-g-t" }, title), ...body);
}

async function renderGraph(body, title, client, surface, pack) {
  clear(title, surface);
  clear(body, h("p", { class: "c-loading" }, "Loading the neighbourhood…"));
  try {
    const g = await client.graph(surface, pack);
    const parts = [h("p", { class: "c-g-key" }, `Sounds like /${g.phonetic_key}/ · ${g.pack}`)];
    if (g.canonical) {
      parts.push(
        block(
          "Canonical word",
          h("p", { class: "c-g-canon" }, h("span", { class: "tok", dataset: { lid: g.canonical.lid } }, h("span", { class: "tok-t" }, g.canonical.text), h("span", { class: "tok-lid" }, g.canonical.lid))),
        ),
      );
    } else {
      parts.push(
        block(
          "Canonical word",
          h("p", { class: "c-g-none" }, h("span", { class: "c-unknown" }, surface), " is not attached to a canonical word yet. One review correction attaches it."),
        ),
      );
    }
    if (g.surfaces.length) {
      parts.push(
        block(
          `${g.surfaces.length} spellings of it`,
          h("ul", { class: "c-g-chips", role: "list" }, g.surfaces.map((s) => h("li", { class: s.surface === surface ? "is-me" : "" }, s.surface))),
        ),
      );
    }
    if (g.concepts.length) {
      parts.push(
        block(
          "Concepts it expresses",
          h("ul", { class: "c-g-rows", role: "list" }, g.concepts.map((c) => h("li", {}, h("b", { class: "mono" }, c.concept), h("span", {}, `via “${c.via}”`)))),
        ),
      );
    }
    if (g.intents.length) {
      parts.push(
        block(
          "Intents it can reach",
          h(
            "ul",
            { class: "c-g-rows", role: "list" },
            g.intents.map((i) =>
              h("li", { class: i.matched ? "" : "is-off" }, h("b", {}, lower(i.intent)), h("span", {}, `${i.role} · ${i.concept_set}${i.matched ? "" : " · not matched"}`)),
            ),
          ),
        ),
      );
    }
    if (!g.canonical && (g.candidates || []).length) {
      parts.push(block("Candidates", h("ul", { class: "c-g-chips", role: "list" }, g.candidates.map((c) => h("li", {}, String(c.canonical || c.text || c.surface || c))))));
    }
    if (g.truncated) {
      parts.push(h("p", { class: "c-note" }, "Truncated at 200 nodes."));
    }
    clear(body, ...parts);
  } catch (error) {
    clear(
      body,
      h(
        "div",
        { class: "c-quiet" },
        h("p", { class: "c-quiet-t" }, error.code === "replay_miss" ? "Not in the recording." : "Could not load the graph."),
        h("p", {}, error.detail || String(error)),
      ),
    );
  }
}

export function createDrawer({ client, getPack, reduced, inertEls, onOpen }) {
  const drawer = $("[data-drawer]");
  const scrim = $("[data-scrim]");
  const closeBtn = $("[data-drawer-close]");
  let lastFocus = null;

  function open(surface) {
    lastFocus = document.activeElement;
    if (onOpen) {
      onOpen();
    }
    drawer.hidden = false;
    scrim.hidden = false;
    inertEls.forEach((el) => (el.inert = true));
    document.documentElement.classList.add("c-locked");
    renderGraph($("[data-drawer-body]"), $("[data-drawer-title]"), client, surface, getPack());
    if (!reduced) {
      gsap.fromTo(drawer, { xPercent: 100 }, { xPercent: 0, duration: 0.6, ease: "expo.out" });
      gsap.fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 });
    }
    closeBtn.focus();
  }

  function close() {
    if (drawer.hidden) {
      return;
    }
    const done = () => {
      drawer.hidden = true;
      scrim.hidden = true;
      inertEls.forEach((el) => (el.inert = false));
      document.documentElement.classList.remove("c-locked");
      if (lastFocus && lastFocus.isConnected) {
        lastFocus.focus();
      }
    };
    if (reduced) {
      done();
      return;
    }
    gsap.to(scrim, { autoAlpha: 0, duration: 0.25 });
    gsap.to(drawer, { xPercent: 100, duration: 0.35, ease: "power3.in", onComplete: done });
  }

  closeBtn.addEventListener("click", close);
  scrim.addEventListener("click", close);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) {
      event.preventDefault();
      close();
    }
  });
  drawer.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") {
      return;
    }
    const items = $$("button, a[href], input, select, [tabindex='0']", drawer).filter((el) => !el.disabled && el.getClientRects().length);
    if (!items.length) {
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  return { open, close };
}
