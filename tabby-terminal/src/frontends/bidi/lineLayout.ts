/**
 * Line-level layout combining Arabic shaping and bidi reordering.
 *
 * The terminal hands over the logical contents of one row together with the
 * SGR style of every cell. The engine returns visual display cells that keep
 * their original style attached, so color boundaries never move glyphs and
 * copy/selection still sees the untouched logical buffer.
 */

import { layoutBidi } from './bidi'
import { shapeLine, needsShaping, ShapedCell } from './arabicShaping'

/** Style information captured from one terminal grid cell. */
export interface CellStyle {
    fg: number
    bg: number
    bold: boolean
    dim: boolean
    italic: boolean
    underline: boolean
    blink: boolean
    inverse: boolean
    invisible: boolean
    strikethrough: boolean
    width: number
}

export interface LogicalCell {
    cp: number
    style: CellStyle
}

export interface DisplayCell {
    /** Column this cell occupies on screen, 0-based. */
    column: number
    /** Logical index in the source row. */
    logical: number
    /** Code point to draw (presentation form / mirrored bracket / original). */
    cp: number
    /** The cell contributes no glyph (ligature swallow or format control). */
    hidden: boolean
    /** Rendering level: even = LTR run, odd = RTL run. */
    level: number
    style: CellStyle
}

export interface LineLayout {
    direction: 'ltr' | 'rtl'
    cells: DisplayCell[]
    /** True when the row contains Arabic/Hebrew content worth reordering. */
    bidi: boolean
}

export const BLANK_STYLE: CellStyle = {
    fg: 0, bg: 0, bold: false, dim: false, italic: false, underline: false,
    blink: false, inverse: false, invisible: false, strikethrough: false, width: 1,
}

function containsBidi (text: string): boolean {
    for (const ch of text) {
        const cp = ch.codePointAt(0) as number
        if (
            cp >= 0x0590 && cp <= 0x08FF ||       // Hebrew + Arabic blocks
            cp >= 0xFB1D && cp <= 0xFDFF ||       // presentation forms A
            cp >= 0xFE70 && cp <= 0xFEFE ||       // presentation forms B
            cp === 0x200E || cp === 0x200F ||
            cp >= 0x2066 && cp <= 0x2069 ||
            cp >= 0x202A && cp <= 0x202E
        ) {
            return true
        }
    }
    return false
}

/**
 * Compute the visual layout of one logical row.
 *
 * @param cells logical cells in storage order (one entry per grid column,
 *              including trailing blanks up to the terminal width)
 * @param width terminal column count
 */
export function layoutLine (cells: LogicalCell[], width: number): LineLayout {
    const text = cells.map(c => String.fromCodePoint(c.cp)).join('')

    if (!containsBidi(text)) {
        return {
            direction: 'ltr',
            bidi: false,
            cells: cells.map((c, column) => ({
                column,
                logical: column,
                cp: c.cp,
                hidden: false,
                level: 0,
                style: c.style,
            })),
        }
    }

    // 1. Shape Arabic in logical order; null for rows with no Arabic letters.
    const shaped: ShapedCell[] | undefined = needsShaping(text) ? shapeLine(text) : undefined

    // 2. Resolve bidi ordering on the original logical code points.
    const bidi = layoutBidi(text)
    const visualRank = new Map<number, number>()
    bidi.visual.forEach((v, rank) => visualRank.set(v.logical, rank))

    // 3. One display cell per grid column. Ignored bidi controls and ligature
    // swallows are blank placeholders so column count never changes.
    const display: DisplayCell[] = []
    const limit = Math.min(cells.length, width)
    for (let logical = 0; logical < limit; logical++) {
        const rank = visualRank.get(logical)
        const visual = rank !== undefined ? bidi.visual[rank] : undefined
        const sh = shaped ? shaped[logical] : undefined
        const ligatureHidden = sh ? sh.hidden : false
        const controlHidden = sh ? sh.control : false
        const ignored = visual === undefined
        const hidden = ignored || ligatureHidden || controlHidden

        let cp: number
        if (!hidden) {
            // Shaping takes precedence; otherwise use the (possibly mirrored)
            // code point produced by the bidi engine.
            cp = sh && !sh.hidden && !sh.control ? sh.cp : visual!.cp
        } else {
            cp = 0x20
        }

        display.push({
            column: -1,
            logical,
            cp,
            hidden,
            level: visual ? visual.level : (bidi.levels[logical] ?? 0),
            style: cells[logical].style,
        })
    }

    // 4. Visible cells fill columns in bidi visual order. LTR paragraphs start
    // at the left margin; RTL ones are right-aligned, with overflow clipped at
    // the left. Every cell keeps a valid in-range column.
    const visible = display
        .filter(d => !d.hidden)
        .sort((a, b) => visualRank.get(a.logical)! - visualRank.get(b.logical)!)
    const rtl = bidi.direction === 'rtl'
    // Trailing blanks do not count toward the right margin anchor, so a short
    // RTL line still hugs the right edge of the terminal.
    let lastNonBlank = -1
    for (const d of visible) {
        if (d.cp !== 0x20) {
            lastNonBlank = Math.max(lastNonBlank, visualRank.get(d.logical) ?? -1)
        }
    }
    const contentCount = rtl && lastNonBlank >= 0 ? lastNonBlank + 1 : visible.length
    const startColumn = rtl ? Math.max(0, width - contentCount) : 0
    visible.forEach((d, i) => {
        d.column = Math.min(width - 1, startColumn + i)
    })
    // Hidden placeholders reuse columns that never carry a painted glyph.
    const used = new Set(visible.map(d => d.column))
    let spare = 0
    for (const d of display) {
        if (d.hidden) {
            while (used.has(spare)) {
                spare++
            }
            d.column = Math.min(width - 1, spare)
            used.add(d.column)
        }
    }

    return {
        direction: bidi.direction,
        bidi: true,
        cells: display,
    }
}
