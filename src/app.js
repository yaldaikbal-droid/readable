import {
  parseColor,
  toHex,
  contrastRatio,
  formatRatio,
  textChecks,
  suggestFix,
  paletteMatrix,
} from "./contrast.js";

const $ = (id) => document.getElementById(id);

const els = {
  fgPicker: $("fg-picker"),
  fgText: $("fg-text"),
  fgError: $("fg-error"),
  bgPicker: $("bg-picker"),
  bgText: $("bg-text"),
  bgError: $("bg-error"),
  swap: $("swap"),
  size: $("size"),
  sizeRange: $("size-range"),
  weight: $("weight"),
  specimen: $("specimen"),
  sizeNote: $("size-note"),
  marker: $("marker"),
  ratio: $("ratio-value"),
  checks: $("checks"),
  fixes: $("fixes"),
  paletteInput: $("palette-input"),
  paletteError: $("palette-error"),
  matrix: $("matrix"),
};

const state = {
  fg: parseColor("#5b6b7f"),
  bg: parseColor("#ffffff"),
  size: 16,
  weight: 400,
};

// ---------- URL state, so a result can be shared as a link ----------

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const fg = parseColor(params.get("fg") || "");
  const bg = parseColor(params.get("bg") || "");
  const size = Number(params.get("size"));
  const weight = Number(params.get("weight"));
  if (fg) state.fg = fg;
  if (bg) state.bg = bg;
  if (size >= 6 && size <= 200) state.size = size;
  if ([300, 400, 500, 600, 700, 800].includes(weight)) state.weight = weight;
}

function writeHash() {
  const params = new URLSearchParams({
    fg: toHex(state.fg).slice(1),
    bg: toHex(state.bg).slice(1),
    size: String(state.size),
    weight: String(state.weight),
  });
  history.replaceState(null, "", "#" + params.toString());
}

// ---------- Inputs ----------

function syncInputs() {
  els.fgPicker.value = toHex(state.fg);
  els.bgPicker.value = toHex(state.bg);
  els.fgText.value = toHex(state.fg);
  els.bgText.value = toHex(state.bg);
  els.size.value = state.size;
  els.sizeRange.value = Math.min(72, Math.max(10, state.size));
  els.weight.value = String(state.weight);
}

function bindColor(which, picker, text, error) {
  picker.addEventListener("input", () => {
    state[which] = parseColor(picker.value);
    text.value = picker.value;
    setError(text, error, "");
    render();
  });
  text.addEventListener("input", () => {
    const c = parseColor(text.value);
    if (!c) {
      setError(text, error, "Use a hex code like #1a2b3c or rgb(26, 43, 60).");
      return;
    }
    setError(text, error, "");
    state[which] = c;
    picker.value = toHex(c);
    render();
  });
  text.addEventListener("blur", () => {
    if (parseColor(text.value)) text.value = toHex(state[which]);
  });
}

