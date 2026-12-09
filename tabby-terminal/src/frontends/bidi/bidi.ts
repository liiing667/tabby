/**
 * Bidirectional layout engine implementing the core rules of UAX #9
 * (Unicode Bidirectional Algorithm) without external dependencies.
 *
 * Terminal lines are processed as individual paragraphs. Explicit embedding
 * controls are treated as boundary/ignored characters the way real terminals
 * do; the paragraph base direction is derived from the first strong character
 * with an LTR fallback, which matches common command-line output.
 */

import { bidiType, BidiType, isExplicitFormat, isWhitespaceType } from './unicodeTypes'

export type Direction = 'ltr' | 'rtl'

export interface VisualCell {
    /** Index into the logical input array. */
    logical: number
    /** Resolved embedding level (even = LTR, odd = RTL). */
    level: number
    /** Code point after bracket mirroring (same as input when not mirrored). */
    cp: number
    /** Whether mirroring changed the code point. */
    mirrored: boolean
}

export interface BidiResult {
    direction: Direction
    /** Cells in visual (left-to-right display) order. */
    visual: VisualCell[]
    /** Resolved level per logical index. */
    levels: number[]
}

// Paired brackets that swap in right-to-left runs (UAX #9 table 4).
const MIRRORS = new Map<number, number>([
    [0x0028, 0x0029], [0x0029, 0x0028],
    [0x003C, 0x003E], [0x003E, 0x003C],
    [0x005B, 0x005D], [0x005D, 0x005B],
    [0x007B, 0x007D], [0x007D, 0x007B],
    [0x00AB, 0x00BB], [0x00BB, 0x00AB],
    [0x0F3A, 0x0F3B], [0x0F3B, 0x0F3A],
    [0x0F3C, 0x0F3D], [0x0F3D, 0x0F3C],
    [0x169B, 0x169C], [0x169C, 0x169B],
    [0x2039, 0x203A], [0x203A, 0x2039],
    [0x2045, 0x2046], [0x2046, 0x2045],
    [0x207D, 0x207E], [0x207E, 0x207D],
    [0x208D, 0x208E], [0x208E, 0x208D],
    [0x2264, 0x2265], [0x2265, 0x2264],
    [0x226E, 0x226F], [0x226F, 0x226E],
    [0x2270, 0x2271], [0x2271, 0x2270],
    [0x2272, 0x2273], [0x2273, 0x2272],
    [0x2274, 0x2275], [0x2275, 0x2274],
    [0x2276, 0x2277], [0x2277, 0x2276],
    [0x2278, 0x2279], [0x2279, 0x2278],
    [0x227A, 0x227B], [0x227B, 0x227A],
    [0x227C, 0x227D], [0x227D, 0x227C],
    [0x227E, 0x227F], [0x227F, 0x227E],
    [0x2280, 0x2281], [0x2281, 0x2280],
    [0x2282, 0x2283], [0x2283, 0x2282],
    [0x2284, 0x2285], [0x2285, 0x2284],
    [0x2286, 0x2287], [0x2287, 0x2286],
    [0x2288, 0x2289], [0x2289, 0x2288],
    [0x228A, 0x228B], [0x228B, 0x228A],
    [0x228F, 0x2290], [0x2290, 0x228F],
    [0x2291, 0x2292], [0x2292, 0x2291],
    [0x2298, 0x229B], [0x229B, 0x2298],
    [0x22A2, 0x22A3], [0x22A3, 0x22A2],
    [0x22A6, 0x22AE], [0x22AE, 0x22A6],
    [0x22A7, 0x22AF], [0x22AF, 0x22A7],
    [0x22A8, 0x22B0], [0x22B0, 0x22A8],
    [0x22A9, 0x22B1], [0x22B1, 0x22A9],
    [0x22AA, 0x22B2], [0x22B2, 0x22AA],
    [0x22AB, 0x22B3], [0x22B3, 0x22AB],
    [0x22B4, 0x22B5], [0x22B5, 0x22B4],
    [0x22B6, 0x22B7], [0x22B7, 0x22B6],
    [0x22C9, 0x22CA], [0x22CA, 0x22C9],
    [0x22CB, 0x22CC], [0x22CC, 0x22CB],
    [0x22D0, 0x22D1], [0x22D1, 0x22D0],
    [0x22D6, 0x22D7], [0x22D7, 0x22D6],
    [0x22D8, 0x22D9], [0x22D9, 0x22D8],
    [0x22DA, 0x22DB], [0x22DB, 0x22DA],
    [0x22DC, 0x22DD], [0x22DD, 0x22DC],
    [0x3008, 0x3009], [0x3009, 0x3008],
    [0x300A, 0x300B], [0x300B, 0x300A],
    [0x300C, 0x300D], [0x300D, 0x300C],
    [0x300E, 0x300F], [0x300F, 0x300E],
    [0x3010, 0x3011], [0x3011, 0x3010],
    [0x3014, 0x3015], [0x3015, 0x3014],
    [0x3016, 0x3017], [0x3017, 0x3016],
    [0x3018, 0x3019], [0x3019, 0x3018],
    [0x301A, 0x301B], [0x301B, 0x301A],
    [0xFE59, 0xFE5A], [0xFE5A, 0xFE59],
    [0xFE5B, 0xFE5C], [0xFE5C, 0xFE5B],
    [0xFE5D, 0xFE5E], [0xFE5E, 0xFE5D],
    [0xFF08, 0xFF09], [0xFF09, 0xFF08],
    [0xFF1C, 0xFF1E], [0xFF1E, 0xFF1C],
    [0xFF3B, 0xFF3D], [0xFF3D, 0xFF3B],
    [0xFF5B, 0xFF5D], [0xFF5D, 0xFF5B],
])

