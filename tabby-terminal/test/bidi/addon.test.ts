// @vitest-environment happy-dom
import { describe, expect, it, beforeEach, vi } from 'vitest'
import { BidiAddon } from '../../src/frontends/bidi/bidiAddon'

// Minimal mock of the xterm surface the addon consumes.
function makeCell (cp: number, fg = 0, bg = 0) {
    return {
        _cp: cp, _fg: fg, _bg: bg,
        getCode: () => cp,
        getChars: () => String.fromCodePoint(cp),
        getWidth: () => 1,
        getFgColor: () => fg,
        getBgColor: () => bg,
        isBold: () => false,
        isDim: () => false,
        isItalic: () => false,
        isUnderline: () => false,
        isBlink: () => false,
        isInvisible: () => false,
        isInverse: () => false,
        isStrikethrough: () => false,
        isDefault: () => true,
        isDefaultForeground: () => fg === 0,
        isDefaultBackground: () => bg === 0,
    }
}

class MockLine {
    constructor (private chars: number[]) {}
    get length () { return this.chars.length }
    getCell (x: number, cell: any) {
        return makeCell(this.chars[x])
    }
}

class MockCellData {
    getCode () { return 0x20 }
    getChars () { return ' ' }
    getWidth () { return 1 }
    getFgColor () { return 0 }
    getBgColor () { return 0 }
    isBold () { return false }
    isDim () { return false }
    isItalic () { return false }
    isUnderline () { return false }
    isBlink () { return false }
    isInvisible () { return false }
    isInverse () { return false }
    isStrikethrough () { return false }
    isDefault () { return true }
    isDefaultForeground () { return true }
    isDefaultBackground () { return true }
}

function makeTerminal (rows: number[][]) {
    const width = Math.max(...rows.map(r => r.length))
    const lines = rows.map(r => new MockLine(r))
    const listeners: Record<string, Function[]> = { render: [], resize: [] }
    const element = document.createElement('div')
    document.body.appendChild(element)
    const terminal: any = {
        element,
        cols: width,
        rows: rows.length,
        options: { theme: { background: '#111111', foreground: '#eeeeee' } },
        buffer: {
            active: {
                viewportY: 0,
                baseY: 0,
                getLine: (i: number) => lines[i],
            },
        },
        onRender: (fn: Function) => { listeners.render.push(fn); return { dispose () {} } },
        onResize: (fn: Function) => { listeners.resize.push(fn); return { dispose () {} } },
        CellData: MockCellData,
        _fire: () => listeners.render.forEach(fn => fn()),
    }
    return terminal
}

function cps (s: string) { return Array.from(s).map(c => c.codePointAt(0) as number) }

describe('BidiAddon overlay', () => {
    beforeEach(() => {
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
            cb(0)
            return 1
        })
    })

    it('creates a non-interactive overlay with pointer events disabled', () => {
        const t = makeTerminal([cps('مرحبا')])
        const addon = new BidiAddon({
            getCellSize: () => ({ width: 8, height: 16 }),
            getBackground: () => '#111111',
            getFont: () => ({ family: 'mono', size: 14, lineHeight: 1 }),
        })
        addon.activate(t)
        const container = t.element.querySelector('.tabby-bidi-container') as HTMLElement
        expect(container).toBeTruthy()
        expect(container.style.pointerEvents).toBe('none')
        const screen = t.element.querySelector('.tabby-bidi-screen') as HTMLElement
        expect(screen.getAttribute('aria-hidden')).toBe('true')
        const row = t.element.querySelector('.tabby-bidi-row') as HTMLElement
        expect(row).toBeTruthy()
        // Every column covered, shaped Arabic glyphs are real text nodes.
        expect(row.childElementCount).toBe(5)
        const glyphs = [...row.children].map(c => c.textContent)
        expect(glyphs.some(g => g && g.codePointAt(0)! >= 0xFE70)).toBe(true)
        addon.dispose()
        expect(t.element.querySelector('.tabby-bidi-container')).toBeNull()
    })

    it('does not build an overlay for pure LTR rows', () => {
        const t = makeTerminal([cps('plain english only')])
        const addon = new BidiAddon({
            getCellSize: () => ({ width: 8, height: 16 }),
            getBackground: () => '#111111',
            getFont: () => ({ family: 'mono', size: 14, lineHeight: 1 }),
        })
        addon.activate(t)
        expect(t.element.querySelector('.tabby-bidi-row')).toBeNull()
    })

    it('positions RTL glyphs anchored at the right margin', () => {
        const t = makeTerminal([cps('مرحبا')])
        const addon = new BidiAddon({
            getCellSize: () => ({ width: 10, height: 20 }),
            getBackground: () => '#111111',
            getFont: () => ({ family: 'mono', size: 14, lineHeight: 1 }),
        })
        addon.activate(t)
        const cells = [...t.element.querySelectorAll('.tabby-bidi-cell')] as HTMLElement[]
        const xs = cells.map(c => parseInt((c.style.transform.match(/translateX\((-?\d+)px\)/) || [])[1] || '0', 10))
        // width passed in render equals line length here (5), so right
        // margin anchor places the last glyph at column 4 => 40px
        expect(Math.max(...xs)).toBe(40)
    })
})

