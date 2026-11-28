// S2–S5 and page-wide behaviour: heading reveals, simple reveals, the
// router fan, the shared-concept lines between packs, timing bars, nav.
import { $, $$, offsetIn, drop, path, debounce, mastHeight } from "./util.js";

// Nav link follows the section in view.
export function initNav(ScrollTrigger) {
  const nav = $("[data-section-nav]");
  if (!nav) {
    return;
  }
  const links = $$("a[href^='#']", nav);
  const set = (id) => {
    links.forEach((a) => (a.getAttribute("href") === "#" + id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  };
  links.forEach((a) => {
    const sec = document.getElementById(a.getAttribute("href").slice(1));
    if (!sec) {
      return;
    }
    ScrollTrigger.create({
      trigger: sec,
      start: () => `top ${mastHeight() + window.innerHeight * 0.35}px`,
      end: () => `bottom ${mastHeight() + window.innerHeight * 0.35}px`,
      onToggle: (self) => self.isActive && set(sec.id),
    });
  });
}

export function initReveals(gsap, ScrollTrigger, SplitText) {
  $$("[data-split]").forEach((el) => {
    SplitText.create(el, {
      type: "lines",
      mask: "lines",
      autoSplit: true,
      linesClass: "ln",
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 110,
          duration: 0.9,
          ease: "expo.out",
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: "top 86%", once: true },
        }),
    });
  });
  ScrollTrigger.batch("[data-reveal]", {
    start: "top 90%",
    once: true,
    onEnter: (els) => els.forEach((el, i) => setTimeout(() => el.classList.add("is-in"), i * 90)),
  });
}

// Router fan: three branches from one node to the three columns.
function fanGeometry() {
  const fan = $("[data-fan]");
  const svg = $("[data-fan-svg]");
  if (!fan || !svg) {
    return null;
  }
  const cols = $$("[data-route-col]");
  const paths = cols.map((c) => path(svg, c.classList.contains("is-urgent") ? "is-urgent" : ""));
  const measure = () => {
    const root = fan.closest("section");
    const f = offsetIn(fan, root);
    const node = $(".fan-node", fan);
    const w = fan.offsetWidth;
    const h = fan.offsetHeight;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    cols.forEach((c, i) => {
      const o = offsetIn(c, root);
      const x = o.x - f.x + o.w / 2;
      paths[i].setAttribute("d", drop(w / 2, node.offsetHeight, x, h));
    });
  };
  measure();
  return { paths, measure };
}

// Shared concepts in both packs drop to the one intent they share.
function packGeometry() {
  const pk = $("[data-pk]");
  const svg = $("[data-pk-svg]");
  if (!pk || !svg) {
    return null;
  }
  const chips = $$(".pk-chip.is-shared", pk);
  const node = $("[data-pk-node] .node", pk);
  const paths = chips.map(() => path(svg));
  const measure = () => {
    svg.setAttribute("viewBox", `0 0 ${pk.offsetWidth} ${pk.offsetHeight}`);
    const n = offsetIn(node, pk);
    chips.forEach((c, i) => {
      const o = offsetIn(c, pk);
      paths[i].setAttribute("d", drop(o.x + o.w / 2, o.y + o.h, n.x + n.w / 2, n.y));
    });
  };
  measure();
  return { paths, measure };
}

export function initSections(gsap, ScrollTrigger) {
  const fan = fanGeometry();
  const pk = packGeometry();
  let fanDone = false;
  let pkDone = false;

  if (fan) {
    gsap.set(fan.paths, { drawSVG: "0%" });
    const node = $(".fan-node");
    gsap.set(node, { autoAlpha: 0, scale: 0.9 });
    ScrollTrigger.create({
      trigger: "[data-fan]",
      start: "top 80%",
      once: true,
      onEnter: () => {
        gsap.to(node, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "expo.out" });
        gsap.to(fan.paths, { drawSVG: "100%", duration: 0.9, ease: "expo.out", stagger: 0.12, delay: 0.2, onComplete: () => (fanDone = true) });
      },
    });
  }
  if (pk) {
    gsap.set(pk.paths, { drawSVG: "0%" });
    const node = $("[data-pk-node]");
    gsap.set(node, { autoAlpha: 0, y: 16 });
    ScrollTrigger.create({
      trigger: node,
      start: "top 85%",
      once: true,
      onEnter: () => {
        gsap.to(pk.paths, { drawSVG: "100%", duration: 0.9, ease: "expo.out", stagger: 0.08, onComplete: () => (pkDone = true) });
        gsap.to(node, { autoAlpha: 1, y: 0, duration: 0.8, ease: "expo.out", delay: 0.45 });
      },
    });
  }

  const bars = $$("[data-bar]");
  if (bars.length) {
    gsap.from(bars, {
      scaleX: 0,
      duration: 0.9,
      ease: "expo.out",
      stagger: 0.06,
      scrollTrigger: { trigger: "[data-timed]", start: "top 75%", once: true },
    });
  }

  ScrollTrigger.addEventListener("refreshInit", () => {
    if (fan) {
      fan.measure();
      if (fanDone) {
        gsap.set(fan.paths, { drawSVG: "100%" });
      }
    }
    if (pk) {
      pk.measure();
      if (pkDone) {
        gsap.set(pk.paths, { drawSVG: "100%" });
      }
    }
  });
}

// Reduced motion: lines drawn, kept in step with resizes.
export function staticSections() {
  const fan = fanGeometry();
  const pk = packGeometry();
  window.addEventListener(
    "resize",
    debounce(() => {
      fan && fan.measure();
      pk && pk.measure();
    }),
  );
}
