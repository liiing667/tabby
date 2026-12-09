# Bidirectional text and Arabic shaping

This package adds correct Arabic letter joining and bidirectional (RTL/LTR
mixed) rendering to the terminal **without any new runtime dependency**.

## Why an overlay instead of changing the buffer

xterm.js stores one code point per grid cell and assumes left-to-right,
unshaped glyphs. Rewriting its buffer would break PTY semantics: copied text,
cursor placement, overtype input and mouse reporting all depend on the exact
logical characters and cell positions emitted by the program.

Instead, `BidiAddon` leaves xterm fully in charge of the stateful parts
(buffer, hidden textarea/IME, mouse reporting, native DOM selection) and adds
a **non-interactive visual overlay** on top of the glyph layer:

- the overlay container has `pointer-events: none` and `aria-hidden`, so every
  keyboard/mouse event and the native selection behave exactly as before;
- copy/selection still reads xterm's logical buffer, so the copied character
  order is the original order — shaping and reordering only change what is
  painted, never what is stored;
- rows without Arabic/Hebrew content are not painted by the overlay at all, so
  the normal (optionally WebGL) renderer handles them unchanged;
- every glyph is real text in the configured monospace font, never an image.

## Pipeline (per row)

1. `unicodeTypes.ts` — Bidi_Class classification via a sorted interval table
   (UAX #9), binary searched; no generated data file.
2. `joiningTypes.ts` — Arabic joining types (R/D/T/U).
3. `arabicShaping.ts` — UAX #31 joining: selects isolated/final/initial/medial
   Presentation Forms-B, handles ZWJ/ZWNJ and lam-alef ligatures. A swallowed
   ligature cell is flagged `hidden`, never removed, so the grid width is
   preserved.
4. `bidi.ts` — UAX #9 weak (W1-W7), neutral (N1/N2) and implicit (I1/I2)
   rules, bracket mirroring (L4) and the L2 level reversal.
5. `lineLayout.ts` — combines shaping + bidi into display cells positioned on
   the fixed-width grid, keeping each cell's original SGR style attached so
   color boundaries never move glyphs.
6. `bidiAddon.ts` — reads xterm's visible rows, caches layouts per row key, and
   paints absolutely-positioned text spans aligned to the cell grid. A hollow
   visual cursor follows the logical cursor position inside bidi rows.

## Guarantees

- **Logical order preserved**: display cells carry their source index; the
  buffer and clipboard are never rewritten.
- **No loss/duplication**: one display cell per grid column; ligatures and
  format controls become blank placeholders rather than deleting columns.
- **Interactive**: xterm's textarea, cursor, overtype, mouse and selection
  remain authoritative.
- **Cheap**: pure in-memory tables (~84 KB of source), no helper processes,
  per-row layout in the sub-millisecond range (see `test/bidi`).
- **Fail-safe**: internal xterm APIs are accessed defensively; if a cell
  constructor is unavailable a shim is used, and the feature can be disabled
  with the `terminal.bidirectionalText` setting.
