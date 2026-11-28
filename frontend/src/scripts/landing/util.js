// Small DOM helpers shared by the landing scenes. No layout reads happen
// inside scrubbed callbacks: geometry is measured here, on setup and refresh.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const SVG_NS = "http://www.w3.org/2000/svg";

// Design token value (colours are read, never hard-coded).
export function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Offset of `el` inside `root`, ignoring transforms (sums offsetLeft/Top).
export function offsetIn(el, root) {
  let x = 0;
  let y = 0;
  let node = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

// Vertical cubic from (x1, y1) down to (x2, y2).
export function drop(x1, y1, x2, y2) {
  const m = (y1 + y2) / 2;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} C${x1.toFixed(1)} ${m.toFixed(1)} ${x2.toFixed(1)} ${m.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function path(svg, cls, unit = false) {
  const p = document.createElementNS(SVG_NS, "path");
  if (cls) {
    p.setAttribute("class", cls);
  }
  if (unit) {
    p.setAttribute("pathLength", "1");
  }
  svg.appendChild(p);
  return p;
}

export function mastHeight() {
  const mast = $(".mast");
  return mast ? mast.offsetHeight : 56;
}

export function syncMast() {
  document.documentElement.style.setProperty("--mh", mastHeight() + "px");
}

export function fontsSettled(timeout = 2500) {
  if (!document.fonts || !document.fonts.ready) {
    return Promise.resolve();
  }
  return Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, timeout))]);
}

export function debounce(fn, ms = 150) {
  let id;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), ms);
  };
}

export const isDesktop = () => window.matchMedia("(min-width: 900px)").matches;
