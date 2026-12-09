/**
 * Arabic shaping engine (UAX #31).
 *
 * Converts a logical-order string into Arabic presentation forms so letters
 * join correctly even though the terminal grid stores one code point per
 * cell. Lam-alef ligatures collapse two input cells into one glyph; the
 * swallowed alef cell is marked hidden so the grid keeps its column width.
 *
 * Input/output index correspondence is preserved, which lets the renderer
 * and selection machinery keep working with the original characters.
 */

import { joiningType, joinsLeft, joinsRight, JoiningType } from './joiningTypes'

// [isolated, final, initial, medial] for dual-joining core letters,
// [isolated, final] for right-joining ones. 0 means "no such form".
interface FormEntry { cp: number; iso: number; fin: number; ini: number; med: number }

const FORMS: FormEntry[] = [
    { cp: 0x0621, iso: 0xFE80, fin: 0, ini: 0, med: 0 },
    { cp: 0x0622, iso: 0xFE81, fin: 0xFE82, ini: 0, med: 0 },
    { cp: 0x0623, iso: 0xFE83, fin: 0xFE84, ini: 0, med: 0 },
    { cp: 0x0624, iso: 0xFE85, fin: 0xFE86, ini: 0, med: 0 },
    { cp: 0x0625, iso: 0xFE87, fin: 0xFE88, ini: 0, med: 0 },
    { cp: 0x0626, iso: 0xFE89, fin: 0xFE8A, ini: 0xFE8B, med: 0xFE8C },
    { cp: 0x0627, iso: 0xFE8D, fin: 0xFE8E, ini: 0, med: 0 },
    { cp: 0x0628, iso: 0xFE8F, fin: 0xFE90, ini: 0xFE91, med: 0xFE92 },
    { cp: 0x0629, iso: 0xFE93, fin: 0xFE94, ini: 0, med: 0 },
    { cp: 0x062A, iso: 0xFE95, fin: 0xFE96, ini: 0xFE97, med: 0xFE98 },
    { cp: 0x062B, iso: 0xFE99, fin: 0xFE9A, ini: 0xFE9B, med: 0xFE9C },
    { cp: 0x062C, iso: 0xFE9D, fin: 0xFE9E, ini: 0xFE9F, med: 0xFEA0 },
    { cp: 0x062D, iso: 0xFEA1, fin: 0xFEA2, ini: 0xFEA3, med: 0xFEA4 },
    { cp: 0x062E, iso: 0xFEA5, fin: 0xFEA6, ini: 0xFEA7, med: 0xFEA8 },
    { cp: 0x062F, iso: 0xFEA9, fin: 0xFEAA, ini: 0, med: 0 },
    { cp: 0x0630, iso: 0xFEAB, fin: 0xFEAC, ini: 0, med: 0 },
    { cp: 0x0631, iso: 0xFEAD, fin: 0xFEAE, ini: 0, med: 0 },
    { cp: 0x0632, iso: 0xFEAF, fin: 0xFEB0, ini: 0, med: 0 },
    { cp: 0x0633, iso: 0xFEB1, fin: 0xFEB2, ini: 0xFEB3, med: 0xFEB4 },
    { cp: 0x0634, iso: 0xFEB5, fin: 0xFEB6, ini: 0xFEB7, med: 0xFEB8 },
    { cp: 0x0635, iso: 0xFEB9, fin: 0xFEBA, ini: 0xFEBB, med: 0xFEBC },
    { cp: 0x0636, iso: 0xFEBD, fin: 0xFEBE, ini: 0xFEBF, med: 0xFEC0 },
    { cp: 0x0637, iso: 0xFEC1, fin: 0xFEC2, ini: 0xFEC3, med: 0xFEC4 },
    { cp: 0x0638, iso: 0xFEC5, fin: 0xFEC6, ini: 0xFEC7, med: 0xFEC8 },
    { cp: 0x0639, iso: 0xFEC9, fin: 0xFECA, ini: 0xFECB, med: 0xFECC },
    { cp: 0x063A, iso: 0xFECD, fin: 0xFECE, ini: 0xFECF, med: 0xFED0 },
    { cp: 0x0641, iso: 0xFED1, fin: 0xFED2, ini: 0xFED3, med: 0xFED4 },
    { cp: 0x0642, iso: 0xFED5, fin: 0xFED6, ini: 0xFED7, med: 0xFED8 },
    { cp: 0x0643, iso: 0xFED9, fin: 0xFEDA, ini: 0xFEDB, med: 0xFEDC },
    { cp: 0x0644, iso: 0xFEDD, fin: 0xFEDE, ini: 0xFEDF, med: 0xFEE0 },
    { cp: 0x0645, iso: 0xFEE1, fin: 0xFEE2, ini: 0xFEE3, med: 0xFEE4 },
    { cp: 0x0646, iso: 0xFEE5, fin: 0xFEE6, ini: 0xFEE7, med: 0xFEE8 },
    { cp: 0x0647, iso: 0xFEE9, fin: 0xFEEA, ini: 0xFEEB, med: 0xFEEC },
    { cp: 0x0648, iso: 0xFEED, fin: 0xFEEE, ini: 0, med: 0 },
    { cp: 0x0649, iso: 0xFEEF, fin: 0xFEF0, ini: 0xFEF1, med: 0xFEF2 },
    { cp: 0x064A, iso: 0xFEF3, fin: 0xFEF4, ini: 0xFEF5, med: 0xFEF6 },
]

