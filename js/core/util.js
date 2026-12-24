export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const TAU = Math.PI * 2;
export const wrap = a => {
  a = (a + Math.PI) % TAU;
  return (a < 0 ? a + TAU : a) - Math.PI;
};
export const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const turnTo = (a, b, max) => {
  const d = wrap(b - a);
  return a + clamp(d, -max, max);
};
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
/* today where you are, as 2026-12-31 */
export function localDay() {
  const d = new Date(),
    two = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
/* ['a', 'b', 'c'] -> 'a, b and c' */
export const listOf = L =>
  L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L.at(-1)}` : L[0] || '';
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angleTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export function events() {
  const L = {};
  return {
    on: (n, f) => (
      (L[n] ||= []).push(f),
      () => {
        L[n] = L[n].filter(g => g !== f);
      }
    ),
    emit: (n, ...a) => {
      for (const f of L[n] || []) f(...a);
    },
  };
}
export const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};
export const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/* find one element, or a list of them, inside another */
export const $ = (root, q) => root.querySelector(q);
export const $$ = (root, q) => [...root.querySelectorAll(q)];
