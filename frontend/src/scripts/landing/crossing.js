// S1: one real message crosses the eight stages. Pinned, scrubbed, snapped.
// Markup and CSS hold the final state; this file sets the start state and
// builds one reversible timeline (stage k transitions during [k, k + 0.5]).
import { $, $$, token, offsetIn, drop, path, mastHeight, debounce } from "./util.js";

const N = 8;

// Geometry: intent and route connectors, measured on setup and refresh.
export function createGeometry(scene) {
  const track = $("[data-track]", scene);
  const svg = $("[data-slip-svg]", scene);
  const slip = $("[data-slip]", scene);
  const msg = $("[data-msg]", scene);
  const rz = $("[data-rz]", scene);
  const conceptNodes = $$("[data-concept]", scene);
  const intentNode = $("[data-node-intent]", scene);
  const routeNodes = $$("[data-route]", scene);

  const g = { iLinks: [], rLinks: [], shifts: new Array(N).fill(0), lift: 0 };
  svg.replaceChildren();
  for (const node of conceptNodes) {
    if (node.classList.contains("is-signal")) {
      g.iLinks.push({ node, p: path(svg, "il", true) });
    }
  }
  for (const r of routeNodes) {
    g.rLinks.push({ node: r, p: path(svg, r.classList.contains("is-on") ? "rl" : "rl is-quiet", true) });
  }

  g.measure = () => {
    const tw = track.offsetWidth;
    const th = track.offsetHeight;
    svg.setAttribute("width", tw);
    svg.setAttribute("height", th);
    svg.setAttribute("viewBox", `0 0 ${tw} ${th}`);

    const it = offsetIn(intentNode, track);
    for (const l of g.iLinks) {
      const n = offsetIn(l.node, track);
      l.p.setAttribute("d", drop(n.x + n.w / 2, n.y + n.h, it.x + it.w / 2, it.y));
    }
    // Branches leave below the whole intent row (meter and badge may wrap under the node).
    const row = offsetIn(intentNode.parentElement, track);
    for (const l of g.rLinks) {
      const n = offsetIn(l.node, track);
      l.p.setAttribute("d", drop(it.x + it.w / 2, row.y + row.h, n.x + n.w / 2, n.y));
    }

    // How far the track must slide up so each stage's focus is in view.
    const cs = getComputedStyle(slip);
    const inner = slip.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const bottomOf = (el) => {
      const o = offsetIn(el, track);
      return o.y + o.h;
    };
    const focus = [msg, msg, msg, msg, msg, $("[data-rz-concepts]", rz), $("[data-rz-intent]", rz), rz];
    // Before the results exist, the message rests in the middle of the slip.
    const m = offsetIn(msg, track);
    g.lift = Math.max(0, Math.round((inner - m.h) / 2 - m.y - 8));
    let prev = 0;
    g.shifts = focus.map((el) => {
      const over = bottomOf(el) - inner;
      prev = Math.max(prev, over > 2 ? Math.ceil(over) + 4 : 0);
      return prev;
    });
  };
  return g;
}

