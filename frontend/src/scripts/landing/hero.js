// S0: eight real spellings drift around the question, then converge on
// scroll into the one canonical word Farhang reads them as.
import { $, $$, token, mastHeight } from "./util.js";

export function initHero(gsap) {
  const scene = $("[data-hero]");
  if (!scene) {
    return;
  }
  const q = $("[data-hero-q]", scene);
  const cap = $("[data-hero-cap]", scene);
  const sps = $$("[data-sp]", scene);
  const canon = $("[data-canon]", scene);
  const meta = $("[data-canon-meta]", scene);
  const claim = $("[data-claim]", scene);
  const words = $$(".cw", claim);
  const ctas = $("[data-hero-ctas]", scene);
  const ink = token("--ink");
  const ink2 = token("--ink-2");
  const finalWord = canon.textContent.trim();
  const letters = Array.from(new Set(sps.map((s) => s.textContent.trim()).join(""))).join("");

  // Idle drift: slow, small, each word on its own period.
  const drifts = sps.map((sp, i) => {
    const el = $("[data-sp-drift]", sp);
    const a = 8 + ((i * 37) % 9);
    return gsap.to(el, {
      x: (i % 2 ? -1 : 1) * a,
      y: ((i * 53) % 2 ? 1 : -1) * (a * 0.8),
      duration: 8 + ((i * 1.7) % 6),
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
      delay: -i * 1.3,
    });
  });

  // Pointer parallax, by depth. Desktop pointers only.
  let onMove = null;
  if (window.matchMedia("(pointer: fine)").matches) {
    const movers = sps.map((sp) => {
      const el = $("[data-sp-par]", sp);
      const d = Number(sp.dataset.depth) || 0.5;
      return {
        x: gsap.quickTo(el, "x", { duration: 1.2, ease: "power3.out" }),
        y: gsap.quickTo(el, "y", { duration: 1.2, ease: "power3.out" }),
        d,
      };
    });
    onMove = (e) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      for (const m of movers) {
        m.x(nx * 36 * m.d);
        m.y(ny * 24 * m.d);
      }
    };
  }

  const setActive = (on) => {
    drifts.forEach((d) => (on ? d.resume() : d.pause()));
    if (onMove) {
      if (on) {
        window.addEventListener("pointermove", onMove, { passive: true });
      } else {
        window.removeEventListener("pointermove", onMove);
      }
    }
  };

  // Start state of the second half: hidden; the claim starts unlit.
  canon.textContent = sps[sps.length - 1].textContent.trim();
  gsap.set([canon, meta, claim, ctas], { autoAlpha: 0 });
  gsap.set(words, { color: ink2 });

  // Where each spelling lands: the centre of the canonical word.
  const target = (sp) => ({
    x: canon.offsetLeft + canon.offsetWidth / 2 - sp.offsetLeft,
    y: canon.offsetTop + canon.offsetHeight / 2 - sp.offsetTop,
  });
  const growTo = (sp) => {
    const from = parseFloat(getComputedStyle(sp).fontSize) || 32;
    const to = parseFloat(getComputedStyle(canon).fontSize) || 120;
    return Math.max(1, (to / from) * 0.42);
  };

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: scene,
      start: () => `top ${mastHeight()}px`,
      end: () => "+=" + Math.round(window.innerHeight * 1.6),
      pin: true,
      scrub: 0.8,
      invalidateOnRefresh: true,
      onToggle: (self) => setActive(self.isActive || self.progress === 0),
    },
  });

  tl.to(q, { yPercent: -30, autoAlpha: 0, duration: 1.6, ease: "power1.in" }, 0)
    .to(cap, { autoAlpha: 0, duration: 0.8 }, 0);

  sps.forEach((sp, i) => {
    const at = 0.3 + i * 0.07;
    tl.to(sp, { x: () => target(sp).x, y: () => target(sp).y, scale: () => growTo(sp), duration: 2.4, ease: "power2.inOut" }, at)
      .to(sp, { autoAlpha: 0, duration: 0.45, ease: "power1.in" }, at + 2.05);
  });

  tl.fromTo(canon, { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: "power2.out", immediateRender: false }, 2.6)
    .to(canon, { scrambleText: { text: finalWord, chars: letters, speed: 0.6, revealDelay: 0.25 }, duration: 1.2 }, 2.6)
    .fromTo(meta, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6, immediateRender: false }, 3.6)
    .fromTo(claim, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.7, immediateRender: false }, 4.2)
    .to(words, { color: ink, duration: 0.3, stagger: 0.17 }, 4.8)
    .fromTo(ctas, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.7, immediateRender: false }, 8.3)
    .to({}, { duration: 0.9 }, 9);

  setActive(true);
  return tl;
}
