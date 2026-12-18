# Readable

A free colour contrast and text size checker for designers. Pick a text colour, a background colour and a text size, and Readable tells you whether people will be able to read it, following [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

**Try it:** https://yaldaikbal-droid.github.io/readable/

It runs entirely in your browser. No sign-up, no tracking, and no colour ever leaves your computer.

## What it does

- **Contrast ratio on a ruler.** The ratio sits on a scale from 1:1 to 21:1, with the 3:1, 4.5:1 and 7:1 thresholds marked, so you can see how far a pair is from passing, not only whether it passes.
- **Checks that follow the text size.** WCAG relaxes the rules for large text (24px and up, or 18.66px and up in bold). Change the size or weight and the checks switch thresholds for you.
- **Closest passing colour.** When a pair fails, Readable suggests the nearest text colour and the nearest background colour that pass, keeping the same hue, so your palette stays recognisable. One click applies it.
- **Whole-palette grid.** Paste your brand colours and see every text and background pair at once, graded AAA, AA, large text only, or too low.
- **Shareable results.** The colours and size are kept in the page address, so you can send a link to a developer or a client.
- **Honest rounding.** Ratios are rounded down, so 4.499:1 shows as 4.49 and never as a pass.

## Use it

Open `index.html` in any modern browser. There is nothing to install or build.

To serve it locally:

```sh
npx serve .
```

## How the checks work

Contrast ratio uses the WCAG formula: each colour's relative luminance is computed from its sRGB channels, and the ratio is `(lighter + 0.05) / (darker + 0.05)`.

| Check | Body text | Large text |
| --- | --- | --- |
| AA | 4.5:1 | 3:1 |
| AAA | 7:1 | 4.5:1 |
| Icons, borders and form fields (1.4.11) | 3:1 | 3:1 |

The fix suggestions keep the colour's hue and saturation and move only its lightness, searching both darker and lighter and returning the smaller change.

All of this lives in [`src/contrast.js`](src/contrast.js), a small module with no dependencies that you can reuse in your own projects.

## Run the tests

```sh
npm test
```

Tests use Node's built-in test runner (Node 18 or later) and check the formula against known reference values, such as `#767676` on white being the lightest grey that passes AA.

## Ideas for next steps

- Right-to-left sample text, for checking Arabic and Hebrew interfaces
- APCA, the contrast method proposed for WCAG 3, shown alongside the WCAG 2 ratio
- A colour-blindness preview of the sample
- A Figma plugin that checks the selected layers

Suggestions and pull requests are welcome. Please open an issue first for anything large.

## Licence

[MIT](LICENSE)
