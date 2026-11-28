// Console controller: connection, packs, samples, runs, reveal, tabs, deep links.
import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { $, $$, h, clear } from "../../lib/dom.js";
import { createClient, initialBase, samples } from "../../lib/api.js";
import { renderResult, createTip } from "./live.js";
import { renderModel } from "./model.js";
import { renderPacks, renderCompare, renderBenchmark, renderInsights, renderReview } from "./panels.js";
import { createDrawer } from "./drawer.js";
import { packName, lower, ms, sampleDisplay, recordedDay, recordedLong } from "./format.js";

gsap.registerPlugin(DrawSVGPlugin);

const PACK_KEY = "farhang.pack";
const TABS = ["live", "packs", "benchmark", "review"];
const ALIAS = { insights: "review" };
const STEP = 0.12;

function readPack() {
  try {
    return sessionStorage.getItem(PACK_KEY) || "ur-roman-en";
  } catch {
    return "ur-roman-en";
  }
}

function writePack(id) {
  try {
    sessionStorage.setItem(PACK_KEY, id);
  } catch {
    return;
  }
}

function setParam(key, value) {
  const url = new URL(location.href);
  if (value) {
    url.searchParams.set(key, value);
  } else {
    url.searchParams.delete(key);
  }
  history.replaceState(history.state, "", url);
}

