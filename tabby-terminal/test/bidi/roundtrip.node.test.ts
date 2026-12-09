import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { layoutLine, BLANK_STYLE } from '../../src/frontends/bidi/lineLayout.ts'
import { shapeLine } from '../../src/frontends/bidi/arabicShaping.ts'
import type { LogicalCell } from '../../src/frontends/bidi/lineLayout.ts'

const cases = [
    'مرحبا بالعالم',
    'cd /home/user/مشاريع && ls -la | grep 123',
    'English ثم عربي then 456 numbers',
    'أقواس (نص) [path] {brackets} ١٢٣',
    'لا تبدأ بـ lam-alef',
    'mixed أ ب ت ث ج 12:30 time',
]

function cellsOf (src: string): LogicalCell[] {
    return Array.from(src).map(ch => ({
        cp: ch.codePointAt(0) as number,
        style: { ...BLANK_STYLE },
    }))
}

describe('end-to-end logical <-> visual round trip', () => {
    for (const src of cases) {
        it(`preserves ${JSON.stringify(src)} exactly`, () => {
            const cells = cellsOf(src)
            const layout = layoutLine(cells, 120)

            const recovered = layout.cells
                .slice()
                .sort((a, b) => a.logical - b.logical)
                .map(c => String.fromCodePoint(cells[c.logical].cp))
                .join('')
            assert.equal(recovered, src)

            const idxs = layout.cells.map(c => c.logical).sort((a, b) => a - b)
            assert.equal(new Set(idxs).size, idxs.length)
            assert.deepEqual(idxs, cells.map((_, i) => i))

            const shaped = shapeLine(src)
            assert.equal(shaped.length, Array.from(src).length)
        })
    }

    it('keeps strong Latin runs internally ordered per the bidi algorithm', () => {
        const src = 'انظر home/user/file الآن'
        const layout = layoutLine(cellsOf(src), 120)
        const visual = layout.cells
            .slice()
            .sort((a, b) => a.column - b.column)
            .filter(c => !c.hidden)
            .map(c => String.fromCodePoint(c.cp))
            .join('')
        assert.ok(visual.includes('home/user/file'))
        const idx = visual.indexOf('home/user/file')
        assert.equal(visual.slice(idx, idx + 14), 'home/user/file')
    })

    it('produces connected Arabic presentation forms in display order', () => {
        const layout = layoutLine(cellsOf('كتاب'), 120)
        const glyphs = layout.cells
            .slice()
            .sort((a, b) => a.column - b.column)
            .map(c => c.cp)
        assert.ok(glyphs.every(cp => cp >= 0xFE70 && cp <= 0xFEFE))
        assert.deepEqual(glyphs, [0xFE8F, 0xFE8E, 0xFE98, 0xFEDB])
    })
})
