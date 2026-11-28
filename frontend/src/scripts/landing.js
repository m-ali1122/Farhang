import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { fontsSettled, syncMast, $ } from "./landing/util.js";
import { initHero } from "./landing/hero.js";
import { initCrossing } from "./landing/crossing.js";
import { initReveals, initRoutes, initPacks, initMeasured, initRun } from "./landing/sections.js";

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

// Three.js loads in its own chunk, only when the hero canvas is near the viewport.
function lazyField(heroState) {
  const canvas = $("[data-field]");
  if (!canvas) {
    return;
  }
  const host = canvas.parentElement;
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries[0].isIntersecting) {
        return;
      }
      io.disconnect();
      const start = () =>
        import("./gl/field.js")
          .then(({ createField }) => {
            const field = createField(canvas, host);
            heroState.field = field;
            const canon = $(".canon-w");
            if (canon) {
              const r = canon.getBoundingClientRect();
              field.setFocus(r.left + r.width / 2, r.top + r.height / 2);
            }
            field.setConverge(heroState.progress);
            gsap.fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.6, ease: "power2.out" });
          })
          .catch(() => canvas.remove());
      if ("requestIdleCallback" in window) {
        requestIdleCallback(start, { timeout: 900 });
      } else {
        setTimeout(start, 200);
      }
    },
    { rootMargin: "300px 0px" },
  );
  io.observe(canvas);
}

export async function initLanding() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  await fontsSettled();
  const mastHeight = syncMast();
  const heroState = { field: null, progress: 0 };
  initHero({
    reduced,
    mastHeight,
    onProgress(p) {
      heroState.progress = p;
      if (heroState.field) {
        heroState.field.setConverge(p);
      }
    },
  });
  initCrossing({ reduced, mastHeight });
  initReveals(reduced);
  initRoutes(reduced);
  initPacks(reduced);
  initMeasured(reduced);
  initRun(reduced);
  lazyField(heroState);
  ScrollTrigger.refresh();
}