export async function initConsole() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stacked = window.matchMedia("(max-width: 1099px)");
  const client = createClient();
  const tip = createTip($("[data-tip]"));
  const state = { pack: readPack(), tab: null, busy: false, sample: null, focusReview: null, tl: null, drawPath: null };
  const ui = {
    mast: $(".mast"),
    main: $("#main"),
    foot: $(".c-foot"),
    form: $("[data-compose]"),
    text: $("[data-text]"),
    send: $("[data-send]"),
    sendLabel: $("[data-send-label]"),
    select: $("[data-pack-select]"),
    error: $("[data-error]"),
    result: $("[data-result]"),
    model: $("[data-model]"),
    modelCol: $("[data-model-col]"),
    status: $("[data-status]"),
    head: $("[data-pipe-head]"),
    rail: $("[data-rail]"),
    activePack: $("[data-active-pack]"),
    packPill: $("[data-pack-pill]"),
    conn: $("[data-conn]"),
    connLabel: $("[data-conn-label]"),
    dialog: $("[data-conn-dialog]"),
    dialogMode: $("[data-dialog-mode]"),
    connInput: $("[data-conn-input]"),
    connError: $("[data-conn-error]"),
    connSubmit: $("[data-conn-submit]"),
  };
  const railItems = $$("[data-stage]", ui.rail);

  // Sticky offsets follow the real masthead height (two rows on small screens).
  const setTop = () => document.documentElement.style.setProperty("--app-top", ui.mast.offsetHeight + "px");
  new ResizeObserver(setTop).observe(ui.mast);
  setTop();

  // ---------------------------------------------------------------- connection
  function paintConnection() {
    const s = client.status();
    ui.conn.dataset.mode = s.mode;
    if (s.mode === "live") {
      const host = s.base.replace(/^https?:\/\//, "");
      ui.connLabel.textContent = `Live · ${host}`;
      ui.conn.setAttribute("aria-label", `Live API at ${host}. Change the connection.`);
    } else {
      ui.connLabel.textContent = `Replay · ${recordedDay(s.recordedAt)}`;
      ui.conn.setAttribute("aria-label", `Replay of responses recorded ${recordedDay(s.recordedAt)}. Connect an API.`);
    }
    clear(
      ui.dialogMode,
      s.mode === "live"
        ? `Live. Requests go to ${s.base}.`
        : `Replay. Real responses recorded ${recordedLong(s.recordedAt)} UTC from commit ${s.commit}.`,
      s.reason ? ` ${s.reason}` : "",
    );
  }

  function openDialog() {
    tip.hide();
    ui.connInput.value = client.status().base;
    ui.connError.hidden = true;
    ui.connInput.removeAttribute("aria-invalid");
    paintConnection();
    ui.dialog.showModal();
    if (!reduced) {
      gsap.fromTo(ui.dialog, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out" });
    }
  }

  function dialogError(text) {
    clear(ui.connError, text);
    ui.connError.hidden = false;
    ui.connInput.setAttribute("aria-invalid", "true");
    ui.connInput.focus();
  }

  ui.conn.addEventListener("click", openDialog);
  $("[data-conn-close]").addEventListener("click", () => ui.dialog.close());
  ui.dialog.addEventListener("click", (event) => {
    if (event.target === ui.dialog) {
      ui.dialog.close();
    }
  });
  $("[data-conn-form]").addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = ui.connInput.value.trim();
    if (!value) {
      dialogError("Enter the API address, for example http://127.0.0.1:8000, or use replay.");
      return;
    }
    if (!/^https?:\/\/\S+$/i.test(value)) {
      dialogError("The address must start with http:// or https://.");
      return;
    }
    ui.connSubmit.disabled = true;
    ui.connSubmit.textContent = "Checking…";
    const s = await client.connect(value);
    ui.connSubmit.disabled = false;
    ui.connSubmit.textContent = "Connect";
    paintConnection();
    if (s.mode === "live") {
      ui.dialog.close();
      await afterConnect();
      return;
    }
    dialogError(`${s.reason || "Could not connect."} Check the address and that the API allows this origin.`);
  });
  $("[data-conn-replay]").addEventListener("click", async () => {
    await client.connect("");
    paintConnection();
    ui.dialog.close();
    await afterConnect();
  });

  async function afterConnect() {
    await refreshPacks();
    selectTab(state.tab, { quiet: true, force: true });
    if (state.tab === "live") {
      run({ instant: false });
    }
  }

  // ---------------------------------------------------------------- packs
  function setPack(id) {
    state.pack = id;
    writePack(id);
    ui.activePack.textContent = id;
    ui.packPill.setAttribute("aria-label", `Active pack: ${packName(id)}. Open the Packs view.`);
    if ([...ui.select.options].some((o) => o.value === id)) {
      ui.select.value = id;
    }
  }

  async function refreshPacks() {
    const packs = await renderPacks(
      $("[data-pack-cards]"),
      client,
      state.pack,
      async (id) => {
        setPack(id);
        markSample();
        await refreshPacks();
      },
      reduced,
    );
    if (packs.length) {
      const ids = packs.map((p) => p.id);
      clear(ui.select, ...ids.map((id) => h("option", { value: id }, packName(id))));
      if (!ids.includes(state.pack)) {
        state.pack = ids.includes("ur-roman-en") ? "ur-roman-en" : ids[0];
      }
    }
    setPack(state.pack);
  }

  ui.select.addEventListener("change", () => {
    setPack(ui.select.value);
    markSample();
  });
  ui.packPill.addEventListener("click", () => selectTab("packs", { focusPanel: true }));

  // ---------------------------------------------------------------- samples
  const sampleButtons = new Map($$("[data-samples] .c-sample").map((b) => [b.dataset.id, b]));
  const shown = new Map(samples.map((s) => [s.id, sampleDisplay(s)]));

  // What to send: a sample shown with bullets is sent as recorded.
  function outgoing() {
    const value = ui.text.value.trim();
    const hit = samples.find((s) => s.pack === state.pack && (shown.get(s.id) === value || s.text === value));
    return hit ? hit.text : value;
  }

  function markSample() {
    const value = ui.text.value.trim();
    const hit = samples.find((s) => s.pack === state.pack && (shown.get(s.id) === value || s.text === value));
    state.sample = hit ? hit.id : null;
    for (const [id, b] of sampleButtons) {
      b.setAttribute("aria-pressed", String(id === state.sample));
    }
  }

  function loadSample(s) {
    ui.text.value = shown.get(s.id);
    setPack(s.pack);
    markSample();
    setParam("sample", s.id);
    revealSample(s.id);
  }

  function revealSample(id) {
    const b = sampleButtons.get(id);
    const list = $("[data-samples]");
    if (!b || list.scrollWidth <= list.clientWidth + 4) {
      return;
    }
    const pad = parseFloat(getComputedStyle(list).paddingLeft) || 16;
    const lr = list.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    if (br.left >= lr.left + pad - 1 && br.right <= lr.right - pad + 1) {
      return;
    }
    list.scrollTo({ left: list.scrollLeft + br.left - lr.left - pad, behavior: reduced ? "auto" : "smooth" });
  }

  for (const s of samples) {
    const b = sampleButtons.get(s.id);
    if (!b) {
      continue;
    }
    b.addEventListener("click", () => {
      loadSample(s);
      run({ scroll: stacked.matches });
    });
  }

  ui.text.addEventListener("input", () => {
    const before = state.sample;
    markSample();
    if (before && !state.sample) {
      setParam("sample", null);
    }
  });

  // ---------------------------------------------------------------- drawer
  const drawer = createDrawer({
    client,
    getPack: () => state.pack,
    reduced,
    inertEls: [ui.main, ui.mast, ui.foot],
    onOpen: () => tip.hide(),
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      tip.hide();
    }
  });
  window.addEventListener("scroll", () => tip.hide(), { passive: true });

  const actions = {
    graph: (surface) => drawer.open(surface),
    review(result) {
      state.focusReview = result.message_id;
      selectTab("review");
    },
  };

  // ---------------------------------------------------------------- errors
  function showError(error) {
    const id = error.requestId ? ` Request ${error.requestId}.` : "";
    clear(ui.error, error.detail || "Service unavailable. Retry.", id);
    if (error.code === "replay_miss") {
      ui.error.append(" ", h("button", { type: "button", class: "c-link", onclick: openDialog }, "Connect an API"));
    }
    ui.error.hidden = false;
  }

  // ---------------------------------------------------------------- rail
  function railSet(current, done) {
    railItems.forEach((li, k) => {
      li.classList.toggle("is-on", done || k <= current);
      li.classList.toggle("is-current", !done && k === current);
    });
    ui.rail.dataset.done = String(Boolean(done));
  }

  let spy = null;
  function watch(sections) {
    if (spy) {
      spy.disconnect();
    }
    spy = new IntersectionObserver(
      (entries) => {
        if (ui.rail.dataset.done !== "true") {
          return;
        }
        for (const e of entries) {
          if (e.isIntersecting) {
            const i = Number(e.target.dataset.i);
            railItems.forEach((li, k) => li.classList.toggle("is-here", k === i));
          }
        }
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    sections.forEach((s) => spy.observe(s));
  }

  ui.rail.addEventListener("click", (event) => {
    const a = event.target.closest("a");
    if (!a) {
      return;
    }
    const target = $(a.getAttribute("href"));
    if (!target) {
      return;
    }
    event.preventDefault();
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------- reveal
  function reveal(sections, modelParts, instant) {
    if (state.tl) {
      state.tl.kill();
    }
    watch(sections);
    // Dashed context lines keep their dash pattern, so they fade instead of drawing.
    const paths = (state.drawPath ? state.drawPath() : []).filter((p) => !p.classList.contains("is-ctx"));
    if (reduced || instant) {
      railSet(7, true);
      return;
    }
    railSet(-1, false);
    gsap.set(sections, { autoAlpha: 0, y: 16 });
    gsap.set(modelParts, { autoAlpha: 0, y: 12 });
    const tl = gsap.timeline({
      onComplete: () => {
        railSet(7, true);
        if (state.drawPath) {
          state.drawPath();
        }
        gsap.set([...sections, ...modelParts], { clearProps: "transform" });
      },
    });
    state.tl = tl;
    for (let i = 0; i < 8; i++) {
      tl.call(() => railSet(i, false), null, i * STEP);
      tl.to(sections[i], { autoAlpha: 1, y: 0, duration: 0.7, ease: "expo.out" }, i * STEP);
    }
    if (paths.length) {
      tl.fromTo(paths, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.7, ease: "expo.out", stagger: 0.02 }, 4 * STEP + 0.1);
    }
    const fork = sections[6].querySelector(".c-branch.is-on");
    if (fork) {
      tl.fromTo(fork, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.7, ease: "expo.out" }, 6 * STEP + 0.1);
    }
    const bar = sections[7].querySelector(".c-tbar");
    if (bar) {
      tl.fromTo(bar, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.8, ease: "expo.out", clearProps: "clipPath" }, 7 * STEP + 0.1);
    }
    tl.to(modelParts, { autoAlpha: 1, y: 0, duration: 0.7, ease: "expo.out", stagger: 0.06 }, 8 * STEP + 0.05);
  }

  // Connectors follow the real node positions: redraw on any reflow of the path.
  const redraw = () => {
    if (state.drawPath && (!state.tl || !state.tl.isActive())) {
      state.drawPath();
    }
  };
  const pathObserver = new ResizeObserver(redraw);
  new ResizeObserver(redraw).observe(ui.result);
  if (document.fonts) {
    document.fonts.ready.then(redraw);
  }

  // ---------------------------------------------------------------- run
  async function run(opts = {}) {
    const text = outgoing();
    if (!text) {
      clear(ui.error, "Type a message or pick a sample.");
      ui.error.hidden = false;
      ui.text.setAttribute("aria-invalid", "true");
      ui.text.focus();
      return;
    }
    if (state.busy) {
      return;
    }
    state.busy = true;
    ui.send.disabled = true;
    ui.sendLabel.textContent = "Running";
    ui.error.hidden = true;
    ui.text.removeAttribute("aria-invalid");
    try {
      const result = await client.understand(text, state.pack);
      tip.hide();
      const { sections, drawPath } = renderResult(ui.result, result, tip, actions);
      state.drawPath = drawPath;
      pathObserver.disconnect();
      const grid = ui.result.querySelector(".c-path");
      if (grid) {
        pathObserver.observe(grid);
      }
      const modelParts = renderModel(ui.model, result);
      ui.status.textContent = `${lower(result.intent.id)} · ${result.route === "HUMAN_PRIORITY" ? "person first" : result.route.toLowerCase()} · ${ms(result.timing_ms.total)} ms · ${client.live ? "Live" : "Replay"}`;
      if (opts.scroll) {
        ui.head.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      }
      reveal(sections, modelParts, opts.instant);
    } catch (error) {
      ui.status.textContent = "The last request failed";
      showError(error);
    } finally {
      state.busy = false;
      ui.send.disabled = false;
      ui.sendLabel.textContent = "Run";
    }
  }

  ui.form.addEventListener("submit", (event) => {
    event.preventDefault();
    run({ scroll: stacked.matches });
  });
  ui.text.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      run({ scroll: stacked.matches });
    }
  });

  // ---------------------------------------------------------------- tabs
  const tabs = $$("[role=tab]");
  function selectTab(id, opts = {}) {
    id = ALIAS[id] || id;
    if (!TABS.includes(id)) {
      id = "live";
    }
    const changed = id !== state.tab;
    if (!changed && !opts.force && !opts.focusPanel) {
      return;
    }
    state.tab = id;
    tip.hide();
    document.documentElement.dataset.tab = id;
    for (const tab of tabs) {
      const on = tab.dataset.tab === id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      $("#view-" + tab.dataset.tab).hidden = !on;
    }
    const view = $("#view-" + id);
    if (changed && !reduced && !opts.initial) {
      gsap.fromTo(view, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out", clearProps: "transform,opacity,visibility" });
    }
    if (!opts.quiet) {
      setParam("tab", id === "live" ? null : id);
      if (id !== "live") {
        setParam("sample", null);
      } else if (state.sample) {
        setParam("sample", state.sample);
      }
    }
    if (changed && !opts.initial) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    if (opts.focusPanel) {
      view.focus({ preventScroll: true });
    }
    if (id === "live" && state.drawPath) {
      requestAnimationFrame(() => state.drawPath());
    }
    if (id === "packs") {
      refreshPacks();
      renderCompare($("[data-compare]"), client, reduced);
    }
    if (id === "benchmark") {
      renderBenchmark($("[data-bench]"), client, reduced);
    }
    if (id === "review") {
      loadReview();
    }
  }

  function loadReview() {
    renderInsights($("[data-insights]"), client, state.pack, reduced);
    renderReview(
      $("[data-review]"),
      client,
      state.pack,
      state.focusReview,
      {
        rerun(text) {
          ui.text.value = text;
          markSample();
          selectTab("live");
          run();
        },
        connect: openDialog,
      },
      reduced,
    );
    state.focusReview = null;
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab.dataset.tab));
    tab.addEventListener("keydown", (event) => {
      const keys = {
        ArrowRight: tabs[(i + 1) % tabs.length],
        ArrowLeft: tabs[(i - 1 + tabs.length) % tabs.length],
        Home: tabs[0],
        End: tabs[tabs.length - 1],
      };
      const next = keys[event.key];
      if (!next) {
        return;
      }
      event.preventDefault();
      next.focus();
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
      selectTab(next.dataset.tab);
    });
  });
  $("[data-review-refresh]").addEventListener("click", loadReview);

  // ---------------------------------------------------------------- boot
  await client.connect(initialBase());
  paintConnection();
  await refreshPacks();

  const params = new URLSearchParams(location.search);
  const tabParam = ALIAS[params.get("tab")] || params.get("tab");
  const sampleParam = params.get("sample");
  const deep = samples.find((s) => s.id === sampleParam);
  if (sampleParam && !deep) {
    setParam("sample", null);
  }
  const first = TABS.includes(tabParam) ? tabParam : "live";
  if (params.get("tab") && params.get("tab") !== first) {
    setParam("tab", first === "live" ? null : first);
  }
  const start = deep || samples.find((s) => s.pack === state.pack) || samples[0];
  ui.text.value = shown.get(start.id);
  setPack(start.pack);
  markSample();
  if (deep) {
    revealSample(deep.id);
  }
  selectTab(first, { initial: true, quiet: true });
  await run({ instant: first !== "live" });
}