export function initCrossing(gsap, ScrollTrigger) {
  const scene = $("[data-cx]");
  if (!scene) {
    return;
  }
  const stages = JSON.parse($("[data-cx-stages]").textContent);
  const msg = $("[data-msg]", scene);
  const track = $("[data-track]", scene);
  const ws = $$(".w", msg);
  const wsBy = (pred) => ws.filter(pred);
  const parts = (list) => list.flatMap((w) => [$(".w-box", w), $(".w-lab", w)]);
  const g = createGeometry(scene);
  g.measure();

  const ink = token("--ink");
  const ink2 = token("--ink-2");
  const onNight = token("--on-night");
  const paper2 = token("--paper-2");
  const line = token("--line");

  const ur = wsBy((w) => w.dataset.lid === "UR");
  const oth = wsBy((w) => w.dataset.lid === "OTH" && !w.classList.contains("w-pii"));
  const pii = wsBy((w) => w.classList.contains("w-pii"));
  const changed = wsBy((w) => w.classList.contains("w-ch"));
  const unknown = wsBy((w) => w.classList.contains("w-unk"));
  const ents = wsBy((w) => w.classList.contains("w-ent"));
  const conceptIdx = new Set($$("[data-concept]", scene).flatMap((n) => n.dataset.tokens.split(",").map(Number)));
  const inConcept = wsBy((w) => conceptIdx.has(Number(w.dataset.w)));
  const not = (set) => ws.filter((w) => !set.includes(w));

  const conceptNodes = $$("[data-concept]", scene);
  const quietConcepts = conceptNodes.filter((n) => !n.classList.contains("is-signal"));
  const intentRow = $("[data-rz-intent]", scene);
  const meterBar = $("[data-meter]", scene);
  const conf = Number((meterBar.style.transform.match(/scaleX\(([\d.]+)\)/) || [])[1] || 1);
  const routeNodes = $$("[data-route]", scene);
  const routeOn = routeNodes.find((n) => n.classList.contains("is-on"));
  const action = $("[data-rz-action]", scene);
  const rawEls = changed.map((w) => $(".w-raw", w));

  // ---- start state ----
  rawEls.forEach((el) => (el.textContent = el.dataset.raw));
  gsap.set($$(".w-frame, .w-dash, .w-fill", msg), { opacity: 0 });
  gsap.set($$(".w-box", msg), { color: ink });
  gsap.set($$(".w-lid, .w-entl", msg), { opacity: 0 });
  gsap.set($$(".w-dot", msg), { scaleX: 0 });
  gsap.set($$(".w-dots", msg), { opacity: 1 });
  gsap.set($$(".w-chip", msg), { opacity: 0, scale: 0.6 });
  gsap.set([...conceptNodes, ...Array.from(intentRow.children), ...routeNodes, action], { autoAlpha: 0, y: 8 });
  gsap.set(quietConcepts, { borderColor: ink, color: ink });
  gsap.set(meterBar, { scaleX: 0 });
  gsap.set(routeOn, { backgroundColor: paper2, color: ink2, borderColor: line });
  const allPaths = [...g.iLinks.map((l) => l.p), ...g.rLinks.map((l) => l.p)];
  gsap.set($$(".w-ul", msg), { scaleX: 0 });
  gsap.set(allPaths, { attr: { "stroke-dasharray": "1 1", "stroke-dashoffset": 1 } });
  const draw = (els, at, dur = 0.4, stagger = 0.04) => tl.to(els, { attr: { "stroke-dashoffset": 0 }, duration: dur, stagger, ease: "power1.inOut" }, at);
  const show = (els, at, dur = 0.35, stagger = 0.04) => tl.to(els, { autoAlpha: 1, y: 0, duration: dur, stagger, ease: "power2.out" }, at);
  // Spotlight: the tokens a stage works on stay at full ink, the rest step back.
  const focus = (list, at) => {
    tl.to(parts(list), { opacity: 1, duration: 0.3 }, at);
    const rest = not(list);
    if (rest.length) {
      tl.to(parts(rest), { opacity: 0.28, duration: 0.3 }, at);
    }
  };
  const shift = (k, at) => tl.to(track, { y: () => -g.shifts[k], duration: 0.5, ease: "power2.inOut" }, at);

  const tl = gsap.timeline({ defaults: { ease: "none" }, paused: true });

  // 01 Ingest: the sentence separates into token boxes.
  tl.to($$(".w:not(.w-pii) .w-frame", msg), { opacity: 1, duration: 0.4, stagger: 0.012 }, 0.05);

  // 02 Privacy: everything else steps back, the CNIC dots collapse into a mask.
  focus(pii, 1);
  tl.to($$(".w-dots", msg), { opacity: 0, scaleX: 0.35, transformOrigin: "0% 50%", duration: 0.35, ease: "power2.in" }, 1.05)
    .to($$(".w-chip", msg), { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, 1.25);

  // 03 Language: shapes and labels.
  focus(ws, 2);
  tl.to(ur.map((w) => $(".w-fill", w)), { opacity: 1, duration: 0.35, stagger: 0.015 }, 2.05)
    .to(ur.map((w) => $(".w-box", w)), { color: onNight, duration: 0.35, stagger: 0.015 }, 2.05)
    .to(oth.map((w) => $(".w-frame", w)), { opacity: 0, duration: 0.3 }, 2.05)
    .to(oth.map((w) => $(".w-dash", w)), { opacity: 1, duration: 0.3 }, 2.05)
    .to(oth.map((w) => $(".w-box", w)), { color: ink2, duration: 0.3 }, 2.05)
    .to($$(".w-lid", msg), { opacity: 1, duration: 0.3, stagger: 0.012 }, 2.15);

  // 04 Normalise: respell in place; the unseen word is marked for review.
  focus([...changed, ...unknown], 3);
  rawEls.forEach((el, k) => {
    tl.to(el, { scrambleText: { text: el.dataset.norm, chars: "lowerCase", speed: 0.5 }, duration: 0.45 }, 3.05 + k * 0.05);
  });
  tl.to($$(".w-dot", msg), { scaleX: 1, duration: 0.35, ease: "power2.out" }, 3.15);

  // 05 Entities: money and wallet resolve under their words.
  focus(ents, 4);
  tl.to(ents.map((w) => $(".w-lid", w)), { opacity: 0, duration: 0.2 }, 4.05)
    .to(ents.map((w) => $(".w-entl", w)), { opacity: 1, duration: 0.35 }, 4.15);

  // 06 Concepts: phrases underline and drop to concept nodes.
  focus(inConcept, 5);
  tl.fromTo(msg, { y: () => g.lift }, { y: 0, duration: 0.3, ease: "power2.inOut", immediateRender: true }, 5);
  shift(5, 5);
  tl.to($$(".w-ul", msg), { scaleX: 1, duration: 0.25, stagger: 0.04, ease: "power2.out" }, 5.2);
  show(conceptNodes, 5.3, 0.3, 0.06);

  // 07 Intent: the signalling concepts converge on one intent.
  shift(6, 6);
  tl.to(quietConcepts, { borderColor: line, color: ink2, duration: 0.3 }, 6.02);
  draw(g.iLinks.map((l) => l.p), 6.05, 0.35, 0.04);
  show(Array.from(intentRow.children), 6.3, 0.3, 0.05);
  tl.to(meterBar, { scaleX: conf, duration: 0.35, ease: "power2.out" }, 6.35);

  // 08 Route: three branches; one is taken.
  shift(7, 7);
  draw(g.rLinks.map((l) => l.p), 7.05, 0.3, 0.05);
  show(routeNodes, 7.2, 0.25, 0.05);
  tl.to(routeOn, { backgroundColor: ink, color: onNight, borderColor: ink, duration: 0.25 }, 7.4);
  show(action, 7.45, 0.3);
  tl.to({}, { duration: 0.5 }, 7.5);

  // ---- left column + stat card ----
  const count = $("[data-cx-n]", scene);
  const h = $("[data-cx-h]", scene);
  const p = $("[data-cx-p]", scene);
  const items = $$("[data-cx-list] li", scene);
  const sLabel = $("[data-stat-label]", scene);
  const sNum = $("[data-stat-num]", scene);
  const sCap = $("[data-stat-cap]", scene);
  const dots = $$("[data-dots] li", scene);
  let cur = -1;

  const swap = (els, write) => {
    gsap.killTweensOf(els);
    gsap.to(els, {
      autoAlpha: 0,
      y: -6,
      duration: 0.14,
      ease: "power1.in",
      onComplete: () => {
        write();
        gsap.fromTo(els, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "expo.out" });
      },
    });
  };
  const setStage = (i, instant = false) => {
    if (i === cur) {
      return;
    }
    cur = i;
    const s = stages[i];
    const write = () => {
      count.textContent = s.n;
      h.textContent = s.h;
      p.textContent = s.p;
    };
    const writeStat = () => {
      sLabel.textContent = s.label;
      sNum.textContent = s.num;
      sCap.textContent = s.cap;
    };
    if (instant) {
      write();
      writeStat();
    } else {
      swap([h, p], write);
      count.textContent = s.n;
      swap([sNum, sCap, sLabel], writeStat);
    }
    items.forEach((li, k) => (k === i ? li.setAttribute("aria-current", "step") : li.removeAttribute("aria-current")));
    dots.forEach((d, k) => {
      d.classList.toggle("is-done", k < i);
      d.classList.toggle("is-now", k === i);
    });
  };
  setStage(0, true);

  tl.eventCallback("onUpdate", () => {
    setStage(Math.min(N - 1, Math.max(0, Math.floor(tl.time() + 1e-4))));
  });

  const snaps = [0, ...Array.from({ length: N }, (_, i) => (i + 0.75) / N), 1];
  const st = ScrollTrigger.create({
    trigger: scene,
    start: () => `top ${mastHeight()}px`,
    end: () => "+=" + Math.round(window.innerHeight * (N - 1)),
    pin: true,
    scrub: 0.8,
    animation: tl,
    invalidateOnRefresh: true,
    snap: { snapTo: snaps, duration: { min: 0.25, max: 0.7 }, delay: 0.1, ease: "power2.inOut" },
  });

  // Clicking a step scrolls to that stage's resting point.
  $$("[data-cx-step]", scene).forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.cxStep);
      const y = st.start + ((i + 0.75) / N) * (st.end - st.start);
      window.scrollTo({ top: Math.round(y), behavior: "smooth" });
    });
  });

  // Re-measure geometry before every refresh (resize, fonts).
  ScrollTrigger.addEventListener("refreshInit", () => g.measure());
  return { tl, st };
}

// Static mode (reduced motion): final state, connectors fully drawn.
export function staticCrossing() {
  const scene = $("[data-cx]");
  if (!scene) {
    return;
  }
  const g = createGeometry(scene);
  g.measure();
  window.addEventListener("resize", debounce(() => g.measure()));
}