// Lam-alef ligatures keyed by the alef class code point.
const LAM_ALEF: Record<number, { iso: number; fin: number }> = {
    0x0627: { iso: 0xFEF7, fin: 0xFEF8 },
    0x0622: { iso: 0xFEF9, fin: 0xFEFA },
    0x0623: { iso: 0xFEFB, fin: 0xFEFC },
    0x0625: { iso: 0xFEFD, fin: 0xFEFE },
}

const ZWJ = 0x200D
const ZWNJ = 0x200C
const TATWEEL = 0x0640

export interface ShapedCell {
    /** Code point to render for this cell (presentation form or original). */
    cp: number
    /** Original logical code point stored in the cell. */
    original: number
    /** Cell contributes no glyph (swallowed by a lam-alef ligature). */
    hidden: boolean
    /** Joiner/format control that must never be drawn. */
    control: boolean
}

const FORM_MAP = new Map<number, FormEntry>(FORMS.map(f => [f.cp, f]))

function codePoints (text: string): number[] {
    // Array.from splits on code points, keeping combining marks as cells.
    return Array.from(text).map(ch => ch.codePointAt(0) as number)
}

/**
 * Shape one logical line. The returned array is aligned 1:1 with the input
 * code points (including marks and joiners); hidden/control flags tell the
 * renderer which cells to skip.
 */
export function shapeLine (text: string): ShapedCell[] {
    const cps = codePoints(text)
    const n = cps.length
    const out: ShapedCell[] = cps.map(cp => ({
        cp,
        original: cp,
        hidden: false,
        control: cp === ZWJ || cp === ZWNJ,
    }))

    const typeOf = (i: number): JoiningType => joiningType(cps[i])

    // Find the nearest non-transparent, non-joiner index to the left/right.
    // ZWJ behaves as a joining character, ZWNJ breaks joining.
    const prevJoinable = (i: number): { index: number; blocked: boolean } => {
        for (let j = i - 1; j >= 0; j--) {
            const cp = cps[j]
            if (cp === ZWNJ) {
                return { index: -1, blocked: true }
            }
            if (cp === ZWJ) {
                return { index: j, blocked: false }
            }
            const t = typeOf(j)
            if (t === 'T') {
                continue
            }
            return { index: j, blocked: false }
        }
        return { index: -1, blocked: false }
    }

    const nextJoinable = (i: number): { index: number; blocked: boolean } => {
        for (let j = i + 1; j < n; j++) {
            const cp = cps[j]
            if (cp === ZWNJ) {
                return { index: -1, blocked: true }
            }
            if (cp === ZWJ) {
                return { index: j, blocked: false }
            }
            const t = typeOf(j)
            if (t === 'T') {
                continue
            }
            return { index: j, blocked: false }
        }
        return { index: -1, blocked: false }
    }

    for (let i = 0; i < n; i++) {
        const cp = cps[i]
        if (cp === ZWJ || cp === ZWNJ) {
            out[i].control = true
            continue
        }
        const t = typeOf(i)
        if (t !== 'D' && t !== 'R') {
            continue
        }

        const left = prevJoinable(i)
        const right = nextJoinable(i)
        const joinPrev = !left.blocked && left.index >= 0 && (
            cps[left.index] === ZWJ || joinsLeft(typeOf(left.index))
        ) && joinsRight(t)
        const joinNext = !right.blocked && right.index >= 0 && (
            cps[right.index] === ZWJ || joinsRight(typeOf(right.index))
        ) && joinsLeft(t)

        // Lam-alef ligature: a lam joined on the right to an alef class.
        if (cp === 0x0644 && joinNext && right.index >= 0) {
            const alef = LAM_ALEF[cps[right.index]]
            if (alef) {
                const lig = joinPrev ? alef.fin : alef.iso
                out[i].cp = lig
                out[right.index].hidden = true
                continue
            }
        }

        const entry = FORM_MAP.get(cp)
        if (!entry) {
            // Extended letter without a presentation form: leave unchanged.
            continue
        }
        if (joinPrev && joinNext && entry.med) {
            out[i].cp = entry.med
        } else if (joinNext && entry.ini) {
            out[i].cp = entry.ini
        } else if (joinPrev && entry.fin) {
            out[i].cp = entry.fin
        } else if (entry.iso) {
            out[i].cp = entry.iso
        }
    }

    // Tatweel has no presentation form of its own but must never be hidden.
    for (let i = 0; i < n; i++) {
        if (cps[i] === TATWEEL) {
            out[i].cp = TATWEEL
            out[i].hidden = false
            out[i].control = false
        }
    }

    return out
}

/** Whether a line contains any character that requires Arabic shaping. */
export function needsShaping (text: string): boolean {
    for (const ch of text) {
        const cp = ch.codePointAt(0) as number
        if (cp >= 0x0600 && cp <= 0x06FF || cp >= 0x0750 && cp <= 0x077F
            || cp >= 0xFB50 && cp <= 0xFDFF || cp >= 0xFE70 && cp <= 0xFEFE) {
            return true
        }
    }
    return false
}