function setError(input, el, message) {
  el.textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

bindColor("fg", els.fgPicker, els.fgText, els.fgError);
bindColor("bg", els.bgPicker, els.bgText, els.bgError);

els.swap.addEventListener("click", () => {
  [state.fg, state.bg] = [state.bg, state.fg];
  els.fgText.value = toHex(state.fg);
  els.bgText.value = toHex(state.bg);
  render();
});

els.size.addEventListener("input", () => {
  const v = Number(els.size.value);
  if (v >= 6 && v <= 200) {
    state.size = v;
    els.sizeRange.value = Math.min(72, Math.max(10, v));
    render();
  }
});
els.sizeRange.addEventListener("input", () => {
  state.size = Number(els.sizeRange.value);
  els.size.value = state.size;
  render();
});
els.weight.addEventListener("change", () => {
  state.weight = Number(els.weight.value);
  render();
});

// ---------- Rendering ----------

function rulerPosition(ratio) {
  // Logarithmic, so the thresholds at 3, 4.5 and 7 get room to breathe.
  return (Math.log(ratio) / Math.log(21)) * 100;
}

function render() {
  const ratio = contrastRatio(state.fg, state.bg);
  const checks = textChecks(ratio, state.size, state.weight);

  els.specimen.style.setProperty("--fg", toHex(state.fg));
  els.specimen.style.setProperty("--bg", toHex(state.bg));
  els.specimen.style.setProperty("--size", state.size + "px");
  els.specimen.style.setProperty("--weight", state.weight);
  els.sizeNote.textContent = checks.large
    ? `${state.size}px at weight ${state.weight} counts as large text.`
    : `${state.size}px at weight ${state.weight} counts as body text. Large text starts at 24px, or 18.66px in bold.`;

  els.marker.style.setProperty("--marker-at", rulerPosition(ratio) + "%");
  els.ratio.textContent = formatRatio(ratio);

  renderChecks(checks);
  renderFixes(ratio, checks);
  writeHash();
}

function renderChecks(checks) {
  const kind = checks.large ? "large text" : "body text";
  const rows = [
    {
      check: checks.aa,
      what: `Level AA for ${kind}`,
      note: "The level most laws and style guides ask for.",
    },
    {
      check: checks.aaa,
      what: `Level AAA for ${kind}`,
      note: "Enhanced contrast, helpful for low-vision readers and bright screens.",
    },
    {
      check: checks.ui,
      what: "Icons, borders and form fields",
      note: "Needed for anything people must see to use the interface.",
    },
  ];
  els.checks.replaceChildren(
    ...rows.map(({ check, what, note }) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span class="verdict ${check.pass ? "pass" : "fail"}">${check.pass ? "Passes" : "Fails"}</span>
        <span class="check-what">${what}<small>${note}</small></span>
        <span class="check-need">needs ${check.needed}:1</span>`;
      return li;
    }),
  );
}

function renderFixes(ratio, checks) {
  const target = !checks.aa.pass ? checks.aa.needed : !checks.aaa.pass ? checks.aaa.needed : null;
  if (!target) {
    els.fixes.replaceChildren();
    return;
  }
  const level = target === checks.aa.needed ? "AA" : "AAA";
  const textFix = suggestFix(state.fg, state.bg, target);
  const bgFix = suggestFix(state.bg, state.fg, target);

  const intro = document.createElement("p");
  intro.textContent = `The closest colours that reach ${level} (${target}:1), keeping the same hue:`;

  const list = document.createElement("ul");
  list.className = "fix-list";
  if (textFix) list.append(fixButton("Use text", textFix.color, state.bg, "fg"));
  if (bgFix) list.append(fixButton("Use background", state.fg, bgFix.color, "bg"));

  if (!textFix && !bgFix) {
    intro.textContent = `No small change gets this pair to ${level}. Try a much darker or lighter colour.`;
    els.fixes.replaceChildren(intro);
    return;
  }
  els.fixes.replaceChildren(intro, list);
}

function fixButton(label, fg, bg, which) {
  const li = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "fix-button";
  const hex = toHex(which === "fg" ? fg : bg);
  button.innerHTML = `<span class="fix-swatch" style="background:${toHex(bg)};color:${toHex(fg)}" aria-hidden="true">Aa</span>${label} ${hex}`;
  button.addEventListener("click", () => {
    state[which] = parseColor(hex);
    (which === "fg" ? els.fgText : els.bgText).value = hex;
    syncInputs();
    render();
  });
  li.append(button);
  return li;
}

// ---------- Palette ----------

function grade(ratio) {
  if (ratio >= 7) return { label: "AAA", cls: "" };
  if (ratio >= 4.5) return { label: "AA", cls: "" };
  if (ratio >= 3) return { label: "Large only", cls: "" };
  return { label: "Too low", cls: "fail-cell" };
}

function renderPalette() {
  const parts = els.paletteInput.value
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const bad = parts.filter((p) => !parseColor(p));
  const colors = [...new Set(parts.map(parseColor).filter(Boolean).map(toHex))];

  els.paletteError.textContent = bad.length
    ? `Skipped ${bad.length === 1 ? "one entry" : bad.length + " entries"} that isn't a colour: ${bad.slice(0, 3).join(", ")}.`
    : "";

  if (colors.length < 2) {
    els.matrix.replaceChildren();
    if (!bad.length) els.paletteError.textContent = "Add at least two colours to compare.";
    return;
  }

  const rgb = colors.map(parseColor);
  const m = paletteMatrix(rgb);

  const thead = document.createElement("thead");
  const head = document.createElement("tr");
  head.innerHTML = `<th scope="col"><span class="visually-hidden">Text colour, then background colour</span></th>` +
    colors.map((c) => `<th scope="col"><span class="head-swatch" style="background:${c}"></span>${c}</th>`).join("");
  thead.append(head);

  const tbody = document.createElement("tbody");
  colors.forEach((fg, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<th scope="row"><span class="head-swatch" style="background:${fg}"></span>${fg}</th>`;
    colors.forEach((bg, j) => {
      const td = document.createElement("td");
      if (i === j) {
        td.className = "self";
        td.innerHTML = `<span aria-label="same colour">·</span>`;
      } else {
        const g = grade(m[i][j]);
        td.className = g.cls;
        td.style.background = bg;
        td.style.color = fg;
        td.innerHTML = `${formatRatio(m[i][j])}<span class="grade">${g.label}</span>`;
        td.title = `${fg} text on ${bg}`;
      }
      tr.append(td);
    });
    tbody.append(tr);
  });

  els.matrix.replaceChildren(thead, tbody);
}

els.paletteInput.addEventListener("input", renderPalette);

// ---------- Start ----------

readHash();
syncInputs();
render();
renderPalette();
