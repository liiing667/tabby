import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { layoutLine, BLANK_STYLE } from '../../src/frontends/bidi/lineLayout.ts'
import type { LogicalCell } from '../../src/frontends/bidi/lineLayout.ts'

function cps (s: string): number[] {
    return Array.from(s).map(c => c.codePointAt(0) as number)
}

function row (text: string, width: number): LogicalCell[] {
    const base = cps(text).map(cp => ({ cp, style: { ...BLANK_STYLE } }))
    while (base.length < width) {
        base.push({ cp: 0x20, style: { ...BLANK_STYLE } })
    }
    return base.slice(0, width)
}

describe('bidi performance on the target 120x40 terminal', () => {
    it('lays out a full mixed Arabic/Latin row far under the 100ms budget', () => {
        const width = 120
        const sample = 'user@host:~/tmp$ cat ملف-عربي.txt && echo 12345 (نص) عربي/english mix '
        const cells = row(sample.repeat(3), width)

        for (let i = 0; i < 50; i++) {
            layoutLine(cells, width)
        }
        const samples: number[] = []
        for (let i = 0; i < 200; i++) {
            const start = performance.now()
            layoutLine(cells, width)
            samples.push(performance.now() - start)
        }
        samples.sort((a, b) => a - b)
        const p95 = samples[Math.floor(samples.length * 0.95)]
        // Engine budget is a small fraction of the 100ms end-to-end requirement.
        assert.ok(p95 < 5, `p95 was ${p95}ms`)
    })

    it('keeps a 40-row full-screen layout comfortably under budget', () => {
        const width = 120
        const rows = Array.from({ length: 40 }, () =>
            row('output سطر عربي mixed /home/user/docs 42 ', width))
        const start = performance.now()
        for (const r of rows) {
            layoutLine(r, width)
        }
        const elapsed = performance.now() - start
        assert.ok(elapsed < 100, `elapsed was ${elapsed}ms`)
    })
})
