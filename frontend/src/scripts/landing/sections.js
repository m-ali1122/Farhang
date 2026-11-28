import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { $, $$, relRect, hCurve, vCurve, svgPath, onWidthChange, formatLike, parseFigure } from "./util.js";

// Section headings: lines rise out of masks, then the rest follows.
export function initReveals(reduced) {
  if (reduced) {
    return;
  }
  for (const head of $$(".sec-head")) {
    const h2 = $(".h2", head);
    const rest = $$(".kicker, .lede", head);
    const split = SplitText.create(h2, { type: "lines", mask: "lines", linesClass: "ln-mask" });
    const tl = gsap.timeline({ scrollTrigger: { trigger: head, start: "top 82%", once: true } });
    tl.from(split.lines, { yPercent: 110, duration: 1, stagger: 0.08, ease: "expo.out" });
    tl.from(rest, { autoAlpha: 0, y: 18, duration: 0.8, stagger: 0.08, ease: "power3.out" }, 0.1);
  }
}

// Three ways out: one router, three branches drawn as you arrive.
export function initRoutes(reduced) {
  const sec = $("[data-routes-sec]");
  if (!sec || reduced) {
    return;
  }
  const tree = $$("[data-tree]", sec);
  const stems = $$(".route-stem path", sec);
  const cards = $$(".route-card", sec);
  const node = $(".router-node", sec);
  const svg = $(".route-tree", sec);
  function layoutTree() {
    const box = svg.getBoundingClientRect();
    if (!box.width) {
      return;
    }
    svg.setAttribute("viewBox", `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
    tree.forEach((path) => {
      const card = cards.find((c) => c.dataset.route === path.dataset.tree);
      const r = card.getBoundingClientRect();
      path.setAttribute("d", vCurve(box.width / 2, 0, r.left + r.width / 2 - box.left, box.height));
    });
  }
  layoutTree();
  onWidthChange(layoutTree);
  sec.dataset.motion = "";
  gsap.set([...tree, ...stems], { strokeDashoffset: 1 });
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: node, start: "top 80%", end: () => `+=${Math.min(560, window.innerHeight * 0.6)}`, scrub: 0.8 },
  });
  tl.from(node, { autoAlpha: 0, scale: 0.9, duration: 0.25 }, 0);
  tl.to(tree, { strokeDashoffset: 0, duration: 0.6, stagger: 0.08 }, 0.2);
  tl.to(stems, { strokeDashoffset: 0, duration: 0.3 }, 0.2);
  cards.forEach((card, i) => {
    gsap.from(card, {
      autoAlpha: 0,
      y: 40,
      duration: 0.9,
      delay: i * 0.08,
      ease: "expo.out",
      scrollTrigger: { trigger: card, start: "top 88%", once: true },
    });
  });
}

// Language as data: shared concepts are tied across the two packs.
export function initPacks(reduced) {
  const sec = $("[data-packs]");
  if (!sec) {
    return;
  }
  const bridge = $("[data-bridge]", sec);
  const svg = $("[data-bridge-lines]", sec);
  const intent = $("[data-bridge-intent]", sec);
  const ur = $('[data-col="ur"]', sec);
  const hi = $('[data-col="hi"]', sec);
  let paths = [];
  let tl = null;

  function layout() {
    svg.replaceChildren();
    const box = relRect(bridge, bridge);
    svg.setAttribute("viewBox", `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
    paths = [];
    for (const left of $$('.bc[data-shared="true"]', ur)) {
      const right = $(`.bc[data-c="${left.dataset.c}"]`, hi);
      if (!right) {
        continue;
      }
      const a = relRect(left, bridge);
      const b = relRect(right, bridge);
      paths.push(svgPath(svg, { d: hCurve(a.right, a.cy, b.left, b.cy) }));
    }
    const target = relRect(intent, bridge);
    for (const col of [ur, hi]) {
      const list = relRect($(".bridge-concepts", col), bridge);
      const x = col === ur ? list.right - 24 : list.left + 24;
      const tx = target.cx + (col === ur ? -target.width / 4 : target.width / 4);
      paths.push(svgPath(svg, { d: vCurve(x, list.bottom + 8, tx, target.top) }));
    }
    if (reduced) {
      return;
    }
    if (tl) {
      tl.scrollTrigger.kill();
      tl.kill();
    }
    gsap.set(paths, { strokeDashoffset: 1 });
    tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: bridge, start: "top 70%", end: "bottom 75%", scrub: 0.8 },
    });
    tl.to(paths, { strokeDashoffset: 0, duration: 0.5, stagger: 0.12 }, 0);
    tl.fromTo(intent, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.5);
  }

  layout();
  onWidthChange(layout);
  if (!reduced) {
    gsap.from($$(".bc", sec), {
      autoAlpha: 0,
      x: (i, el) => (el.closest('[data-col="ur"]') ? 24 : -24),
      duration: 0.7,
      stagger: 0.05,
      ease: "power3.out",
      scrollTrigger: { trigger: bridge, start: "top 75%", once: true },
    });
    countUp($$(".pack-n [data-count]", sec), $(".pack-figs", sec));
  }
}

// Counts figures up from zero once, keeping their printed format.
function countUp(els, trigger) {
  if (!els.length) {
    return;
  }
  const finals = els.map((el) => el.textContent);
  ScrollTrigger.create({
    trigger,
    start: "top 85%",
    once: true,
    onEnter() {
      els.forEach((el, i) => {
        const end = parseFigure(finals[i]);
        if (!Number.isFinite(end)) {
          return;
        }
        const o = { v: 0 };
        gsap.to(o, {
          v: end,
          duration: 1.4,
          ease: "expo.out",
          onUpdate: () => (el.textContent = formatLike(finals[i], o.v)),
          onComplete: () => (el.textContent = finals[i]),
        });
      });
    },
  });
}

// Measured: one request's stage timings grow to scale.
export function initMeasured(reduced) {
  const sec = $("[data-measured]");
  if (!sec || reduced) {
    return;
  }
  const bars = $$(".t-bar i", sec);
  gsap.from(bars, {
    scaleX: 0,
    duration: 1.2,
    stagger: 0.06,
    ease: "expo.out",
    scrollTrigger: { trigger: $(".timing ul", sec), start: "top 85%", once: true },
  });
  countUp([$(".timing-total b", sec)], $(".timing", sec));
  gsap.from($(".bench-empty", sec), {
    autoAlpha: 0,
    y: 24,
    duration: 0.9,
    ease: "expo.out",
    scrollTrigger: { trigger: $(".bench-empty", sec), start: "top 88%", once: true },
  });
}

// Run it yourself: cards rise, figures count.
export function initRun(reduced) {
  const sec = $("[data-run]");
  if (!sec || reduced) {
    return;
  }
  gsap.from($$(".run-card", sec), {
    autoAlpha: 0,
    y: 36,
    duration: 0.9,
    stagger: 0.07,
    ease: "expo.out",
    scrollTrigger: { trigger: $(".run-cards", sec), start: "top 85%", once: true },
  });
  countUp($$(".fig-n", sec), $(".figs", sec));
  gsap.from($$(".steps li", sec), {
    autoAlpha: 0,
    y: 20,
    duration: 0.8,
    stagger: 0.08,
    ease: "power3.out",
    scrollTrigger: { trigger: $(".steps", sec), start: "top 88%", once: true },
  });
}
