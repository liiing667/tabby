/**
 * xterm.js addon that adds Arabic shaping and bidirectional rendering.
 *
 * Design constraints driven by the terminal requirements:
 *
 *  - The text must stay interactive. xterm keeps owning the PTY buffer, the
 *    hidden textarea (keyboard/IME), mouse reporting and the native DOM
 *    selection, so copy always yields the original logical characters and
 *    cursor/overtype behaviour is unchanged.
 *  - Only the visual layer is replaced. A non-interactive overlay draws
 *    shaped/reordered glyphs on top of xterm's own renderer; the overlay
 *    carries pointer-events:none so every event reaches xterm untouched.
 *  - Rows without Arabic/Hebrew content are not drawn here at all, leaving
 *    xterm's (optionally WebGL) renderer fully in charge of them.
 *  - No external dependency and no raster image: every glyph is real text.
 */

import type { Terminal, IBufferCell } from '@xterm/xterm'
import { layoutLine } from './lineLayout'
import type { LogicalCell, CellStyle, LineLayout } from './lineLayout'

interface BidiAddonOptions {
    /** Column width in CSS pixels, supplied by the host frontend. */
    getCellSize: () => { width: number; height: number }
    /** Background color used to mask xterm's underlying glyphs. */
    getBackground: () => string
    /** Font family/size matching the xterm configuration. */
    getFont: () => { family: string; size: number; lineHeight: number }
}

interface RowCache {
    /** Identity of the xterm buffer line the layout was built from. */
    lineKey: string
    layout: LineLayout
}

const BIDI_ROW_CLASS = 'tabby-bidi-row'
const CELL_CLASS = 'tabby-bidi-cell'

const COLOR_NAMES = [
    'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
    'brightBlack', 'brightRed', 'brightGreen', 'brightYellow',
    'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite',
]

export class BidiAddon {
    private terminal?: Terminal
    private core: any
    private container?: HTMLElement
    private screen?: HTMLElement
    private rowEls = new Map<number, HTMLElement>()
    private cache = new Map<number, RowCache>()
    private cursorEl?: HTMLElement
    private rafPending = false
    private disposed = false
    private renderSubscription?: { dispose(): void }
    private resizeSubscription?: { dispose(): void }
    private options: BidiAddonOptions

    constructor (options: BidiAddonOptions) {
        this.options = options
    }

    activate (terminal: Terminal): void {
        this.terminal = terminal
        this.core = (terminal as any)._core
        const root: HTMLElement | undefined = terminal.element ?? undefined
        if (!root) {
            return
        }

        this.screen = document.createElement('div')
        this.screen.className = 'tabby-bidi-screen'
        this.screen.setAttribute('aria-hidden', 'true')

        // Attach to the xterm screen layer so coordinates coincide exactly
        // with the glyph canvas; fall back to the terminal root if the
        // internal element is unavailable.
        const mount: HTMLElement =
            (root.querySelector('.xterm-screen') as HTMLElement | null) ?? root

        // The helper container mirrors the visible viewport geometry; only the
        // rows currently on screen are painted, so no scroll transform is needed.
        this.container = document.createElement('div')
        this.container.className = 'tabby-bidi-container'
        // Set inline as well as in the stylesheet so the overlay can never
        // intercept events even if the CSS is still loading.
        this.container.style.position = 'absolute'
        this.container.style.inset = '0'
        this.container.style.overflow = 'hidden'
        this.container.style.pointerEvents = 'none'
        this.container.style.zIndex = '4'
        this.screen.style.position = 'relative'
        this.container.appendChild(this.screen)

        // Visual cursor that follows xterm's logical cursor position inside
        // bidi rows, since the overlay background can cover the native one.
        this.cursorEl = document.createElement('div')
        this.cursorEl.className = 'tabby-bidi-cursor'
        this.cursorEl.style.position = 'absolute'
        this.cursorEl.style.pointerEvents = 'none'
        this.cursorEl.style.zIndex = '5'
        this.screen.appendChild(this.cursorEl)
        mount.appendChild(this.container)

        // xterm emits onRender after every internal paint; schedule one aligned
        // overlay update instead of drawing synchronously per write call.
        this.renderSubscription = terminal.onRender(() => this.scheduleRender())
        this.resizeSubscription = terminal.onResize(() => this.invalidate())
        this.scheduleRender()
    }