function toCodePoints (text: string): number[] {
    return Array.from(text).map(ch => ch.codePointAt(0) as number)
}

/**
 * Simplified X-rule set operating on a single implicit paragraph:
 * P2/P3 base direction, then the weak (W1-W7), neutral (N1-N2) and
 * implicit (I1/I2) level rules. Explicit controls act as separators and
 * are dropped from the visual output.
 */
export function layoutBidi (text: string, forcedBase?: Direction): BidiResult {
    const cps = toCodePoints(text)
    const n = cps.length
    const raw: BidiType[] = cps.map(bidiType)
    const types: BidiType[] = raw.slice()
    const ignored = new Array<boolean>(n).fill(false)

    // P2/P3: paragraph embedding level from the first strong type.
    let baseLevel = 0
    if (forcedBase) {
        baseLevel = forcedBase === 'rtl' ? 1 : 0
    } else {
        baseLevel = 0
        for (let i = 0; i < n; i++) {
            const t = types[i]
            if (t === 'L') {
                baseLevel = 0
                break
            }
            if (t === 'R' || t === 'AL') {
                baseLevel = 1
                break
            }
        }
    }

    // Explicit formatting controls are removed from display but break runs.
    for (let i = 0; i < n; i++) {
        if (isExplicitFormat(types[i]) || types[i] === 'BN') {
            ignored[i] = true
        }
    }

    // W1: NSM takes the type of the previous non-ignored character.
    let prevStrong: BidiType = baseLevel === 1 ? 'R' : 'L'
    for (let i = 0; i < n; i++) {
        if (ignored[i]) {
            continue
        }
        if (types[i] === 'NSM') {
            types[i] = prevStrong
        } else {
            prevStrong = types[i]
        }
    }

    // W2: EN becomes AN when preceded (within run) by AL.
    let lastStrong2: BidiType | null = null
    for (let i = 0; i < n; i++) {
        if (ignored[i]) {
            continue
        }
        const t = types[i]
        if (t === 'EN' && lastStrong2 === 'AL') {
            types[i] = 'AN'
        }
        // Only strong types update the tracker; any later R/L strong
        // character clears a previous AL so EN after it stays EN.
        if (t === 'L' || t === 'R' || t === 'AL') {
            lastStrong2 = t
        }
    }

    // W3: AL becomes R.
    for (let i = 0; i < n; i++) {
        if (types[i] === 'AL') {
            types[i] = 'R'
        }
    }

    // W4: ES between two EN -> EN; CS between two EN -> EN or AN+AN -> AN.
    for (let i = 1; i < n - 1; i++) {
        if (ignored[i]) {
            continue
        }
        const t = types[i]
        if (t === 'ES' && types[i - 1] === 'EN' && types[i + 1] === 'EN') {
            types[i] = 'EN'
        } else if (t === 'CS') {
            if (types[i - 1] === 'EN' && types[i + 1] === 'EN') {
                types[i] = 'EN'
            } else if (types[i - 1] === 'AN' && types[i + 1] === 'AN') {
                types[i] = 'AN'
            }
        }
    }

    // W5: ET adjacent to EN becomes EN (expand both directions).
    for (let i = 0; i < n; i++) {
        if (types[i] !== 'ET') {
            continue
        }
        let j = i
        while (j >= 0 && types[j] === 'ET') {
            j--
        }
        let k = i
        while (k < n && types[k] === 'ET') {
            k++
        }
        if (j >= 0 && types[j] === 'EN' || k < n && types[k] === 'EN') {
            for (let p = j + 1; p < k; p++) {
                types[p] = 'EN'
            }
        }
    }

    // W6: remaining ES/ET and separators default to ON.
    for (let i = 0; i < n; i++) {
        if (types[i] === 'ES' || types[i] === 'ET' || types[i] === 'CS') {
            types[i] = 'ON'
        }
    }

    // W7: EN becomes L when the last strong type was L.
    let lastStrong7: BidiType | null = null
    for (let i = 0; i < n; i++) {
        if (ignored[i]) {
            continue
        }
        if (types[i] === 'EN' && lastStrong7 === 'L') {
            types[i] = 'L'
        }
        if (types[i] === 'L' || types[i] === 'R') {
            lastStrong7 = types[i]
        }
    }

    const isNeutral = (t: BidiType): boolean =>
        t === 'B' || t === 'S' || t === 'WS' || t === 'ON'

    // N1/N2: resolve neutral runs using surrounding strong types.
    let i = 0
    while (i < n) {
        if (ignored[i] || !isNeutral(types[i])) {
            i++
            continue
        }
        let j = i
        while (j < n && !ignored[j] && isNeutral(types[j])) {
            j++
        }
        let before: BidiType | null = null
        for (let p = i - 1; p >= 0; p--) {
            if (!ignored[p] && !isNeutral(types[p])) {
                before = types[p]
                break
            }
        }
        let after: BidiType | null = null
        for (let p = j; p < n; p++) {
            if (!ignored[p] && !isNeutral(types[p])) {
                after = types[p]
                break
            }
        }
        let resolved: BidiType
        if (before && after && before === after && (before === 'L' || before === 'R')) {
            resolved = before
        } else {
            resolved = baseLevel === 1 ? 'R' : 'L'
        }
        for (let p = i; p < j; p++) {
            types[p] = resolved
        }
        i = j
    }

    // I1/I2: assign embedding levels.
    const levels = new Array<number>(n).fill(baseLevel)
    for (let p = 0; p < n; p++) {
        if (ignored[p]) {
            continue
        }
        const t = types[p]
        // I1: the first strong type on each side determines whether a run
        // takes the base level or the next level of the opposite direction.
        // I2: numbers are always placed on an even (LTR) level so their
        // digits keep left-to-right reading order under the L2 reversal.
        if (t === 'AN' || t === 'EN') {
            levels[p] = baseLevel % 2 === 0 ? baseLevel + 2 : baseLevel + 1
        } else if (baseLevel % 2 === 0) {
            if (t === 'R') {
                levels[p] = baseLevel + 1
            }
        } else if (t === 'L') {
            levels[p] = baseLevel + 1
        }
    }

    // L1-like fixup: trailing whitespace follows the paragraph level so RTL
    // lines keep their right margin and LTR lines their left margin.
    for (let p = n - 1; p >= 0; p--) {
        if (ignored[p]) {
            continue
        }
        if (isWhitespaceType(raw[p]) || raw[p] === 'BN') {
            levels[p] = baseLevel
        } else {
            break
        }
    }

    // Build the visual index list, dropping ignored control characters.
    const indices: number[] = []
    for (let p = 0; p < n; p++) {
        if (!ignored[p]) {
            indices.push(p)
        }
    }

    // L2: reverse runs at each level from highest down to 1.
    let maxLevel = 0
    for (const lv of levels) {
        if (lv > maxLevel) {
            maxLevel = lv
        }
    }
    for (let lv = maxLevel; lv >= 1; lv--) {
        let start = -1
        for (let p = 0; p <= indices.length; p++) {
            const inRun = p < indices.length && levels[indices[p]] >= lv
            if (inRun && start < 0) {
                start = p
            } else if (!inRun && start >= 0) {
                reverseSlice(indices, start, p)
                start = -1
            }
        }
    }

    // L4: mirror brackets and other mirrored characters on odd levels.
    const visual: VisualCell[] = indices.map(logical => {
        const cp = cps[logical]
        const mirrored = levels[logical] % 2 === 1 && MIRRORS.has(cp)
        return {
            logical,
            level: levels[logical],
            cp: mirrored ? MIRRORS.get(cp) as number : cp,
            mirrored,
        }
    })

    return {
        direction: baseLevel === 1 ? 'rtl' : 'ltr',
        visual,
        levels,
    }
}

function reverseSlice (arr: number[], start: number, end: number): void {
    let lo = start
    let hi = end - 1
    while (lo < hi) {
        const tmp = arr[lo]
        arr[lo] = arr[hi]
        arr[hi] = tmp
        lo++
        hi--
    }
}
