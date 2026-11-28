import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { $, $$, relRect, vCurve, svgPath, onWidthChange } from "./util.js";

// Timeline units: each stage is a 1-unit transformation followed by a hold.
const LEAD = 0.3;
const STEP = 1.5;
const MOVE = 1;
const TAIL = 0.7;
const startOf = (k) => LEAD + k * STEP;
const labelOf = (k) => startOf(k) + MOVE;

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function hexToRgba(hex, alpha) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// The crossing: one recorded message, physically transformed stage by stage.
export function initCrossing({ reduced, mastHeight }) {
  const section = $("[data-crossing]");
  if (!section) {
    return;
  }
  const railItems = $$("[data-rail] li", section);
  const steps = $$(".x-step", section);

  if (reduced) {
    for (const button of $$("[data-goto]", section)) {
      button.addEventListener("click", () => {
        steps[Number(button.dataset.goto)].scrollIntoView({ block: "start" });
      });
    }
    return;
  }

  section.dataset.motion = "";
  const pin = $("[data-x-pin]", section);
  const stage = $("[data-x-stage]", section);
  const msg = $("[data-msg]", section);
  const tokens = $$(".xt", msg);
  const wires = $("[data-wires]", section);
  const nodes = $$(".xc", section);
  const intent = $("[data-intent]", section);
  const confFill = $("[data-conf]", section);
  const confNum = $("[data-conf-n]", section);
  const routeLines = $$("[data-route-line]", section);
  const pills = $$(".xr", section);
  const action = $("[data-action]", section);
  const railFill = $("[data-rail-fill]", section);
  const rows = $$(".lr", section);
  const big = $("[data-big]", section);
  const unit = $("[data-unit]", section);
  const ledgerRows = rows.filter((r) => !r.classList.contains("lr-total"));
  const last = steps.length - 1;
  const total = labelOf(last) + TAIL;

  const colors = {
    ink: css("--ink"),
    paper: css("--paper"),
    onInk: css("--on-ink"),
    soft: css("--ink-soft"),
    rule: css("--rule"),
  };

  let current = -1;
  let counterTween = null;
  let wirePaths = [];
  let trigger = null;
  let ctx = null;

  // Places each concept node under its phrase, without overlaps.
  function layoutNodes() {
    const list = nodes[0] && nodes[0].parentElement;
    if (!list) {
      return;
    }
    const width = list.getBoundingClientRect().width;
    const gap = 10;
    const items = nodes.map((node) => {
      const ids = node.dataset.tokens.split(",");
      const rects = ids.map((i) => $(`.xt[data-i="${i}"] .xt-box`, msg)).filter(Boolean).map((b) => relRect(b, list));
      const lastTop = rects[rects.length - 1].top;
      const row = rects.filter((r) => Math.abs(r.top - lastTop) < 4);
      const cx = (Math.min(...row.map((r) => r.left)) + Math.max(...row.map((r) => r.right))) / 2;
      return { node, w: node.offsetWidth, cx };
    });
    items.sort((a, b) => a.cx - b.cx);
    const needed = items.reduce((sum, it) => sum + it.w + gap, 0);
    const rows = needed > width ? [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)] : [items];
    const rowH = Math.max(...items.map((it) => it.node.offsetHeight)) + 10;
    rows.forEach((row, r) => {
      let edge = 0;
      for (const it of row) {
        it.left = Math.max(edge, Math.min(width - it.w, it.cx - it.w / 2));
        edge = it.left + it.w + gap;
      }
      edge = width;
      for (let i = row.length - 1; i >= 0; i--) {
        const it = row[i];
        it.left = Math.min(it.left, edge - it.w);
        edge = it.left - gap;
      }
      for (const it of row) {
        it.node.style.left = `${Math.max(0, it.left).toFixed(1)}px`;
        it.node.style.top = `${r * rowH}px`;
      }
    });
  }

  function layoutWires() {
    layoutNodes();
    const host = relRect(stage, stage);
    wires.setAttribute("viewBox", `0 0 ${host.width.toFixed(1)} ${host.height.toFixed(1)}`);
    nodes.forEach((node, n) => {
      const ids = node.dataset.tokens.split(",");
      const boxes = ids.map((i) => $(`.xt[data-i="${i}"] .xt-box`, msg)).filter(Boolean);
      if (!boxes.length) {
        return;
      }
      const rects = boxes.map((b) => relRect(b, stage));
      const lastRow = rects.filter((r) => Math.abs(r.top - rects[rects.length - 1].top) < 4);
      const sx = (Math.min(...lastRow.map((r) => r.left)) + Math.max(...lastRow.map((r) => r.right))) / 2;
      const sy = Math.max(...rects.map((r) => r.bottom)) + 9;
      const nr = relRect(node, stage);
      const dy = Number(gsap.getProperty(node, "y")) || 0;
      const dx = Number(gsap.getProperty(node, "x")) || 0;
      wirePaths[n].setAttribute("d", vCurve(sx, sy, nr.cx - dx, nr.top - dy));
    });
  }

  // Draws the three ways out from the intent to each route pill, in real pixels.
  function layoutRoutes() {
    const svg = routeLines[0] && routeLines[0].ownerSVGElement;
    if (!svg) {
      return;
    }
    const box = svg.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
    routeLines.forEach((path) => {
      const pill = pills.find((p) => p.dataset.route === path.dataset.routeLine);
      const r = pill.getBoundingClientRect();
      const x = r.left + r.width / 2 - box.left;
      path.setAttribute("d", vCurve(box.width / 2, 0, x, box.height));
    });
  }

  function setStage(k) {
    if (k === current) {
      return;
    }
    const prev = current;
    current = k;
    steps.forEach((s, i) => s.classList.toggle("is-on", i === k));
    railItems.forEach((li, i) => {
      li.classList.toggle("is-active", i === k);
      li.classList.toggle("is-done", i < k);
      const button = li.querySelector("button");
      if (i === k) {
        button.setAttribute("aria-current", "step");
      } else {
        button.removeAttribute("aria-current");
      }
    });
    if (prev >= 0) {
      const step = steps[k];
      gsap.fromTo(
        step.children,
        { autoAlpha: 0, y: k > prev ? 18 : -18 },
        { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.06, ease: "power3.out", overwrite: true },
      );
    }
    const row = ledgerRows[k];
    big.textContent = row.dataset.big;
    unit.textContent = row.dataset.unit;
    if (prev >= 0) {
      gsap.fromTo([big, unit], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.05, ease: "power3.out", overwrite: true });
      const n = Number(row.dataset.big);
      if (counterTween) {
        counterTween.kill();
        counterTween = null;
      }
      if (Number.isFinite(n) && n > 1 && Number.isInteger(n)) {
        const counter = { v: 0 };
        counterTween = gsap.to(counter, {
          v: n,
          duration: 0.6,
          ease: "power2.out",
          onUpdate: () => (big.textContent = String(Math.round(counter.v))),
        });
      }
    }
  }

  function markRows(time) {
    rows.forEach((row) => {
      const i = Number(row.dataset.i);
      row.classList.toggle("is-done", time >= labelOf(i) - 0.35);
      row.classList.toggle("is-current", i === current && !row.classList.contains("lr-total"));
    });
  }

  function build() {
    current = -1;
    wires.replaceChildren();
    wirePaths = nodes.map(() => svgPath(wires));
    const compact = window.matchMedia("(max-width: 860px)").matches;

    ctx = gsap.context(() => {
      const boxes = tokens.map((t) => $(".xt-box", t));
      const lids = tokens.map((t) => $(".xt-lid", t));
      const at = (n) => $$(`.xs[data-at="${n}"]`, msg);
      const changed = tokens.filter((t) => t.hasAttribute("data-changed"));
      const unknownWords = $$(".xt[data-unknown] .xt-w", msg);
      const maskTok = $(".xt[data-mask]", msg);
      const raw = maskTok ? $(".xt-raw", maskTok) : null;
      const chip = maskTok ? $(".xt-chip", maskTok) : null;

      // Start: the message exactly as typed, as one plain sentence.
      for (const t of changed) {
        $(".xt-w", t).textContent = t.dataset.raw;
      }
      gsap.set(msg, { "--gap": "0.26em", "--px": "0em", "--tm": "-0.26em" });
      gsap.set(boxes, { backgroundColor: hexToRgba(colors.paper, 1), color: colors.ink, borderColor: hexToRgba(colors.rule, 0), borderStyle: "solid" });
      gsap.set(lids, { autoAlpha: 0, y: 4 });
      gsap.set([...at(0), ...at(1), ...at(3), ...at(4)], { autoAlpha: 0, y: -4 });
      gsap.set(unknownWords, { textDecorationColor: "rgba(0,0,0,0)" });
      gsap.set($$(".xt-bar", msg), { scaleX: 0 });
      let chipWidth = 0;
      let rawWidth = 0;
      if (raw && chip) {
        gsap.set(raw, { display: "inline-block", whiteSpace: "nowrap" });
        chipWidth = chip.offsetWidth;
        rawWidth = raw.offsetWidth;
        gsap.set(chip, { width: 0, paddingLeft: 0, paddingRight: 0, autoAlpha: 0 });
        gsap.set(raw, { width: rawWidth });
      }
      gsap.set(wirePaths, { strokeDashoffset: 1, autoAlpha: 1 });
      gsap.set(nodes, { autoAlpha: 0, y: 18, x: 0, scale: 1 });
      gsap.set(intent, { autoAlpha: 0, y: 14 });
      gsap.set(confFill, { scaleX: 0 });
      gsap.set(routeLines, { strokeDashoffset: 1 });
      gsap.set(pills, { autoAlpha: 0, y: 8 });
      const lit = pills.find((p) => p.classList.contains("is-on"));
      if (lit) {
        gsap.set(lit, { backgroundColor: colors.paper, color: colors.soft, borderColor: colors.rule });
      }
      gsap.set(action, { autoAlpha: 0, y: 10 });
      layoutRoutes();
      gsap.set(railFill, { scaleX: 0 });

      const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut", duration: 0.6 } });

      // 01 Ingest: the sentence separates into tokens, each with its offsets.
      let t = startOf(0);
      tl.to(msg, { "--gap": "0.46em", "--px": "0.3em", "--tm": "0em", duration: 0.7 }, t);
      tl.to(boxes, { borderColor: colors.rule, duration: 0.4, stagger: 0.02 }, t + 0.2);
      tl.to(at(0), { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.025 }, t + 0.4);

      // 02 Privacy: the CNIC digits scramble, then collapse into a placeholder chip.
      t = startOf(1);
      tl.to(at(0), { autoAlpha: 0, duration: 0.25 }, t);
      if (raw && chip) {
        tl.to(raw, { scrambleText: { text: raw.textContent.replace(/\d/g, "•"), chars: "0123456789", speed: 0.5 }, duration: 0.45, ease: "none" }, t);
        tl.to(raw, { width: 0, autoAlpha: 0, duration: 0.4, ease: "power3.in" }, t + 0.45);
        tl.to(chip, { width: chipWidth, paddingLeft: "0.36em", paddingRight: "0.36em", autoAlpha: 1, duration: 0.4, ease: "power3.out" }, t + 0.6);
        tl.to(at(1), { autoAlpha: 1, y: 0, duration: 0.3 }, t + 0.75);
      }

      // 03 Language ID: every token takes its shape, filled, outlined or dashed.
      t = startOf(2);
      tl.to(at(1), { autoAlpha: 0, duration: 0.2 }, t);
      tokens.forEach((tok, i) => {
        const lid = tok.dataset.lid;
        const at2 = t + i * 0.035;
        if (lid === "UR") {
          tl.to(boxes[i], { backgroundColor: colors.ink, color: colors.onInk, borderColor: colors.ink, duration: 0.35 }, at2);
        } else if (lid === "EN") {
          tl.to(boxes[i], { borderColor: colors.ink, duration: 0.35 }, at2);
        } else {
          tl.set(boxes[i], { borderStyle: "dashed" }, at2);
          tl.to(boxes[i], { borderColor: colors.soft, duration: 0.35 }, at2);
        }
        tl.to(lids[i], { autoAlpha: 1, y: 0, duration: 0.3 }, at2 + 0.05);
      });

      // 04 Normalise: Urdu words respell themselves into canonical forms.
      t = startOf(3);
      changed.forEach((tok, i) => {
        tl.to($(".xt-w", tok), { scrambleText: { text: tok.dataset.norm, chars: "lowerCase", speed: 0.5 }, duration: 0.6, ease: "none" }, t + i * 0.12);
      });
      tl.to(at(3), { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.08 }, t + 0.45);
      tl.to(unknownWords, { textDecorationColor: colors.onInk, duration: 0.3 }, t + 0.5);

      // 05 Entities: amount and wallet underlined and resolved.
      t = startOf(4);
      tl.to($$(".xt[data-entity] .xt-bar", msg), { scaleX: 1, duration: 0.45, stagger: 0.12 }, t);
      tl.to(at(4), { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.12 }, t + 0.25);

      // 06 Concepts: phrases are marked and wired to concept nodes.
      t = startOf(5);
      // The per-token labels have done their job once read; fold them away so the
      // concepts, intent and route have room below (earlier on small screens).
      const fold = compact ? t - 0.35 : startOf(6);
      tl.to([...lids, ...$$(".xt-sub", msg)], { height: 0, autoAlpha: 0, duration: 0.3 }, fold);
      tl.to(msg, { rowGap: compact ? 12 : 18, duration: 0.3 }, fold);
      tl.to($$(".xt[data-concept] .xt-bar", msg), { scaleX: 1, duration: 0.4, stagger: 0.06 }, t);
      tl.to(wirePaths, { strokeDashoffset: 0, duration: 0.6, stagger: 0.08, ease: "power1.inOut" }, t + 0.2);
      tl.to(nodes, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.08, ease: "power3.out" }, t + 0.5);

      // 07 Intent + urgency: the concepts converge into one intent.
      t = startOf(6);
      const toIntent = (i, el) => {
        const a = el.getBoundingClientRect();
        const b = intent.getBoundingClientRect();
        return b.left + b.width / 2 - (a.left + a.width / 2);
      };
      tl.to(wirePaths, { autoAlpha: 0, duration: 0.3 }, t);
      tl.to(nodes, { x: toIntent, scale: 0.6, duration: 0.5, ease: "power3.in" }, t);
      tl.to(nodes, { autoAlpha: 0, duration: 0.2 }, t + 0.35);
      tl.to(intent, { autoAlpha: 1, y: 0, duration: 0.35, ease: "power3.out" }, t + 0.45);
      tl.to(confFill, { scaleX: Number(confFill.style.getPropertyValue("--v")) || 0, duration: 0.5, ease: "power2.out" }, t + 0.55);
      const conf = { v: 0 };
      const to = Number(confNum.dataset.to);
      tl.fromTo(
        conf,
        { v: 0 },
        { v: to, duration: 0.5, ease: "power2.out", onUpdate: () => (confNum.textContent = conf.v.toFixed(2)) },
        t + 0.55,
      );

      // 08 Route: three ways out are drawn, one lights up.
      t = startOf(7);
      tl.to(routeLines.filter((p) => !p.classList.contains("is-on")), { strokeDashoffset: 0, duration: 0.5 }, t);
      tl.to(routeLines.filter((p) => p.classList.contains("is-on")), { strokeDashoffset: 0, duration: 0.6 }, t + 0.1);
      tl.to(pills, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.06 }, t + 0.3);
      if (lit) {
        tl.to(lit, { backgroundColor: colors.ink, color: colors.onInk, borderColor: colors.ink, duration: 0.25 }, t + 0.6);
      }
      tl.to(action, { autoAlpha: 1, y: 0, duration: 0.35, ease: "power3.out" }, t + 0.7);

      tl.to({}, { duration: 0.01 }, total - 0.01);
      for (let k = 0; k <= last; k++) {
        tl.addLabel(`s${k}`, labelOf(k));
      }

      const perUnit = () => window.innerHeight * (window.innerWidth < 860 ? 0.55 : 0.6);
      trigger = ScrollTrigger.create({
          animation: tl,
          trigger: section,
          start: `top top+=${mastHeight}`,
          end: () => `+=${Math.round(total * perUnit())}`,
          pin,
          scrub: 0.7,
          anticipatePin: 1,
          snap: {
            snapTo: "labels",
            inertia: false,
            duration: { min: 0.25, max: 0.7 },
            delay: 0.2,
            ease: "power1.inOut",
          },
          onUpdate(self) {
            const time = self.animation ? self.animation.time() : 0;
            let k = 0;
            for (let i = 1; i <= last; i++) {
              if (time >= startOf(i) - 0.15) {
                k = i;
              }
            }
            setStage(k);
            markRows(time);
            if (time > startOf(5) - 0.4 && time < startOf(6) + 0.6) {
              layoutWires();
            }
            gsap.set(railFill, { scaleX: self.progress });
          },
      });
      setStage(0);
      markRows(0);
    }, section);
  }

  // Rail buttons jump to the resting point of each stage.
  for (const button of $$("[data-goto]", section)) {
    button.addEventListener("click", () => {
      const st = trigger;
      if (!st) {
        return;
      }
      const k = Number(button.dataset.goto);
      const time = k === 0 ? labelOf(0) : labelOf(k);
      const top = st.start + (time / total) * (st.end - st.start);
      window.scrollTo({ top: Math.ceil(top) + 1, behavior: "smooth" });
    });
  }

  build();
  onWidthChange(() => {
    ctx.revert();
    build();
  });
}
