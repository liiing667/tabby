// Minimal local declarations of the xterm.js 6 surface used by the bidi
// addon. The real types ship with @xterm/xterm at build time; this shim only
// keeps offline type-checking of the self-contained bidi package working.
declare module '@xterm/xterm' {
    export interface IBufferCell {
        getCode(): number
        getChars(): string
        getWidth(): number
        getFgColor(): number
        getBgColor(): number
        isBold(): boolean
        isDim(): boolean
        isItalic(): boolean
        isUnderline(): boolean
        isBlink(): boolean
        isInvisible(): boolean
        isStrikethrough(): boolean
        isInverse?(): boolean
        isDefault(): boolean
        isDefaultForeground(): boolean
        isDefaultBackground(): boolean
    }

    export interface IBufferLine {
        getCell(x: number, cell: IBufferCell): IBufferCell | undefined
        length: number
    }

    export interface IBuffer {
        readonly viewportY: number
        readonly baseY: number
        getLine(line: number): IBufferLine | undefined
    }

    export interface IBufferNamespace {
        readonly active: IBuffer
    }

    export interface ITerminalOptions {
        theme?: Record<string, unknown>
        [key: string]: unknown
    }

    export interface ITheme { [key: string]: unknown }

    export class Terminal {
        element: HTMLElement | undefined
        cols: number
        rows: number
        buffer: IBufferNamespace
        options: ITerminalOptions
        onRender(listener: () => void): { dispose(): void }
        onResize(listener: (e: { cols: number; rows: number }) => void): { dispose(): void }
        loadAddon(addon: unknown): void
    }
}
