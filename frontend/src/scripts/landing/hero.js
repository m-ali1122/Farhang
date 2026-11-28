import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { $, $$, onWidthChange } from "./util.js";

const LETTERS = "aeiyps";

// Hero: the real spellings of one word converge into its canonical form.
export function initHero({ reduced, mastHeight, onProgress }) {
  const hero = $("[data-hero]");
  if (!hero) {
    return;
  }
  const title = $("[data-split]", hero);

  if (reduced) {
    return;
  }

  hero.dataset.motion = "";
  const pin = $(".hero-pin", hero);
  const items = $$(".v", hero);
  const inners = $$(".v-in", hero);
  const wordsEls = $$(".v-w", hero);
  const canon = $("[data-canon]", hero);
  const canonWord = $(".canon-w", hero);
  const capA = $("[data-cap-a]", hero);
  const capB = $("[data-cap-b]", hero);
  const target = canonWord.textContent.trim();

  // Entrance: title words rise out of their line masks, spellings drop in.
  const split = SplitText.create(title, { type: "lines,words", mask: "lines", linesClass: "ln-mask" });
  const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
  intro.from(split.words, { yPercent: 110, duration: 1.1, stagger: 0.045 }, 0.1);
  intro.from(".hero-title-wrap .kicker, .hero-side > *", { autoAlpha: 0, y: 16, duration: 0.8, stagger: 0.08 }, 0.35);
  intro.from(
    inners,
    {
      autoAlpha: 0,
      yPercent: 60,
      rotation: () => gsap.utils.random(-8, 8),
      duration: 0.9,
      stagger: { each: 0.06, from: "random" },
    },
    0.05,
  );
  intro.from(capA, { autoAlpha: 0, duration: 0.6 }, 0.8);

  // A slow drift and a little pointer parallax keep the scatter alive.
  const drift = inners.map((el, i) =>
    gsap.to(el, {
      y: () => gsap.utils.random(-10, 10),
      x: () => gsap.utils.random(-8, 8),
      duration: gsap.utils.random(3.2, 5.2),
      ease: "sine.inOut",
      repeat: -1,
      yoyo: true,
      delay: 1 + i * 0.1,
    }),
  );
  const parallax = wordsEls.map((el, i) => ({
    x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3.out" }),
    y: gsap.quickTo(el, "y", { duration: 0.9, ease: "power3.out" }),
    depth: Number(getComputedStyle(items[i]).getPropertyValue("--s")) || 1,
  }));
  pin.addEventListener("pointermove", (event) => {
    const rect = pin.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    for (const p of parallax) {
      p.x(nx * 28 * p.depth);
      p.y(ny * 18 * p.depth);
    }
  });

  let ctx = null;
  function build() {
    ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: hero,
          start: `top top+=${mastHeight}`,
          end: "+=95%",
          pin,
          scrub: 0.8,
          anticipatePin: 1,
          onUpdate(self) {
            const active = self.progress > 0.02;
            drift.forEach((t) => (active ? t.pause() : t.resume()));
            if (onProgress) {
              onProgress(self.progress);
            }
          },
        },
      });

      // Each spelling travels to the centre, respells itself, and folds in.
      const toCentre = (axis) => (i, el) => {
        const a = el.getBoundingClientRect();
        const b = canonWord.getBoundingClientRect();
        return axis === "x" ? b.left + b.width / 2 - (a.left + a.width / 2) : b.top + b.height / 2 - (a.top + a.height / 2);
      };
      tl.to(capA, { autoAlpha: 0, duration: 0.2 }, 0);
      tl.to(items, { x: toCentre("x"), y: toCentre("y"), duration: 0.8, ease: "power2.inOut", stagger: 0.03 }, 0.05);
      items.forEach((el, i) => {
        const word = wordsEls[i];
        tl.to(word, { scrambleText: { text: target, chars: LETTERS, speed: 0.6 }, duration: 0.45 }, 0.3 + i * 0.03);
      });
      tl.to(items, { scale: 0.6, autoAlpha: 0, duration: 0.2, stagger: 0.015 }, 0.66);
      tl.fromTo(canon, { autoAlpha: 0, scale: 1.18 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: "power3.out" }, 0.82);
      tl.fromTo(capB, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.2 }, 1);
      tl.to({}, { duration: 0.25 });
    }, hero);
  }

  build();
  onWidthChange(() => {
    ctx.revert();
    build();
  });
}
