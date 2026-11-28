import * as THREE from "three";
import { stippleFragment, stippleUniforms, createRenderer, visibilityLoop, prefersReducedMotion } from "./stipple.js";

// Hero atmosphere: a stippled sheet of ink dots, the membrane between people
// and the model. Loose and scattered at rest; as the spellings converge on
// scroll (uConverge 0 → 1) the dots settle into order around one point.
const vertex = /* glsl */ `
  attribute vec2 aUV;
  attribute vec2 aDir;
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSizeMin;
  uniform float uSizeMax;
  uniform float uConverge;
  uniform vec3 uLight;
  uniform vec2 uHalf;
  uniform vec2 uFocus;
  uniform vec3 uPointer;
  varying float vAccent;
  varying float vSig;
  varying float vAlpha;

  float height(vec2 q, float calm) {
    float h = 0.0;
    h += 0.24 * sin(q.x * 0.8 + uTime * 0.33) * cos(q.y * 0.9 - uTime * 0.21);
    h += 0.1 * sin(q.x * 1.9 - q.y * 1.3 + uTime * 0.47);
    h += 0.04 * sin(q.x * 3.6 + q.y * 2.7 - uTime * 0.7);
    h *= mix(1.0, 0.3, calm);
    float pd = distance(q, uPointer.xy);
    h += 0.32 * uPointer.z * exp(-pd * pd * 1.1);
    vec2 tf = q - uFocus;
    h -= 0.5 * calm * exp(-dot(tf, tf) * 0.35);
    return h;
  }

  void main() {
    vec2 q = (aUV - 0.5) * uHalf * 2.0;
    float chaos = 1.0 - uConverge;
    q += aDir * chaos * (0.08 + 0.34 * aSeed) * (0.75 + 0.25 * sin(uTime * 0.4 + aSeed * 30.0));
    vec2 toF = uFocus - q;
    float fd = length(toF);
    q += toF * uConverge * 0.28 * exp(-fd * fd * 0.06);
    float e = 0.04;
    float h = height(q, uConverge);
    float hx = height(q + vec2(e, 0.0), uConverge);
    float hy = height(q + vec2(0.0, e), uConverge);
    vec3 p = vec3(q, h);
    vec3 n = normalize(vec3(-(hx - h) / e, -(hy - h) / e, 1.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vec3 nv = normalize(normalMatrix * n);
    float facing = dot(nv, normalize(-mv.xyz));
    vec3 nn = facing < 0.0 ? -nv : nv;
    float lit = clamp(dot(nn, uLight), 0.0, 1.0);
    float size = mix(uSizeMin, uSizeMax, pow(1.0 - lit, 1.3));
    gl_PointSize = size * uPixelRatio * (9.0 / -mv.z);
    vec2 edge = 1.0 - abs(aUV - 0.5) * 2.0;
    float fray = min(edge.x, edge.y) + (aSeed - 0.5) * 0.2;
    float ndcY = gl_Position.y / gl_Position.w;
    vAlpha = smoothstep(0.0, 0.25, fray) * smoothstep(-0.62, -0.12, ndcY) * 0.62;
    vAccent = 0.0;
    vSig = step(0.975, aSeed) * (0.5 + 0.5 * sin(uTime * 0.7 + aSeed * 80.0));
  }
`;

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sheet(cols, rows) {
  const count = cols * rows;
  const uv = new Float32Array(count * 2);
  const dir = new Float32Array(count * 2);
  const seed = new Float32Array(count);
  const rand = mulberry(11);
  let k = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      uv[k * 2] = (i + 0.5 + (rand() - 0.5) * 0.35) / cols;
      uv[k * 2 + 1] = (j + 0.5 + (rand() - 0.5) * 0.35) / rows;
      const a = rand() * Math.PI * 2;
      dir[k * 2] = Math.cos(a);
      dir[k * 2 + 1] = Math.sin(a);
      seed[k] = rand();
      k++;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aUV", new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute("aDir", new THREE.BufferAttribute(dir, 2));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  return geometry;
}

export function createField(canvas, host) {
  const reduced = prefersReducedMotion();
  const renderer = createRenderer(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0, 9);
  const small = window.innerWidth < 760;
  const geometry = sheet(small ? 120 : 210, small ? 120 : 130);
  const uniforms = stippleUniforms();
  uniforms.uHalf = { value: new THREE.Vector2(4.2, 2.6) };
  uniforms.uFocus = { value: new THREE.Vector2(0, 0.4) };
  uniforms.uPointer = { value: new THREE.Vector3(0, 0, 0) };
  uniforms.uConverge = { value: 0 };
  uniforms.uSizeMin.value = 1.3;
  uniforms.uSizeMax.value = 3.8;
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: stippleFragment,
    uniforms,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.rotation.set(-0.86, 0, 0);
  scene.add(points);

  const state = { time: 0, pointer: 0, converge: 0, target: 0, dirty: true };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane();
  const hit = new THREE.Vector3();

  function layout() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    uniforms.uPixelRatio.value = renderer.getPixelRatio();
    const aspect = width / height;
    uniforms.uHalf.value.set(Math.max(3.2, 2.9 * aspect + 1.2), aspect < 1 ? 3.4 : 2.7);
    points.position.y = aspect < 1 ? 0.9 : 0.5;
    state.dirty = true;
  }

  function toSheet(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    points.updateMatrixWorld();
    plane.normal.set(0, 0, 1).transformDirection(points.matrixWorld);
    plane.constant = -plane.normal.dot(points.getWorldPosition(new THREE.Vector3()));
    if (!raycaster.ray.intersectPlane(plane, hit)) {
      return null;
    }
    points.worldToLocal(hit);
    return { x: hit.x, y: hit.y };
  }

  function onPointer(event) {
    const p = toSheet(event.clientX, event.clientY);
    if (p) {
      uniforms.uPointer.value.x = p.x;
      uniforms.uPointer.value.y = p.y;
      state.pointer = 1;
    }
  }

  function onLeave() {
    state.pointer = 0;
  }

  function render(seconds) {
    state.time = reduced ? 8 : seconds;
    uniforms.uTime.value = state.time;
    const p = uniforms.uPointer.value;
    p.z += (state.pointer - p.z) * 0.05;
    state.converge += (state.target - state.converge) * (reduced ? 1 : 0.08);
    uniforms.uConverge.value = state.converge;
    renderer.render(scene, camera);
  }

  layout();
  const ro = new ResizeObserver(() => {
    layout();
    render(state.time);
  });
  ro.observe(canvas);
  if (!reduced) {
    host.addEventListener("pointermove", onPointer, { passive: true });
    host.addEventListener("pointerleave", onLeave);
  }
  const stopLoop = reduced ? () => {} : visibilityLoop(canvas, render);
  render(0);

  return {
    // 0 = scattered spellings, 1 = one settled form.
    setConverge(value) {
      state.target = Math.max(0, Math.min(1, value));
      if (reduced) {
        render(state.time);
      }
    },
    // Puts the settling point under a screen position (the canonical word).
    setFocus(clientX, clientY) {
      const p = toSheet(clientX, clientY);
      if (p) {
        uniforms.uFocus.value.set(p.x, p.y);
      }
    },
    destroy() {
      stopLoop();
      ro.disconnect();
      host.removeEventListener("pointermove", onPointer);
      host.removeEventListener("pointerleave", onLeave);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