    dispose (): void {
        if (this.disposed) {
            return
        }
        this.disposed = true
        this.renderSubscription?.dispose()
        this.resizeSubscription?.dispose()
        this.container?.remove()
        this.rowEls.clear()
        this.cache.clear()
    }

    /** Drop cached layouts (font/size/content change or buffer reset). */
    invalidate (): void {
        this.cache.clear()
        this.scheduleRender()
    }

    private scheduleRender (): void {
        if (this.disposed || this.rafPending || !this.terminal) {
            return
        }
        this.rafPending = true
        requestAnimationFrame(() => {
            this.rafPending = false
            if (!this.disposed) {
                this.render()
            }
        })
    }

    private readRow (buffer: any, rowIndex: number, width: number): { cells: LogicalCell[]; key: string } | null {
        const line = buffer.getLine(rowIndex)
        if (!line) {
            return null
        }
        const cells: LogicalCell[] = []
        const keyParts: string[] = []
        const cell: IBufferCell = this.allocCell()

        for (let x = 0; x < width; x++) {
            const filled: IBufferCell = line.getCell(x, cell) ?? cell
            const cp = typeof filled.getCode === 'function' ? (filled.getCode() || 0x20) : 0x20
            const style: CellStyle = {
                fg: filled.getFgColor(),
                bg: filled.getBgColor(),
                bold: filled.isBold(),
                dim: filled.isDim(),
                italic: filled.isItalic(),
                underline: filled.isUnderline(),
                blink: filled.isBlink(),
                inverse: typeof (filled as any).isInverse === 'function' ? (filled as any).isInverse() : false,
                invisible: filled.isInvisible(),
                strikethrough: typeof filled.isStrikethrough === 'function' ? filled.isStrikethrough() : false,
                width: filled.getWidth ? filled.getWidth() : 1,
            }
            cells.push({ cp: cp || 0x20, style })
            keyParts.push(
                cp.toString(16), '/',
                style.fg.toString(36), ',', style.bg.toString(36), ',',
                String(Number(style.bold)), String(Number(style.dim)), String(Number(style.italic)),
                String(Number(style.underline)), String(Number(style.inverse)),
                String(Number(style.invisible)), String(Number(style.strikethrough)),
                ';',
            )
        }
        return { cells, key: keyParts.join('') }
    }

    private allocCell (): IBufferCell {
        // xterm 6 keeps the CellData constructor on the buffer service; the
        // exact internal path has moved across releases, so probe all known
        // locations before falling back to a self-contained shim.
        const core = this.core
        const ctor =
            core?._bufferService?.CellData
            ?? core?.serviceRegister?.services?.bufferService?.CellData
            ?? core?._inputHandler?._bufferService?.CellData
            ?? core?.CellData
            ?? (this.terminal as any).CellData
        if (ctor) {
            return new ctor()
        }
        return makeCellShim()
    }

    private render (): void {
        const terminal = this.terminal
        const screen = this.screen
        if (!terminal || !screen || !this.container) {
            return
        }
        const buffer = terminal.buffer.active
        const { cols, rows } = terminal
        const cellSize = this.options.getCellSize()
        const font = this.options.getFont()
        const background = this.options.getBackground()
        const viewportY = buffer.viewportY

        this.container.style.height = `${rows * cellSize.height}px`
        screen.style.width = `${cols * cellSize.width}px`
        screen.style.height = `${rows * cellSize.height}px`

        const activeRows = new Set<number>()

        for (let y = 0; y < rows; y++) {
            const bufferRow = viewportY + y
            const read = this.readRow(buffer, bufferRow, cols)
            if (!read) {
                continue
            }
            const hasBidi = rowHasBidi(read.cells)
            if (!hasBidi) {
                this.removeRow(y)
                continue
            }
            activeRows.add(y)

            let cached = this.cache.get(y)
            if (!cached || cached.lineKey !== read.key) {
                const layout = layoutLine(read.cells, cols)
                cached = { lineKey: read.key, layout }
                this.cache.set(y, cached)
            }
            this.paintRow(y, cached.layout, cellSize, font, background)
        }

        // Remove overlay rows that scrolled out of the visible viewport.
        for (const y of this.rowEls.keys()) {
            if (!activeRows.has(y)) {
                this.removeRow(y)
            }
        }

        this.updateCursor(buffer, cellSize)
    }

