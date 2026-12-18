// Colour contrast and text-size checks, following WCAG 2.2.
// Pure functions with no browser dependencies, so they run in Node tests too.

/** Parse "#abc", "#aabbcc", "abc", "rgb(1, 2, 3)". Returns {r,g,b} (0-255) or null. */
export function parseColor(input) {
  if (typeof input !== "string") return null;
  const s = input.trim().toLowerCase();

  const rgb = s.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/);
  if (rgb) {
    const [r, g, b] = rgb.slice(1, 4).map(Number);
    if ([r, g, b].some((v) => v > 255)) return null;
    return { r, g, b };
  }

  let hex = s.startsWith("#") ? s.slice(1) : s;
  if (!/^[0-9a-f]+$/.test(hex)) return null;
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  if (hex.length !== 6) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

export function toHex({ r, g, b }) {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

function channel(v) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function relativeLuminance({ r, g, b }) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio between two colours, from 1 to 21. */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Round down to 2 decimals, so 4.499 never shows as a passing 4.5. */
export function formatRatio(ratio) {
  return (Math.floor(ratio * 100) / 100).toFixed(2);
}

/**
 * WCAG counts text as "large" at 24px and up, or 18.66px (14pt) and up when bold.
 * @param {number} sizePx
 * @param {number} weight CSS font weight
 */
export function isLargeText(sizePx, weight) {
  return sizePx >= 24 || (sizePx >= 18.66 && weight >= 700);
}

/** The thresholds that apply to text of this size, and whether the ratio meets them. */
export function textChecks(ratio, sizePx, weight) {
  const large = isLargeText(sizePx, weight);
  const aa = large ? 3 : 4.5;
  const aaa = large ? 4.5 : 7;
  return {
    large,
    aa: { needed: aa, pass: ratio >= aa },
    aaa: { needed: aaa, pass: ratio >= aaa },
    // Icons, borders and form controls (WCAG 1.4.11).
    ui: { needed: 3, pass: ratio >= 3 },
  };
}

// HSL helpers for fix suggestions.
function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h / 6, s, l };
}

function hslToRgb({ h, s, l }) {
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
  const hue = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 /3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: hue(p, q, h + 1 / 3) * 255,
    g: hue(p, q, h) * 255,
    b: hue(p, q, h - 1 / 3) * 255,
  };
}

/**
 * Find the colour closest to `fg` (same hue and saturation, lightness moved as
 * little as possible) that reaches `target` against `bg`. Tries both darker and
 * lighter, and returns the smaller change. Returns null if neither direction works.
 */
export function suggestFix(fg, bg, target) {
  const start = rgbToHsl(fg);
  if (contrastRatio(fg, bg) >= target) return { color: fg, change: 0 };

  const search = (dir) => {
    // Binary search on lightness between the start and the extreme in `dir`.
    let lo = start.l;
    let hi = dir < 0 ? 0 : 1;
    const at = (l) => {
      const rgb = hslToRgb({ ...start, l });
      const rounded = { r: Math.round(rgb.r), g: Math.round(rgb.g), b: Math.round(rgb.b) };
      return rounded;
    };
    if (contrastRatio(at(hi), bg) < target) return null;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (contrastRatio(at(mid), bg) >= target) hi = mid;
      else lo = mid;
    }
    // Rounding can land just under the target; step outward until it passes.
    let l = hi;
    let c = at(l);
    while (contrastRatio(c, bg) < target && l >= 0 && l <= 1) {
      l += dir * 0.002;
      c = at(Math.min(1, Math.max(0, l)));
    }
    return { color: c, change: Math.abs(l - start.l) };
  };

  const options = [search(-1), search(1)].filter(Boolean);
  if (!options.length) return null;
  return options.sort((a, b) => a.change - b.change)[0];
}

/** Every pair from a palette, with its ratio. */
export function paletteMatrix(colors) {
  return colors.map((fg) => colors.map((bg) => contrastRatio(fg, bg)));
}
