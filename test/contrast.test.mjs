import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseColor,
  toHex,
  contrastRatio,
  formatRatio,
  isLargeText,
  textChecks,
  suggestFix,
  paletteMatrix,
} from "../src/contrast.js";

const black = { r: 0, g: 0, b: 0 };
const white = { r: 255, g: 255, b: 255 };

test("parses hex, short hex and rgb()", () => {
  assert.deepEqual(parseColor("#fff"), white);
  assert.deepEqual(parseColor("000000"), black);
  assert.deepEqual(parseColor("rgb(18, 52, 86)"), { r: 18, g: 52, b: 86 });
  assert.deepEqual(parseColor(" #1A2B3C "), { r: 26, g: 43, b: 60 });
});

test("rejects bad input", () => {
  assert.equal(parseColor("#12"), null);
  assert.equal(parseColor("red"), null);
  assert.equal(parseColor("rgb(300, 0, 0)"), null);
  assert.equal(parseColor(42), null);
});

test("black on white is 21:1, same colour is 1:1", () => {
  assert.equal(contrastRatio(black, white), 21);
  assert.equal(contrastRatio(white, black), 21);
  assert.equal(contrastRatio(white, white), 1);
});

test("matches known reference values", () => {
  // #767676 on white is the classic lightest grey that passes AA (4.54:1).
  assert.equal(formatRatio(contrastRatio(parseColor("#767676"), white)), "4.54");
  // #777777 just fails (4.47:1).
  assert.equal(formatRatio(contrastRatio(parseColor("#777777"), white)), "4.47");
});

test("formatRatio never rounds a fail up to a pass", () => {
  assert.equal(formatRatio(4.499), "4.49");
});

test("large text thresholds", () => {
  assert.equal(isLargeText(16, 400), false);
  assert.equal(isLargeText(24, 400), true);
  assert.equal(isLargeText(19, 700), true);
  assert.equal(isLargeText(19, 600), false);
  assert.equal(isLargeText(18, 700), false);
});

test("text checks use the right thresholds", () => {
  const small = textChecks(4.6, 16, 400);
  assert.equal(small.aa.needed, 4.5);
  assert.equal(small.aa.pass, true);
  assert.equal(small.aaa.pass, false);
  const big = textChecks(3.2, 32, 400);
  assert.equal(big.aa.needed, 3);
  assert.equal(big.aa.pass, true);
  assert.equal(big.ui.pass, true);
});

test("suggestFix finds a passing colour close to the original", () => {
  const fg = parseColor("#999999");
  const fix = suggestFix(fg, white, 4.5);
  assert.ok(fix);
  assert.ok(contrastRatio(fix.color, white) >= 4.5);
  // The lightest grey that passes on white, not a jump to black.
  assert.equal(toHex(fix.color), "#767676");
});

test("suggestFix on a dark background goes lighter", () => {
  const bg = parseColor("#14213d");
  const fg = parseColor("#3a5a8c");
  const fix = suggestFix(fg, bg, 4.5);
  assert.ok(fix);
  assert.ok(contrastRatio(fix.color, bg) >= 4.5);
  assert.ok(fix.color.r + fix.color.g + fix.color.b > fg.r + fg.g + fg.b);
});

test("suggestFix returns the colour unchanged when it already passes", () => {
  const fix = suggestFix(black, white, 7);
  assert.deepEqual(fix.color, black);
  assert.equal(fix.change, 0);
});

test("suggestFix returns null when nothing can reach the target", () => {
  // Mid grey background: no colour reaches 21:1.
  assert.equal(suggestFix(black, parseColor("#808080"), 21), null);
});

test("palette matrix is symmetric", () => {
  const m = paletteMatrix([black, white, parseColor("#767676")]);
  assert.equal(m[0][1], m[1][0]);
  assert.equal(m[2][2], 1);
});