    /**
     * Position the visual cursor. The cursor tracks the logical buffer
     * position; inside bidi rows it is placed at the display column that the
     * corresponding logical cell was mapped to.
     */
    private updateCursor (buffer: any, cellSize: { width: number; height: number }): void {
        if (!this.cursorEl || !this.screen) {
            return
        }
        const y = typeof buffer.cursorY === 'number' ? buffer.cursorY : -1
        const x = typeof buffer.cursorX === 'number' ? buffer.cursorX : -1
        const hidden = this.core?._coreService?.isCursorHidden
            ?? this.core?._inputHandler?._cursorHidden
            ?? false
        if (y < 0 || x < 0 || hidden || !this.rowEls.has(y)) {
            this.cursorEl.style.display = 'none'
            return
        }
        const cached = this.cache.get(y)
        let column = x
        if (cached) {
            const mapped = cached.layout.cells.find(c => c.logical === x && !c.hidden)
            if (mapped) {
                column = mapped.column
            }
        }
        this.cursorEl.style.display = 'block'
        this.cursorEl.style.left = `${column * cellSize.width}px`
        this.cursorEl.style.top = `${y * cellSize.height}px`
        this.cursorEl.style.width = `${cellSize.width}px`
        this.cursorEl.style.height = `${cellSize.height}px`
        // A hollow box keeps the shaped glyph underneath readable while still
        // marking the exact logical insertion point.
        const cursorColor = (this.terminal as any).options?.theme?.cursor ?? '#ffffff'
        this.cursorEl.style.outline = `1px solid ${cursorColor}`
        this.cursorEl.style.outlineOffset = '-1px'
        this.cursorEl.style.background = 'transparent'
    }

    private paintRow (
        y: number,
        layout: LineLayout,
        cellSize: { width: number; height: number },
        font: { family: string; size: number; lineHeight: number },
        background: string,
    ): void {
        let rowEl = this.rowEls.get(y)
        if (!rowEl) {
            rowEl = document.createElement('div')
            rowEl.className = BIDI_ROW_CLASS
            this.screen!.appendChild(rowEl)
            this.rowEls.set(y, rowEl)
        }
        rowEl.style.top = `${y * cellSize.height}px`
        rowEl.style.position = 'absolute'
        rowEl.style.left = '0'
        rowEl.style.height = `${cellSize.height}px`
        rowEl.style.fontFamily = font.family
        rowEl.style.fontSize = `${font.size}px`
        rowEl.style.lineHeight = `${cellSize.height}px`
        rowEl.style.background = background

        // Keep one span per grid column so the overlay fully covers xterm's
        // own glyphs for the row; per-frame content updates run in place.
        const wanted = layout.cells.length
        if (rowEl.childElementCount !== wanted) {
            rowEl.replaceChildren()
            for (let i = 0; i < wanted; i++) {
                const el = document.createElement('span')
                el.className = CELL_CLASS
                rowEl.appendChild(el)
            }
        }

        const theme = (this.terminal as any).options?.theme ?? {}
        const palette = this.resolvePalette(theme)
        for (let i = 0; i < layout.cells.length; i++) {
            const cell = layout.cells[i]
            const el = rowEl.children[i] as HTMLElement
            el.style.position = 'absolute'
            el.style.top = '0'
            el.style.transform = `translateX(${cell.column * cellSize.width}px)`
            el.style.width = `${cellSize.width}px`
            el.style.height = `${cellSize.height}px`
            // A transparent cell background lets xterm's native block/beam
            // cursor (rendered below this overlay) stay visible.
            el.style.background = cell.style.invisible
                ? 'transparent'
                : resolveBackground(cell.style, background, theme, palette)
            el.style.color = resolveForeground(cell.style, theme, palette)
            el.style.fontWeight = cell.style.bold ? '700' : ''
            el.style.fontStyle = cell.style.italic ? 'italic' : ''
            applyDecorations(el, cell.style)
            el.textContent = cell.hidden ? '' : String.fromCodePoint(cell.cp)
            el.dir = cell.level % 2 === 1 ? 'rtl' : 'ltr'
        }
    }

