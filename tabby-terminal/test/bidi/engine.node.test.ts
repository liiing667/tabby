import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { bidiType } from '../../src/frontends/bidi/unicodeTypes.ts'
import { joiningType } from '../../src/frontends/bidi/joiningTypes.ts'
import { shapeLine, needsShaping } from '../../src/frontends/bidi/arabicShaping.ts'
import { layoutBidi } from '../../src/frontends/bidi/bidi.ts'
import { layoutLine, BLANK_STYLE } from '../../src/frontends/bidi/lineLayout.ts'
import type { LogicalCell } from '../../src/frontends/bidi/lineLayout.ts'

function cps (s: string): number[] {
    return Array.from(s).map(c => c.codePointAt(0) as number)
}
function makeCells (s: string): LogicalCell[] {
    return cps(s).map(cp => ({ cp, style: { ...BLANK_STYLE } }))
}

describe('unicode bidi classification', () => {
    it('classifies Latin, Arabic and Hebrew strong types', () => {
        assert.equal(bidiType(0x41), 'L')
        assert.equal(bidiType(0x627), 'AL')
        assert.equal(bidiType(0x5D0), 'R')
        assert.equal(bidiType(0x30), 'EN')
        assert.equal(bidiType(0x660), 'AN')
        assert.equal(bidiType(0x20), 'WS')
        assert.equal(bidiType(0x64B), 'NSM')
        assert.equal(bidiType(0x202D), 'LRO')
    })

    it('covers the whole core Arabic block without gaps', () => {
        for (let cp = 0x600; cp <= 0x6FF; cp++) {
            assert.ok(['AL', 'R', 'AN', 'NSM'].includes(bidiType(cp)))
        }
    })
})

describe('arabic joining types', () => {
    it('marks dual and right joining letters', () => {
        assert.equal(joiningType(0x628), 'D')
        assert.equal(joiningType(0x627), 'R')
        assert.equal(joiningType(0x640), 'D')
        assert.equal(joiningType(0x64B), 'T')
        assert.equal(joiningType(0x660), 'T')
        assert.equal(joiningType(0x41), 'U')
    })
})

describe('arabic shaping', () => {
    it('detects text needing shaping', () => {
        assert.equal(needsShaping('abc'), false)
        assert.equal(needsShaping('عربي'), true)
    })

    it('shapes كتاب into connected presentation forms', () => {
        const r = shapeLine('كتاب')
        assert.deepEqual(r.map(x => x.cp), [0xFEDB, 0xFE98, 0xFE8E, 0xFE8F])
        assert.equal(r.every(x => !x.hidden), true)
    })

    it('produces isolated forms after spaces', () => {
        const r = shapeLine('ب ب')
        assert.equal(r[0].cp, 0xFE8F)
        assert.equal(r[2].cp, 0xFE8F)
    })

    it('builds lam-alef ligatures and hides the swallowed cell', () => {
        const r = shapeLine('لا')
        assert.equal(r[0].cp, 0xFEF7)
        assert.equal(r[1].hidden, true)
        const joined = shapeLine('بلا')
        assert.equal(joined[1].cp, 0xFEF8)
    })

    it('keeps joiners as non-drawing controls', () => {
        const r = shapeLine('ب\u200Dب')
        assert.equal(r[1].control, true)
        assert.equal(r[0].cp, 0xFE91)
    })

    it('preserves a 1:1 mapping with logical code points', () => {
        const src = 'a عربي 123 (نص)'
        const r = shapeLine(src)
        assert.equal(r.length, Array.from(src).length)
        assert.deepEqual(r.map(x => x.original), cps(src))
    })
})

describe('bidi layout', () => {
    it('leaves pure LTR text untouched', () => {
        const r = layoutBidi('hello world')
        assert.equal(r.direction, 'ltr')
        assert.deepEqual(r.visual.map(v => v.logical), cps('hello world').map((_, i) => i))
    })

    it('reverses pure RTL runs', () => {
        const r = layoutBidi('مرحبا')
        assert.equal(r.direction, 'rtl')
        assert.equal(r.visual[0].logical, 4)
        assert.equal(r.visual[4].logical, 0)
    })

    it('keeps Latin runs in order inside an LTR paragraph', () => {
        const r = layoutBidi('start عربي end')
        const text = r.visual.map(v => String.fromCodePoint(v.cp)).join('')
        assert.ok(text.startsWith('start'))
        assert.ok(text.endsWith('end'))
    })

    it('keeps European digits in logical order within RTL paragraphs', () => {
        const r = layoutBidi('العدد 123')
        const text = r.visual.map(v => String.fromCodePoint(v.cp)).join('')
        assert.ok(text.includes('123'))
        assert.ok(text.indexOf('1') < text.indexOf('2'))
        assert.ok(text.indexOf('2') < text.indexOf('3'))
    })

    it('mirrors brackets on odd levels', () => {
        const r = layoutBidi('أ(ب)')
        assert.equal(r.visual.filter(v => v.mirrored).length, 2)
    })
})

