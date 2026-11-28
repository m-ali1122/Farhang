// Console controller: connection, packs, samples, runs, tabs, deep links.
import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { $, $$, h, clear } from "../../lib/dom.js";
import { createClient, initialBase, samples } from "../../lib/api.js";
import { shapeData, words, STAGES } from "../../lib/view.js";
import { createMorph } from "../gl/morph.js";
import { prefersReducedMotion } from "../gl/stipple.js";
import { renderResult, createTip } from "./live.js";
import { renderModel } from "./model.js";
import { renderPacks, renderCompare, renderBenchmark, renderInsights, renderReview, renderGraph, packName } from "./panels.js";

gsap.registerPlugin(ScrambleTextPlugin, DrawSVGPlugin);

const PACK_KEY = "farhang.pack";
const TAB_IDS = ["live", "packs", "benchmark", "insights"];
const STEP = 0.32;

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
  const reduced = prefersReducedMotion();
  const stacked = window.matchMedia("(max-width: 1099px)");
  const client = createClient();
  const tip = createTip($("[data-tip]"));
  const state = { pack: readPack(), packs: [], focusReview: null, busy: false, tab: "live", sample: null, tl: null, observers: [] };
  const ui = {
    mast: $(".mast"),
    main: $("#main"),
    form: $("[data-compose]"),
    text: $("#msg"),
    send: $("[data-send]"),
    sendLabel: $("[data-send-label]"),
    select: $("[data-pack-select]"),
    error: $("[data-error]"),
    samples: $("[data-samples]"),
    result: $("[data-result]"),
    model: $("[data-model]"),
    status: $("[data-status]"),
    head: $("[data-layer-head]"),
    rail: $("[data-rail]"),
    railFill: $("[data-rail-fill]"),
    activePack: $("[data-active-pack]"),
    packPill: $("[data-pack-pill]"),
    conn: $("[data-conn]"),
    connMode: $("[data-conn-mode]"),
    connSub: $("[data-conn-sub]"),
    dialog: $("[data-conn-dialog]"),
    dialogMode: $("[data-dialog-mode]"),
    connInput: $("[data-conn-input]"),
    connError: $("[data-conn-error]"),
    connSubmit: $("[data-conn-submit]"),
    drawer: $("[data-drawer]"),
    scrim: $("[data-scrim]"),
  };
  const railItems = $$("[data-stage]", ui.rail);

  // Sticky offsets follow the real masthead height.
  const setMast = () => document.documentElement.style.setProperty("--mast-h", ui.mast.offsetHeight + "px");
  new ResizeObserver(setMast).observe(ui.mast);
  setMast();

  let morph = null;
  try {
    morph = createMorph(
      $("[data-layer-gl]"),
      { masked: 0, lid: { UR: 0.5, EN: 0.3, OTH: 0.2 }, entities: 0, concepts: 0, route: "HANDLE" },
      { count: window.innerWidth < 760 ? 3200 : 5200 },
    );
  } catch {
    $("[data-layer-gl]").remove();
  }
  const lastStage = () => (morph ? morph.count - 1 : 7);

  // ------------------------------------------------------------ connection
  function paintConnection() {
    const s = client.status();
    ui.conn.dataset.mode = s.mode;
    const recorded = new Date(s.recordedAt);
    const day = recorded.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    if (s.mode === "live") {
      const host = s.base.replace(/^https?:\/\//, "");
      ui.connMode.textContent = "Live";
      ui.connSub.textContent = host;
      ui.conn.setAttribute("aria-label", `Live API at ${host}. Change connection.`);
    } else {
      ui.connMode.textContent = "Replay";
      ui.connSub.textContent = day;
      ui.conn.setAttribute("aria-label", `Replay of responses recorded ${recorded.toDateString()}. Connect an API.`);
    }
    ui.conn.title = s.reason || (s.mode === "live" ? "Connected to the live API" : "Replaying real responses recorded from the API");
    const long = recorded.toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
    clear(
      ui.dialogMode,
      h("span", { class: "dm-dot", dataset: { mode: s.mode }, "aria-hidden": "true" }),
      s.mode === "live"
        ? h("span", {}, h("b", {}, "Live"), ` · ${s.base}`)
        : h("span", {}, h("b", {}, "Replay"), ` · recorded ${long} UTC · ${s.commit}`),
    );
  }

  function openDialog() {
    ui.connInput.value = client.status().base;
    ui.connError.hidden = true;
    ui.connInput.removeAttribute("aria-invalid");
    paintConnection();
    ui.dialog.showModal();
    if (!reduced) {
      gsap.fromTo(ui.dialog, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: "power3.out" });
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
      dialogError("Enter the API address, for example http://127.0.0.1:8000, or choose Use replay.");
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
    dialogError(`${s.reason || "Could not connect."} Check the address and that the API allows this origin, or use replay.`);
  });
  $("[data-conn-replay]").addEventListener("click", async () => {
    await client.connect("");
    paintConnection();
    ui.dialog.close();
    await afterConnect();
  });

  async function afterConnect() {
    await refreshPacks();
    selectTab(state.tab, { quiet: true, reload: true });
  }

  // ------------------------------------------------------------ packs
  function setPack(id) {
    state.pack = id;
    writePack(id);
    ui.activePack.textContent = id;
    ui.packPill.title = `Active pack: ${packName(id)}. Open the Packs view.`;
    if ([...ui.select.options].some((o) => o.value === id)) {
      ui.select.value = id;
    }
  }

  async function refreshPacks() {
    state.packs = await renderPacks(
      $("[data-pack-cards]"),
      client,
      state.pack,
      async (id) => {
        setPack(id);
        await refreshPacks();
      },
      true,
    );
    const ids = state.packs.map((p) => p.id);
    clear(ui.select, ...ids.map((id) => h("option", { value: id }, id)));
    if (!ids.includes(state.pack) && ids.length) {
      setPack(ids.includes("ur-roman-en") ? "ur-roman-en" : ids[0]);
    }
    setPack(state.pack);
  }

  ui.select.addEventListener("change", () => {
    setPack(ui.select.value);
    markSample();
  });
  ui.packPill.addEventListener("click", () => selectTab("packs", { focusPanel: true }));

  // ------------------------------------------------------------ samples
  const sampleButtons = new Map();
  for (const s of samples) {
    const button = h(
      "button",
      { type: "button", class: "sample", "aria-pressed": "false", dataset: { id: s.id } },
      h("span", { class: "sample-label" }, s.label),
      h("span", { class: "sample-text" }, s.text),
      h("span", { class: "sample-pack" }, packName(s.pack)),
    );
    button.addEventListener("click", () => {
      loadSample(s);
      run({ scroll: stacked.matches });
    });
    sampleButtons.set(s.id, button);
    ui.samples.append(h("li", {}, button));
  }

  function markSample() {
    const text = ui.text.value.trim();
    const hit = samples.find((s) => s.text === text && s.pack === state.pack);
    state.sample = hit ? hit.id : null;
    for (const [id, b] of sampleButtons) {
      b.setAttribute("aria-pressed", String(id === state.sample));
    }
  }

  function loadSample(s) {
    ui.text.value = s.text;
    setPack(s.pack);
    markSample();
    setParam("sample", s.id);
    const b = sampleButtons.get(s.id);
    if (b && b.parentElement) {
      const list = ui.samples;
      if (list.scrollWidth > list.clientWidth + 4) {
        list.scrollTo({ left: b.parentElement.offsetLeft - 16, behavior: reduced ? "auto" : "smooth" });
      }
    }
  }

  ui.text.addEventListener("input", () => {
    const before = state.sample;
    markSample();
    if (before && !state.sample) {
      setParam("sample", null);
    }
  });

  // ------------------------------------------------------------ drawer
  let lastFocus = null;
  function openDrawer(surface) {
    lastFocus = document.activeElement;
    tip.hide();
    ui.drawer.hidden = false;
    ui.scrim.hidden = false;
    ui.main.inert = true;
    ui.mast.inert = true;
    renderGraph($("[data-drawer-body]"), $("[data-drawer-title]"), client, surface, state.pack);
    if (!reduced) {
      gsap.fromTo(ui.drawer, { xPercent: 100 }, { xPercent: 0, duration: 0.5, ease: "expo.out" });
      gsap.fromTo(ui.scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 });
    }
    $("[data-drawer-close]").focus();
  }
  function closeDrawer() {
    if (ui.drawer.hidden) {
      return;
    }
    const done = () => {
      ui.drawer.hidden = true;
      ui.scrim.hidden = true;
      ui.main.inert = false;
      ui.mast.inert = false;
      if (lastFocus && lastFocus.isConnected) {
        lastFocus.focus();
      }
    };
    if (reduced) {
      done();
      return;
    }
    gsap.to(ui.scrim, { autoAlpha: 0, duration: 0.25 });
    gsap.to(ui.drawer, { xPercent: 100, duration: 0.35, ease: "power3.in", onComplete: done });
  }
  $("[data-drawer-close]").addEventListener("click", closeDrawer);
  ui.scrim.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !ui.drawer.hidden) {
      event.preventDefault();
      closeDrawer();
    }
    if (event.key === "Escape") {
      tip.hide();
    }
  });
  ui.drawer.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") {
      return;
    }
    const focusables = $$("button, a[href], input, select, [tabindex='0']", ui.drawer).filter((el) => !el.disabled && el.offsetParent !== null);
    if (!focusables.length) {
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const actions = {
    graph: openDrawer,
    review(result) {
      state.focusReview = result.message_id;
      selectTab("insights", { focusPanel: false });
    },
  };

  // ------------------------------------------------------------ errors
  function showError(error) {
    const id = error.requestId ? ` Request ${error.requestId}.` : "";
    clear(ui.error, h("span", {}, error.detail || "Service unavailable. Retry.", id));
    if (error.code === "replay_miss") {
      ui.error.append(" ", h("button", { type: "button", class: "link", onclick: openDialog }, "Connect an API"));
    }
    ui.error.hidden = false;
    ui.result.classList.add("is-stale");
  }

  // ------------------------------------------------------------ rail
  function railReset(result) {
    railItems.forEach((li, i) => {
      li.classList.remove("is-on", "is-current");
      const key = STAGES[i].key;
      const ms = result ? result.timing_ms[key] : undefined;
      $("[data-rail-ms]", li).textContent = ms !== undefined ? `${ms < 0.1 ? ms.toFixed(3) : ms.toFixed(2)} ms` : "";
    });
    ui.rail.dataset.done = "false";
    gsap.set(ui.railFill, { scaleX: 0 });
  }

  function railStage(i) {
    railItems.forEach((li, k) => {
      li.classList.toggle("is-on", k <= i);
      li.classList.toggle("is-current", k === i);
    });
    ui.rail.dataset.caption = `${i + 1}/8 · ${STAGES[i].name}`;
  }

  function railDone(result) {
    if (result) {
      ui.rail.dataset.caption = `All 8 stages · ${result.timing_ms.total} ms`;
    }
    railItems.forEach((li) => li.classList.add("is-on"));
    railItems.forEach((li) => li.classList.remove("is-current"));
    ui.rail.dataset.done = "true";
    gsap.set(ui.railFill, { scaleX: 1 });
  }

  // Scroll-spy: the rail marks the section currently under the rail.
  let spy = null;
  function watchSections(sections) {
    if (spy) {
      spy.disconnect();
    }
    spy = new IntersectionObserver(
      (entries) => {
        if (ui.rail.dataset.done !== "true") {
          return;
        }
        for (const e of entries) {
          if (!e.isIntersecting) {
            continue;
          }
          const i = Number(e.target.dataset.i);
          const stage = i === 0 ? 1 : i === 7 ? 7 : i + 1;
          railItems.forEach((li, k) => li.classList.toggle("is-here", k === stage));
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    sections.forEach((s) => spy.observe(s));
  }

  ui.rail.addEventListener("click", (event) => {
    const a = event.target.closest("a");
    if (!a) {
      return;
    }
    const target = document.querySelector(a.getAttribute("href"));
    if (!target) {
      return;
    }
    event.preventDefault();
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });

  function whenVisible(el, fn) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          fn();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    state.observers.push(io);
  }

  // ------------------------------------------------------------ reveal
  function reveal(parts, modelParts, result, instant) {
    if (state.tl) {
      state.tl.kill();
    }
    state.observers.forEach((io) => io.disconnect());
    state.observers = [];
    const sections = parts.map((p) => p.el);
    railReset(result);
    watchSections(sections);
    if (morph) {
      morph.setData(shapeData(result));
    }
    if (reduced || instant) {
      railDone(result);
      if (morph) {
        morph.setStage(lastStage());
      }
      parts.forEach((p) => p.play(true));
      return;
    }
    if (morph) {
      morph.setStage(0);
    }
    gsap.set(sections, { autoAlpha: 0, y: 18 });
    gsap.set(modelParts, { autoAlpha: 0, y: 12 });
    const tl = gsap.timeline({ onComplete: () => railDone(result) });
    state.tl = tl;
    const proxy = { s: 0 };
    tl.to(proxy, { s: lastStage(), duration: STEP * 8, ease: "power1.inOut", onUpdate: () => morph && morph.setStage(proxy.s) }, 0);
    tl.to(ui.railFill, { scaleX: 1, duration: STEP * 8, ease: "none" }, 0);
    for (let i = 0; i < 8; i++) {
      const at = i * STEP;
      tl.call(() => railStage(i), null, at);
      const show = i === 0 ? [] : i === 7 ? [6, 7] : [i - 1];
      show.forEach((k, j) => {
        tl.to(sections[k], { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out" }, at + j * 0.12);
        tl.call(() => whenVisible(sections[k], () => parts[k].play(false)), null, at + j * 0.12);
      });
    }
    tl.to(modelParts, { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out", stagger: 0.07 }, STEP * 8 - 0.1);
  }

  // ------------------------------------------------------------ run
  async function run(opts = {}) {
    const text = ui.text.value.trim();
    if (!text) {
      clear(ui.error, "Type a message or pick a sample.");
      ui.error.hidden = false;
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
    ui.status.textContent = "Running…";
    if (opts.scroll) {
      ui.head.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
    try {
      const result = await client.understand(text, state.pack);
      ui.result.classList.remove("is-stale");
      const parts = renderResult(ui.result, result, text, tip, actions);
      const modelParts = renderModel(ui.model, result);
      ui.status.textContent = `${words(result.intent.id)} · ${result.route} · ${result.timing_ms.total} ms${client.live ? "" : " · replay"}`;
      reveal(parts, modelParts, result, opts.instant);
    } catch (error) {
      ui.status.textContent = "Last request failed";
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

  // ------------------------------------------------------------ tabs
  const tabs = $$("[role=tab]");
  function selectTab(id, opts = {}) {
    if (!TAB_IDS.includes(id)) {
      id = "live";
    }
    const changed = id !== state.tab;
    state.tab = id;
    tip.hide();
    for (const tab of tabs) {
      const on = tab.dataset.tab === id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      $("#view-" + tab.dataset.tab).hidden = !on;
    }
    const view = $("#view-" + id);
    if (changed && !reduced && !opts.initial) {
      gsap.fromTo(view, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "power3.out", clearProps: "transform" });
    }
    if (!opts.quiet) {
      setParam("tab", id === "live" && opts.initial ? null : id);
    }
    if (changed && !opts.initial) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    if (opts.focusPanel) {
      view.focus({ preventScroll: true });
    }
    if (id === "packs") {
      refreshPacks();
      renderCompare($("[data-compare]"), client, reduced);
    }
    if (id === "benchmark") {
      renderBenchmark($("[data-bench]"), client, reduced);
    }
    if (id === "insights") {
      loadInsights();
    }
  }

  function loadInsights() {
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
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab.dataset.tab));
    tab.addEventListener("keydown", (event) => {
      let next = null;
      if (event.key === "ArrowRight") {
        next = tabs[(i + 1) % tabs.length];
      } else if (event.key === "ArrowLeft") {
        next = tabs[(i - 1 + tabs.length) % tabs.length];
      } else if (event.key === "Home") {
        next = tabs[0];
      } else if (event.key === "End") {
        next = tabs[tabs.length - 1];
      }
      if (!next) {
        return;
      }
      event.preventDefault();
      next.focus();
      selectTab(next.dataset.tab);
    });
  });
  $("[data-review-refresh]").addEventListener("click", loadInsights);

  // ------------------------------------------------------------ boot
  await client.connect(initialBase());
  paintConnection();
  await refreshPacks();

  const params = new URLSearchParams(location.search);
  const tabParam = params.get("tab");
  const sampleParam = params.get("sample");
  const deepSample = samples.find((s) => s.id === sampleParam);
  const firstTab = TAB_IDS.includes(tabParam) ? tabParam : "live";
  state.tab = null;
  selectTab(firstTab, { initial: true, quiet: true });
  if (sampleParam && !deepSample) {
    setParam("sample", null);
  }
  const start = deepSample || samples.find((s) => s.pack === state.pack) || samples[0];
  ui.text.value = start.text;
  setPack(start.pack);
  markSample();
  // With no deep link, the first run lands in place so the console is never empty.
  await run({ instant: firstTab !== "live" });
}