describe('BidiAddon cursor and cache', () => {
    beforeEach(() => {
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
            cb(0)
            return 1
        })
    })

    function makeAddon (t: any) {
        const addon = new BidiAddon({
            getCellSize: () => ({ width: 10, height: 20 }),
            getBackground: () => '#111111',
            getFont: () => ({ family: 'mono', size: 14, lineHeight: 1 }),
        })
        addon.activate(t)
        return addon
    }

    it('renders a hollow cursor at the mapped bidi column', () => {
        const t = makeTerminal([cps('مرحبا')])
        t.buffer.active.cursorX = 0
        t.buffer.active.cursorY = 0
        const addon = makeAddon(t)
        const cursor = t.element.querySelector('.tabby-bidi-cursor') as HTMLElement
        expect(cursor).toBeTruthy()
        expect(cursor.style.display).toBe('block')
        // logical column 0 maps to the last visual (rightmost) column
        expect(cursor.style.left).toBe('40px')
        addon.dispose()
    })

    it('hides the cursor when the terminal reports it hidden', () => {
        const t = makeTerminal([cps('مرحبا')])
        t.buffer.active.cursorX = 1
        t.buffer.active.cursorY = 0
        t._core = { _coreService: { isCursorHidden: true } }
        const addon = makeAddon(t)
        const cursor = t.element.querySelector('.tabby-bidi-cursor') as HTMLElement
        expect(cursor.style.display).toBe('none')
        addon.dispose()
    })

    it('rebuilds layouts after invalidate()', () => {
        const t = makeTerminal([cps('مرحبا')])
        const addon = makeAddon(t)
        const first = t.element.querySelector('.tabby-bidi-row')
        addon.invalidate()
        const second = t.element.querySelector('.tabby-bidi-row')
        expect(second).toBeTruthy()
        // DOM nodes are reused to avoid allocations; only the cached layout
        // is rebuilt, so the same row element keeps rendering fresh glyphs.
        expect(second).toBe(first)
        expect((second as HTMLElement).childElementCount).toBe(5)
        addon.dispose()
    })
})

describe('BidiAddon scrollback handling', () => {
    beforeEach(() => {
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
            cb(0)
            return 1
        })
    })

    it('keeps at most one overlay element per visible row regardless of history', () => {
        // 40 visible rows; the buffer may hold 10000 lines but only the
        // current viewport is ever rendered.
        const rows = Array.from({ length: 40 }, (_, i) => cps(`سطر ${i} عربي`))
        const t = makeTerminal(rows)
        const addon = new BidiAddon({
            getCellSize: () => ({ width: 8, height: 16 }),
            getBackground: () => '#111111',
            getFont: () => ({ family: 'mono', size: 14, lineHeight: 1 }),
        })
        addon.activate(t)
        const rowEls = t.element.querySelectorAll('.tabby-bidi-row')
        expect(rowEls.length).toBeLessThanOrEqual(40)

        // Simulate scrolling: change the viewport contents and re-fire render.
        const newRows = Array.from({ length: 40 }, (_, i) => cps(`جديد ${i} نص`))
        t.buffer.active.getLine = (i: number) => new MockLine(newRows[i])
        t._fire()
        const after = t.element.querySelectorAll('.tabby-bidi-row')
        expect(after.length).toBeLessThanOrEqual(40)
        addon.dispose()
        expect(t.element.querySelector('.tabby-bidi-row')).toBeNull()
    })
})

describe('BidiAddon color boundaries', () => {
    beforeEach(() => {
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
            cb(0)
            return 1
        })
    })

    it('keeps each cell style attached after visual reordering', () => {
        // Build a row where one Arabic cell carries a custom RGB attribute.
        const chars = cps('مرحبا')
        const row = new MockLine(chars)
        const originalGetCell = row.getCell.bind(row)
        row.getCell = (x: number, cell: any) => {
            const made = originalGetCell(x, cell)
            if (x === 0) {
                ;(made as any).getFgColor = () => (1 << 8) | 0x1F5 // custom RGB flag
            }
            return made
        }
        const t = makeTerminalRow(row, chars.length)
        const addon = new BidiAddon({
            getCellSize: () => ({ width: 8, height: 16 }),
            getBackground: () => '#111111',
            getFont: () => ({ family: 'mono', size: 14, lineHeight: 1 }),
        })
        addon.activate(t)
        const cellEls = [...t.element.querySelectorAll('.tabby-bidi-cell')] as HTMLElement[]
        // Exactly one cell must carry the decoded rgb() foreground.
        const colored = cellEls.filter(el => el.style.color.startsWith('rgb('))
        expect(colored.length).toBe(1)
        // And every cell still has an opaque background covering the row.
        expect(cellEls.every(el => el.style.background.length > 0)).toBe(true)
        addon.dispose()
    })
})

function makeTerminalRow (line: MockLine, width: number): any {
    const listeners: Record<string, Function[]> = { render: [], resize: [] }
    const element = document.createElement('div')
    document.body.appendChild(element)
    return {
        element,
        cols: width,
        rows: 1,
        options: { theme: { background: '#111111', foreground: '#eeeeee' } },
        buffer: { active: { viewportY: 0, baseY: 0, getLine: () => line } },
        onRender: (fn: Function) => { listeners.render.push(fn); return { dispose () {} } },
        onResize: () => ({ dispose () {} }),
        CellData: MockCellData,
        _fire: () => listeners.render.forEach(fn => fn()),
    }
}
