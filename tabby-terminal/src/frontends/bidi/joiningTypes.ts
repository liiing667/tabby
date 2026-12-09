/**
 * Arabic joining types (Unicode ArabicShaping.txt).
 *
 * R = right-joining, D = dual-joining, T = transparent (marks and Arabic
 * digits, joining passes through them), L = left-joining, U = non-joining.
 *
 * The core Arabic block (U+0620..U+064A) is tabulated explicitly because it
 * covers essentially all real-world terminal output; extended Arabic blocks
 * are covered by best-effort ranges and simply remain unshaped when no
 * presentation form exists for them.
 */

export type JoiningType = 'R' | 'D' | 'L' | 'T' | 'U'

interface JEntry { cp: number; type: JoiningType }

// Core Arabic letters, in code-point order.
const CORE: JEntry[] = [
    { cp: 0x0620, type: 'D' },
    { cp: 0x0621, type: 'R' },
    { cp: 0x0622, type: 'R' },
    { cp: 0x0623, type: 'R' },
    { cp: 0x0624, type: 'R' },
    { cp: 0x0625, type: 'R' },
    { cp: 0x0626, type: 'D' },
    { cp: 0x0627, type: 'R' },
    { cp: 0x0628, type: 'D' },
    { cp: 0x0629, type: 'R' },
    { cp: 0x062A, type: 'D' },
    { cp: 0x062B, type: 'D' },
    { cp: 0x062C, type: 'D' },
    { cp: 0x062D, type: 'D' },
    { cp: 0x062E, type: 'D' },
    { cp: 0x062F, type: 'R' },
    { cp: 0x0630, type: 'R' },
    { cp: 0x0631, type: 'R' },
    { cp: 0x0632, type: 'R' },
    { cp: 0x0633, type: 'D' },
    { cp: 0x0634, type: 'D' },
    { cp: 0x0635, type: 'D' },
    { cp: 0x0636, type: 'D' },
    { cp: 0x0637, type: 'D' },
    { cp: 0x0638, type: 'D' },
    { cp: 0x0639, type: 'D' },
    { cp: 0x063A, type: 'D' },
    { cp: 0x0640, type: 'D' },
    { cp: 0x0641, type: 'D' },
    { cp: 0x0642, type: 'D' },
    { cp: 0x0643, type: 'D' },
    { cp: 0x0644, type: 'D' },
    { cp: 0x0645, type: 'D' },
    { cp: 0x0646, type: 'D' },
    { cp: 0x0647, type: 'D' },
    { cp: 0x0648, type: 'R' },
    { cp: 0x0649, type: 'D' },
    { cp: 0x064A, type: 'D' },
]

// Extended Arabic blocks: marks/digits are transparent, most letters at
// least right-join. Exact presentation-form mapping only exists for the
// core block, so unknown letters are reported by type and left unshaped.
const TRANSPARENT_RANGES: Array<[number, number]> = [
    [0x0610, 0x061A], // Arabic sign/mark letters
    [0x064B, 0x065F], // core combining marks
    [0x0670, 0x0670], // superscript alef
    [0x06D6, 0x06DC], // Quranic signs
    [0x06DF, 0x06E4],
    [0x06E7, 0x06E8],
    [0x06EA, 0x06ED],
    [0x0711, 0x0711],
    [0x0730, 0x074A],
    [0x07A6, 0x07B0],
    [0x07EB, 0x07F3],
    [0x0816, 0x0819],
    [0x081B, 0x0823],
    [0x0825, 0x0827],
    [0x0829, 0x082D],
    [0x0859, 0x085B],
    [0x08D3, 0x08E1],
    [0x08E3, 0x0902],
    [0xFE00, 0xFE0F], // variation selectors
    [0xFE20, 0xFE2F], // combining half marks
]

// Arabic-Indic and extended Arabic-Indic digits are joining-transparent.
const DIGIT_RANGES: Array<[number, number]> = [
    [0x0660, 0x0669],
    [0x06F0, 0x06F9],
]

// Best-effort dual/right joining ranges for extended Arabic letters.
const EXTENDED_DUAL: Array<[number, number]> = [
    [0x0678, 0x0687], [0x0689, 0x068E], [0x0690, 0x0693],
    [0x0696, 0x069F], [0x06A1, 0x06A4], [0x06A6, 0x06A7],
    [0x06A9, 0x06AE], [0x06B0, 0x06B4], [0x06B6, 0x06BB],
    [0x06BF, 0x06C0], [0x06C2, 0x06C8], [0x06CA, 0x06CB],
    [0x06CD, 0x06CE], [0x06D0, 0x06D1], [0x06FA, 0x06FC],
    [0x0750, 0x076F], [0x0776, 0x077D], [0x0780, 0x07A5],
    [0x0840, 0x085E], [0x0860, 0x086A],
]
const EXTENDED_RIGHT: Array<[number, number]> = [
    [0x066E, 0x066F], [0x0672, 0x0673], [0x0675, 0x0677],
    [0x0688, 0x0688], [0x068F, 0x068F], [0x0694, 0x0695],
    [0x06AD, 0x06AD], [0x06AF, 0x06AF], [0x06B5, 0x06B5],
    [0x06BC, 0x06BE], [0x06C1, 0x06C1], [0x06C9, 0x06C9],
    [0x06D2, 0x06D2], [0x0710, 0x072A], [0x074B, 0x074F],
    [0x0771, 0x0775], [0x07CA, 0x07EA],
]

function inRanges (cp: number, ranges: Array<[number, number]>): boolean {
    for (const [lo, hi] of ranges) {
        if (cp >= lo && cp <= hi) {
            return true
        }
    }
    return false
}

/**
 * Look up the joining type of a code point. Unlisted characters are
 * non-joining (U), which terminates joining runs as required.
 */
export function joiningType (cp: number): JoiningType {
    // Binary search the core table.
    let lo = 0
    let hi = CORE.length - 1
    while (lo <= hi) {
        const mid = (lo + hi) >> 1
        const e = CORE[mid]
        if (cp < e.cp) {
            hi = mid - 1
        } else if (cp > e.cp) {
            lo = mid + 1
        } else {
            return e.type
        }
    }
    if (inRanges(cp, TRANSPARENT_RANGES) || inRanges(cp, DIGIT_RANGES)) {
        return 'T'
    }
    if (inRanges(cp, EXTENDED_DUAL)) {
        return 'D'
    }
    if (inRanges(cp, EXTENDED_RIGHT)) {
        return 'R'
    }
    return 'U'
}

/** Whether a character of this type can join to the character on its right. */
export function joinsRight (t: JoiningType): boolean {
    return t === 'R' || t === 'D'
}

/** Whether a character of this type can join to the character on its left. */
export function joinsLeft (t: JoiningType): boolean {
    return t === 'D'
}
