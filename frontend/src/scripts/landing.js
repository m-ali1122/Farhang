// Landing page controller. html.lm is set inline when motion is allowed;
// without it (reduced motion, or the script failing) every scene is static.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { syncMast, fontsSettled, debounce } from "./landing/util.js";
import { initHero } from "./landing/hero.js";
import { initCrossing, staticCrossing } from "./landing/crossing.js";
import { initNav, initReveals, initSections, staticSections } from "./landing/sections.js";

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin, DrawSVGPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

export function initLanding() {
  const root = document.documentElement;
  window.__lmReady = true;
  syncMast();
  window.addEventListener("resize", debounce(syncMast, 100));

  const motion = root.classList.contains("lm") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!motion) {
    initNav(ScrollTrigger);
    root.classList.remove("lm");
    document.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("is-in"));
    fontsSettled().then(() => {
      staticCrossing();
      staticSections();
      ScrollTrigger.refresh();
    });
    return;
  }

  fontsSettled().then(() => {
    syncMast();
    initHero(gsap);
    initCrossing(gsap, ScrollTrigger);
    initSections(gsap, ScrollTrigger);
    initReveals(gsap, ScrollTrigger, SplitText);
    // Created after the pinned scenes so their positions include pin spacing.
    initNav(ScrollTrigger);
    ScrollTrigger.refresh();
  });
}