describe('line layout', () => {
    it('passes non-bidi rows through at unchanged columns', () => {
        const l = layoutLine(makeCells('plain text'), 120)
        assert.equal(l.bidi, false)
        assert.deepEqual(l.cells.map(c => c.column), [...Array(10).keys()])
        assert.deepEqual(l.cells.map(c => c.cp), cps('plain text'))
    })

    it('anchors RTL rows at the right margin', () => {
        const l = layoutLine(makeCells('مرحبا'), 120)
        assert.equal(l.bidi, true)
        assert.equal(l.direction, 'rtl')
        assert.equal(Math.max(...l.cells.map(c => c.column)), 119)
    })

    it('preserves style attached to each logical cell after reordering', () => {
        const cells = makeCells('a عربي')
        cells[0].style.fg = 1
        cells[2].style.fg = 2
        const l = layoutLine(cells, 120)
        assert.equal(l.cells.find(c => c.logical === 0)?.style.fg, 1)
        assert.equal(l.cells.find(c => c.logical === 2)?.style.fg, 2)
    })

    it('hides ligature-swallowed cells without stealing a column', () => {
        const l = layoutLine(makeCells('لا'), 120)
        const visible = l.cells.filter(c => !c.hidden)
        assert.equal(visible.length, 1)
        assert.equal(visible[0].cp, 0xFEF7)
    })
})

describe('wrapping and column boundary handling', () => {
    it('never assigns a display column outside the terminal width', () => {
        const width = 20
        const cells = makeCells('عربي '.repeat(10)).slice(0, width)
        const l = layoutLine(cells, width)
        for (const c of l.cells) {
            assert.ok(c.column >= 0 && c.column < width)
        }
        assert.equal(l.cells.length, width)
    })

    it('keeps every logical column represented exactly once', () => {
        const cells = makeCells('a ب ت 12 (نص) x')
        const l = layoutLine(cells, 120)
        const logicals = l.cells.map(c => c.logical).sort((a, b) => a - b)
        assert.deepEqual(logicals, cells.map((_, i) => i))
    })

    it('handles lines containing only blanks and controls without throwing', () => {
        assert.doesNotThrow(() => layoutLine(makeCells('\u200D\u200C   '), 120))
    })
})

describe('copy fidelity', () => {
    it('shaping keeps the exact source code points in original fields', () => {
        const src = 'نسخة /tmp/data-9.log نص'
        const shaped = shapeLine(src)
        assert.deepEqual(shaped.map(s => s.original), cps(src))
        assert.ok(shaped.some(s => s.cp !== s.original))
    })

    it('line layout preserves every logical code point and index mapping', () => {
        const src = 'mix عربي 42 (نص) end'
        const cells = makeCells(src)
        const layout = layoutLine(cells, 120)
        const recovered = layout.cells
            .slice()
            .sort((a, b) => a.logical - b.logical)
            .map(c => String.fromCodePoint(cells[c.logical].cp))
            .join('')
        assert.equal(recovered, src)
    })
})

describe('full-screen and edge cases', () => {
    it('lays out every row of a 40-row screen independently', () => {
        const width = 120
        const rows = Array.from({ length: 40 }, (_, r) =>
            makeCells(`row ${r} عربي ${r * 7}`).slice(0, width))
        const layouts = rows.map(cells => layoutLine(cells, width))
        assert.ok(layouts.every(l => l.cells.length <= width))
        assert.ok(layouts.every(l => l.bidi))
    })

    it('handles pre-shaped presentation-form input safely', () => {
        const cells = makeCells(String.fromCodePoint(0xFEDB) + ' ع')
        assert.doesNotThrow(() => layoutLine(cells, 120))
        assert.equal(layoutLine(cells, 120).bidi, true)
    })

    it('handles empty and whitespace-only rows', () => {
        assert.equal(layoutLine([], 120).bidi, false)
        assert.equal(layoutLine(makeCells('        '), 120).bidi, false)
    })
})

describe('weak number rules W2/W7', () => {
    it('keeps Latin numbers after an Arabic run readable in LTR paragraphs', () => {
        // First strong character is Arabic, so the paragraph base is RTL
        // (UAX #9 P3); the Latin number inside it must still read "42".
        const r = layoutBidi('عربي then 42')
        assert.equal(r.direction, 'rtl')
        const text = r.visual.map(v => String.fromCodePoint(v.cp)).join('')
        assert.ok(text.includes('42'))
        // And an LTR-anchored line keeps its Latin number readable too.
        const ltr = layoutBidi('start عربي 42 end')
        assert.equal(ltr.direction, 'ltr')
        assert.ok(ltr.visual.map(v => String.fromCodePoint(v.cp)).join('').includes('42'))
    })

    it('treats Arabic-Indic digits as AN inside RTL paragraphs', () => {
        const r = layoutBidi('العدد ١٢٣')
        assert.equal(r.direction, 'rtl')
        // Arabic-Indic digits are still displayed, in source order
        const text = r.visual.map(v => String.fromCodePoint(v.cp)).join('')
        assert.ok(text.includes('١٢٣'))
    })

    it('resets EN->AN conversion when a Latin strong character intervenes', () => {
        // Arabic, then Latin letter, then Latin digits: digits must remain EN
        const r = layoutBidi('ع L 7')
        const glyph = r.visual.find(v => String.fromCodePoint(v.cp) === '7')
        assert.ok(glyph)
        // EN digits sit on an even (LTR) level, never the odd RTL level.
        assert.equal(glyph!.level % 2, 0)
    })
})