    private removeRow (y: number): void {
        const el = this.rowEls.get(y)
        el?.remove()
        this.rowEls.delete(y)
        this.cache.delete(y)
    }

    /** Collect the 256-color palette from whichever theme shape xterm uses. */
    private resolvePalette (theme: any): string[] | undefined {
        if (Array.isArray(theme.palette)) {
            return theme.palette
        }
        const named = COLOR_NAMES.map(n => theme[n]).filter((v): v is string => typeof v === 'string')
        if (named.length === COLOR_NAMES.length) {
            return named
        }
        const ansi = theme.ansi
        if (Array.isArray(ansi)) {
            return ansi
        }
        return undefined
    }
}

function rowHasBidi (cells: LogicalCell[]): boolean {
    for (const c of cells) {
        const cp = c.cp
        if (
            cp >= 0x0590 && cp <= 0x08FF ||
            cp >= 0xFB1D && cp <= 0xFDFF ||
            cp >= 0xFE70 && cp <= 0xFEFE
        ) {
            return true
        }
    }
    return false
}

/**
 * xterm encodes palette / RGB / default colors in the high bits of the
 * color attribute. Decode them defensively; when an unknown encoding is
 * encountered the theme foreground/background is used.
 */
function decodeColor (attr: number, palette: string[] | undefined, fallback: string, isBg: boolean): string {
    if (attr === undefined || attr === null) {
        return fallback
    }
    // xterm color attribute flags (ColorIndexStore): bit 8 = custom RGB,
    // bit 9 = named palette, low 9 bits = payload; 0 = default color.
    const CUSTOM_RGB = 1 << 8
    const PALETTE = 1 << 9
    const MASK = 0x1FF
    try {
        if (attr & CUSTOM_RGB) {
            const rgb = attr & MASK
            const r = (rgb >> 8) & 0x1F
            const g = (rgb >> 4) & 0x0F
            const b = rgb & 0x0F
            const to8 = (v: number, bits: number) =>
                Math.round((v / ((1 << bits) - 1)) * 255)
            return `rgb(${to8(r, 5)},${to8(g, 4)},${to8(b, 4)})`
        }
        if (attr & PALETTE) {
            const idx = attr & MASK
            return palette?.[idx] ?? fallback
        }
    } catch {
        // Any unexpected encoding falls through to the theme default.
    }
    void isBg
    return fallback
}

function resolveForeground (style: CellStyle, theme: any, palette: string[] | undefined): string {
    const fallback = theme.foreground ?? '#ffffff'
    if (style.inverse) {
        return theme.background ?? '#000000'
    }
    return decodeColor(style.fg, palette, fallback, false)
}

function resolveBackground (style: CellStyle, rowBackground: string, theme: any, palette: string[] | undefined): string {
    if (style.inverse) {
        return decodeColor(style.fg, palette, theme.foreground ?? '#ffffff', true)
    }
    return decodeColor(style.bg, palette, rowBackground, true)
}

function applyDecorations (el: HTMLElement, style: CellStyle): void {
        const decorations: string[] = []
        if (style.underline) {
            decorations.push('underline')
        }
        if (style.strikethrough) {
            decorations.push('line-through')
        }
        el.style.textDecoration = decorations.join(' ')
        el.style.visibility = style.invisible ? 'hidden' : ''
        el.style.opacity = style.dim ? '0.7' : ''
}

/** Minimal cell used only when xterm's internal CellData is not reachable. */
function makeCellShim (): IBufferCell {
    return {
        _fg: 0, _bg: 0,
        getCode: () => 0x20,
        getChars: () => ' ',
        getWidth: () => 1,
        getFgColor: () => 0,
        getBgColor: () => 0,
        isBold: () => false,
        isDim: () => false,
        isItalic: () => false,
        isUnderline: () => false,
        isBlink: () => false,
        isInvisible: () => false,
        isStrikethrough: () => false,
        isDefault: () => true,
        isDefaultForeground: () => true,
        isDefaultBackground: () => true,
    } as unknown as IBufferCell
}
