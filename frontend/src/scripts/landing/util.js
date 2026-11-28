// Small DOM and timing helpers shared by the landing scenes.

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Waits for webfonts (max 1.5 s) so word positions are measured correctly.
export function fontsSettled() {
  const timeout = new Promise((resolve) => setTimeout(resolve, 1500));
  return Promise.race([document.fonts.ready, timeout]);
}

// Keeps the sticky offset equal to the real masthead height.
export function syncMast() {
  const mast = document.querySelector(".mast");
  const height = mast ? Math.round(mast.getBoundingClientRect().height) : 70;
  document.documentElement.style.setProperty("--mast-h", height + "px");
  return height;
}

// Calls back after the viewport width settles (height-only changes from
// mobile URL bars are ignored).
export function onWidthChange(callback, wait = 260) {
  let width = window.innerWidth;
  let timer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        callback();
      }
    }, wait);
  });
}

// Rect of el relative to the rect of host.
export function relRect(el, host) {
  const a = el.getBoundingClientRect();
  const b = host.getBoundingClientRect();
  return {
    left: a.left - b.left,
    top: a.top - b.top,
    right: a.right - b.left,
    bottom: a.bottom - b.top,
    width: a.width,
    height: a.height,
    cx: a.left - b.left + a.width / 2,
    cy: a.top - b.top + a.height / 2,
  };
}

// A soft S-curve between two points, vertical first.
export function vCurve(x1, y1, x2, y2) {
  const my = (y1 + y2) / 2;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

// A soft S-curve between two points, horizontal first.
export function hCurve(x1, y1, x2, y2) {
  const mx = (x1 + x2) / 2;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function svgPath(svg, attrs = {}) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("pathLength", "1");
  for (const [key, value] of Object.entries(attrs)) {
    path.setAttribute(key, value);
  }
  svg.append(path);
  return path;
}

// Formats a number the same way the build did ("5.16", "2,025").
export function formatLike(template, value) {
  const decimals = (template.split(".")[1] || "").length;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function parseFigure(text) {
  return Number(String(text).replace(/,/g, ""));
}
