/**
 * Self-contained Unicode Bidirectional Character Type classification
 * (Bidi_Class, UAX #9 table 37).
 *
 * An interval table is used instead of a generated multi-megabyte data file,
 * so bidirectional support adds no runtime dependency. Every code point
 * relevant to Arabic/Hebrew mixed text is covered explicitly; anything not
 * listed resolves to a strong-L or neutral default, which matches the
 * behaviour expected of a terminal rendering mostly Latin/Arabic content.
 */

export type BidiType =
    | 'L' | 'R' | 'AL'
    | 'EN' | 'ES' | 'ET' | 'AN' | 'CS'
    | 'NSM' | 'BN' | 'B' | 'S' | 'WS' | 'ON'
    | 'LRE' | 'LRO' | 'RLE' | 'RLO' | 'PDF'
    | 'LRI' | 'RLI' | 'FSI' | 'PDI'

interface Range { lo: number; hi: number; type: BidiType }

// Ranges are sorted by code point and grouped per Unicode block.
const RANGES: Range[] = [
    // ---- Basic Latin ----
    { lo: 0x0000, hi: 0x0008, type: 'BN' },
    { lo: 0x0009, hi: 0x000A, type: 'WS' },
    { lo: 0x000B, hi: 0x000B, type: 'S' },
    { lo: 0x000C, hi: 0x000C, type: 'WS' },
    { lo: 0x000D, hi: 0x001A, type: 'B' },
    { lo: 0x001B, hi: 0x001B, type: 'BN' },
    { lo: 0x001C, hi: 0x001F, type: 'BN' },
    { lo: 0x0020, hi: 0x0020, type: 'WS' },
    { lo: 0x0021, hi: 0x0022, type: 'ON' },
    { lo: 0x0023, hi: 0x0025, type: 'ET' },
    { lo: 0x0026, hi: 0x002A, type: 'ON' },
    { lo: 0x002B, hi: 0x002B, type: 'ES' },
    { lo: 0x002C, hi: 0x002C, type: 'CS' },
    { lo: 0x002D, hi: 0x002D, type: 'ES' },
    { lo: 0x002E, hi: 0x002E, type: 'CS' },
    { lo: 0x002F, hi: 0x002F, type: 'CS' },
    { lo: 0x0030, hi: 0x0039, type: 'EN' },
    { lo: 0x003A, hi: 0x003B, type: 'CS' },
    { lo: 0x003C, hi: 0x003E, type: 'ON' },
    { lo: 0x003F, hi: 0x0040, type: 'ON' },
    { lo: 0x0041, hi: 0x005A, type: 'L' },
    { lo: 0x005B, hi: 0x0060, type: 'ON' },
    { lo: 0x0061, hi: 0x007A, type: 'L' },
    { lo: 0x007B, hi: 0x007E, type: 'ON' },
    { lo: 0x007F, hi: 0x009F, type: 'BN' },

    // ---- Latin-1 Supplement ----
    { lo: 0x00A0, hi: 0x00A0, type: 'CS' },
    { lo: 0x00A1, hi: 0x00A1, type: 'ON' },
    { lo: 0x00A2, hi: 0x00A5, type: 'ET' },
    { lo: 0x00A6, hi: 0x00A6, type: 'R' },
    { lo: 0x00A7, hi: 0x00A8, type: 'ON' },
    { lo: 0x00A9, hi: 0x00AA, type: 'L' },
    { lo: 0x00AB, hi: 0x00AB, type: 'ON' },
    { lo: 0x00AC, hi: 0x00AC, type: 'ON' },
    { lo: 0x00AD, hi: 0x00AD, type: 'NSM' },
    { lo: 0x00AE, hi: 0x00B1, type: 'L' },
    { lo: 0x00B2, hi: 0x00B3, type: 'EN' },
    { lo: 0x00B4, hi: 0x00B4, type: 'ON' },
    { lo: 0x00B5, hi: 0x00B5, type: 'L' },
    { lo: 0x00B6, hi: 0x00B7, type: 'ON' },
    { lo: 0x00B8, hi: 0x00BA, type: 'L' },
    { lo: 0x00BB, hi: 0x00BB, type: 'ON' },
    { lo: 0x00BC, hi: 0x00BE, type: 'EN' },
    { lo: 0x00BF, hi: 0x00BF, type: 'ON' },
    { lo: 0x00C0, hi: 0x00D6, type: 'L' },
    { lo: 0x00D7, hi: 0x00D7, type: 'ON' },
    { lo: 0x00D8, hi: 0x00F6, type: 'L' },
    { lo: 0x00F7, hi: 0x00F7, type: 'CS' },
    { lo: 0x00F8, hi: 0x00FF, type: 'L' },

    // ---- Combining Diacritical Marks ----
    { lo: 0x0300, hi: 0x036F, type: 'NSM' },
    { lo: 0x0370, hi: 0x0373, type: 'L' },
    { lo: 0x0374, hi: 0x0375, type: 'ON' },
    { lo: 0x0376, hi: 0x0377, type: 'L' },
    { lo: 0x037A, hi: 0x037D, type: 'L' },
    { lo: 0x037F, hi: 0x037F, type: 'L' },
    { lo: 0x0384, hi: 0x038A, type: 'L' },
    { lo: 0x038C, hi: 0x038C, type: 'L' },
    { lo: 0x038E, hi: 0x03A1, type: 'L' },
    { lo: 0x03A3, hi: 0x03F5, type: 'L' },
    { lo: 0x03F6, hi: 0x03F6, type: 'ON' },
    { lo: 0x03F7, hi: 0x0482, type: 'L' },
    { lo: 0x0483, hi: 0x0489, type: 'NSM' },
    { lo: 0x048A, hi: 0x052F, type: 'L' },

    // ---- Hebrew ----
    { lo: 0x0591, hi: 0x05BD, type: 'R' },
    { lo: 0x05BE, hi: 0x05BE, type: 'R' },
    { lo: 0x05BF, hi: 0x05BF, type: 'NSM' },
    { lo: 0x05C0, hi: 0x05C0, type: 'R' },
    { lo: 0x05C1, hi: 0x05C2, type: 'NSM' },
    { lo: 0x05C3, hi: 0x05C3, type: 'R' },
    { lo: 0x05C4, hi: 0x05C5, type: 'NSM' },
    { lo: 0x05C6, hi: 0x05C7, type: 'R' },
    { lo: 0x05C8, hi: 0x05CF, type: 'R' },
    { lo: 0x05D0, hi: 0x05EA, type: 'R' },
    { lo: 0x05EF, hi: 0x05F4, type: 'R' },

    // ---- Arabic block ----
    { lo: 0x0600, hi: 0x0605, type: 'AN' },
    { lo: 0x0606, hi: 0x0607, type: 'AL' },
    { lo: 0x0608, hi: 0x0608, type: 'R' },
    { lo: 0x0609, hi: 0x060A, type: 'AN' },
    { lo: 0x060B, hi: 0x060B, type: 'AL' },
    { lo: 0x060C, hi: 0x060C, type: 'AN' },
    { lo: 0x060D, hi: 0x060D, type: 'NSM' },
    { lo: 0x060E, hi: 0x060F, type: 'AN' },
    { lo: 0x0610, hi: 0x061A, type: 'NSM' },
    { lo: 0x061B, hi: 0x061C, type: 'AL' },
    { lo: 0x061D, hi: 0x061D, type: 'NSM' },
    { lo: 0x061E, hi: 0x061F, type: 'AL' },
    { lo: 0x0620, hi: 0x063F, type: 'AL' },
    { lo: 0x0640, hi: 0x0640, type: 'AL' },
    { lo: 0x0641, hi: 0x064A, type: 'AL' },
    { lo: 0x064B, hi: 0x065F, type: 'NSM' },
    { lo: 0x0660, hi: 0x0669, type: 'AN' },
    { lo: 0x066A, hi: 0x066D, type: 'AN' },
    { lo: 0x066E, hi: 0x066F, type: 'AL' },
    { lo: 0x0670, hi: 0x0670, type: 'NSM' },
    { lo: 0x0671, hi: 0x06DC, type: 'AL' },
    { lo: 0x06DD, hi: 0x06DD, type: 'AN' },
    { lo: 0x06DE, hi: 0x06DE, type: 'AL' },
    { lo: 0x06DF, hi: 0x06DF, type: 'AL' },
    { lo: 0x06E0, hi: 0x06E4, type: 'NSM' },
    { lo: 0x06E5, hi: 0x06E6, type: 'AL' },
    { lo: 0x06E7, hi: 0x06E8, type: 'NSM' },
    { lo: 0x06E9, hi: 0x06E9, type: 'AL' },
    { lo: 0x06EA, hi: 0x06ED, type: 'NSM' },
    { lo: 0x06EE, hi: 0x06EF, type: 'AL' },
    { lo: 0x06F0, hi: 0x06F9, type: 'AN' },
    { lo: 0x06FA, hi: 0x06FC, type: 'AL' },
    { lo: 0x06FD, hi: 0x06FE, type: 'AN' },
    { lo: 0x0700, hi: 0x070D, type: 'AL' },
    { lo: 0x070F, hi: 0x070F, type: 'AL' },
    { lo: 0x0710, hi: 0x0710, type: 'NSM' },
    { lo: 0x0711, hi: 0x072A, type: 'AL' },
    { lo: 0x072B, hi: 0x072F, type: 'NSM' },
    { lo: 0x0730, hi: 0x074A, type: 'AL' },
    { lo: 0x074B, hi: 0x074F, type: 'NSM' },
    { lo: 0x0750, hi: 0x076F, type: 'AL' },
    { lo: 0x0770, hi: 0x0770, type: 'NSM' },
    { lo: 0x0771, hi: 0x077D, type: 'AL' },
    { lo: 0x077E, hi: 0x077F, type: 'NSM' },
    { lo: 0x0780, hi: 0x07A5, type: 'AL' },
    { lo: 0x07A6, hi: 0x07B0, type: 'NSM' },
    { lo: 0x07B1, hi: 0x07B1, type: 'AL' },
    { lo: 0x07C0, hi: 0x07EA, type: 'AL' },
    { lo: 0x07EB, hi: 0x07F3, type: 'NSM' },
    { lo: 0x07F4, hi: 0x07F5, type: 'AL' },
    { lo: 0x07F8, hi: 0x07FA, type: 'NSM' },
    { lo: 0x07FB, hi: 0x0815, type: 'AL' },
    { lo: 0x0816, hi: 0x0819, type: 'NSM' },
    { lo: 0x081A, hi: 0x081A, type: 'AL' },
    { lo: 0x081B, hi: 0x0823, type: 'NSM' },
    { lo: 0x0824, hi: 0x0824, type: 'AL' },
    { lo: 0x0825, hi: 0x0827, type: 'NSM' },
    { lo: 0x0828, hi: 0x082E, type: 'AL' },
    { lo: 0x082F, hi: 0x0830, type: 'NSM' },
    { lo: 0x0831, hi: 0x083A, type: 'AL' },
    { lo: 0x083B, hi: 0x083E, type: 'NSM' },
    { lo: 0x083F, hi: 0x083F, type: 'AL' },
    { lo: 0x0840, hi: 0x0840, type: 'NSM' },
    { lo: 0x0841, hi: 0x0845, type: 'AL' },
    { lo: 0x0846, hi: 0x0848, type: 'NSM' },
    { lo: 0x0849, hi: 0x084F, type: 'AL' },
    { lo: 0x0850, hi: 0x085A, type: 'NSM' },
    { lo: 0x085B, hi: 0x085B, type: 'AL' },
    { lo: 0x085E, hi: 0x085E, type: 'AL' },
    { lo: 0x0860, hi: 0x086A, type: 'AL' },
    { lo: 0x086B, hi: 0x086F, type: 'NSM' },
    { lo: 0x0870, hi: 0x0887, type: 'AL' },
    { lo: 0x0888, hi: 0x088D, type: 'NSM' },
    { lo: 0x088E, hi: 0x0891, type: 'AL' },
    { lo: 0x0892, hi: 0x0896, type: 'NSM' },
    { lo: 0x0897, hi: 0x089E, type: 'AL' },
    { lo: 0x089F, hi: 0x08A7, type: 'NSM' },
    { lo: 0x08A8, hi: 0x08C2, type: 'AL' },
    { lo: 0x08C3, hi: 0x08C8, type: 'NSM' },
    { lo: 0x08C9, hi: 0x08D2, type: 'AL' },
    { lo: 0x08D3, hi: 0x08E0, type: 'NSM' },
    { lo: 0x08E1, hi: 0x08E4, type: 'AL' },
    { lo: 0x08E5, hi: 0x08EF, type: 'NSM' },
    { lo: 0x08F0, hi: 0x08F3, type: 'AL' },
    { lo: 0x08F4, hi: 0x08FE, type: 'NSM' },
    { lo: 0x08FF, hi: 0x0902, type: 'AL' },
    { lo: 0x0903, hi: 0x0903, type: 'NSM' },

    // ---- General Punctuation, part 1 ----
    { lo: 0x2000, hi: 0x2006, type: 'WS' },
    { lo: 0x2007, hi: 0x2007, type: 'CS' },
    { lo: 0x2008, hi: 0x200A, type: 'WS' },
    { lo: 0x200B, hi: 0x200B, type: 'BN' },
    { lo: 0x200C, hi: 0x200D, type: 'NSM' },
    { lo: 0x200E, hi: 0x200E, type: 'L' },
    { lo: 0x200F, hi: 0x200F, type: 'R' },
    { lo: 0x2010, hi: 0x2011, type: 'ES' },
    { lo: 0x2012, hi: 0x2014, type: 'ON' },
    { lo: 0x2015, hi: 0x2015, type: 'ON' },
    { lo: 0x2016, hi: 0x2017, type: 'ON' },
    { lo: 0x2018, hi: 0x201B, type: 'ON' },
    { lo: 0x201C, hi: 0x201F, type: 'ON' },
    { lo: 0x2020, hi: 0x2022, type: 'ON' },
    { lo: 0x2024, hi: 0x2024, type: 'ON' },
    { lo: 0x2025, hi: 0x2026, type: 'ON' },
    { lo: 0x2027, hi: 0x2027, type: 'CS' },
    { lo: 0x2028, hi: 0x2028, type: 'B' },
    { lo: 0x2029, hi: 0x2029, type: 'B' },
    { lo: 0x202A, hi: 0x202A, type: 'LRE' },
    { lo: 0x202B, hi: 0x202B, type: 'RLE' },
    { lo: 0x202C, hi: 0x202C, type: 'PDF' },
    { lo: 0x202D, hi: 0x202D, type: 'LRO' },
    { lo: 0x202E, hi: 0x202E, type: 'RLO' },
    { lo: 0x202F, hi: 0x202F, type: 'CS' },
    { lo: 0x2030, hi: 0x2031, type: 'ON' },
    { lo: 0x2032, hi: 0x2033, type: 'ON' },
    { lo: 0x2034, hi: 0x2035, type: 'ON' },
    { lo: 0x2038, hi: 0x2038, type: 'ON' },
    { lo: 0x2039, hi: 0x203A, type: 'ON' },
    { lo: 0x203B, hi: 0x203E, type: 'ON' },
    { lo: 0x203F, hi: 0x2040, type: 'ON' },
    { lo: 0x2041, hi: 0x2043, type: 'ON' },
    { lo: 0x2044, hi: 0x2044, type: 'CS' },
    { lo: 0x2045, hi: 0x2046, type: 'ON' },
    { lo: 0x2047, hi: 0x2049, type: 'ON' },
    { lo: 0x204A, hi: 0x204B, type: 'L' },
    { lo: 0x204C, hi: 0x204C, type: 'ON' },
    { lo: 0x204D, hi: 0x204F, type: 'L' },
    { lo: 0x2050, hi: 0x2050, type: 'CS' },
    { lo: 0x2051, hi: 0x2051, type: 'ON' },
    { lo: 0x2052, hi: 0x2053, type: 'ON' },
    { lo: 0x2054, hi: 0x2054, type: 'ON' },
    { lo: 0x2055, hi: 0x2056, type: 'ON' },
    { lo: 0x2057, hi: 0x2057, type: 'ON' },
    { lo: 0x2058, hi: 0x205E, type: 'L' },
    { lo: 0x205F, hi: 0x205F, type: 'CS' },
    { lo: 0x2060, hi: 0x2064, type: 'BN' },
    { lo: 0x2066, hi: 0x2066, type: 'LRI' },
    { lo: 0x2067, hi: 0x2067, type: 'RLI' },
    { lo: 0x2068, hi: 0x2068, type: 'FSI' },
    { lo: 0x2069, hi: 0x2069, type: 'PDI' },
    { lo: 0x206A, hi: 0x206F, type: 'BN' },

    // ---- Super/subscripts, number forms, currency ----
    { lo: 0x2070, hi: 0x2070, type: 'EN' },
    { lo: 0x2071, hi: 0x2073, type: 'L' },
    { lo: 0x2074, hi: 0x2079, type: 'EN' },
    { lo: 0x207A, hi: 0x207E, type: 'ON' },
    { lo: 0x207F, hi: 0x207F, type: 'L' },
    { lo: 0x2080, hi: 0x2089, type: 'EN' },
    { lo: 0x208A, hi: 0x208F, type: 'L' },
    { lo: 0x2090, hi: 0x209C, type: 'L' },
    { lo: 0x20A0, hi: 0x20BF, type: 'ET' },
    { lo: 0x20D0, hi: 0x20F0, type: 'ON' },

    // ---- Letterlike symbols ----
    { lo: 0x2100, hi: 0x2125, type: 'L' },
    { lo: 0x2126, hi: 0x2128, type: 'L' },
    { lo: 0x2129, hi: 0x2129, type: 'ON' },
    { lo: 0x212A, hi: 0x2131, type: 'L' },
    { lo: 0x2132, hi: 0x2132, type: 'ON' },
    { lo: 0x2133, hi: 0x214F, type: 'L' },

    // ---- Number forms / fractions (vulgar fractions are EN) ----
    { lo: 0x2150, hi: 0x2152, type: 'ON' },
    { lo: 0x2153, hi: 0x215F, type: 'EN' },
    { lo: 0x2160, hi: 0x218F, type: 'ON' },

    // ---- Arrows, math, technical, box drawing, shapes ----
    { lo: 0x2190, hi: 0x245F, type: 'ON' },
    { lo: 0x2460, hi: 0x24FF, type: 'L' },
    { lo: 0x2500, hi: 0x27BF, type: 'ON' },
    { lo: 0x27C0, hi: 0x27EF, type: 'ON' },
    { lo: 0x27F0, hi: 0x27FF, type: 'ON' },
    { lo: 0x2800, hi: 0x28FF, type: 'ON' },
    { lo: 0x2900, hi: 0x2AFF, type: 'ON' },
    { lo: 0x2B00, hi: 0x2BFF, type: 'ON' },
    { lo: 0x2C60, hi: 0x2C7F, type: 'L' },
    { lo: 0x2C80, hi: 0x2CFF, type: 'L' },
    { lo: 0x2D00, hi: 0x2D25, type: 'L' },
    { lo: 0x2D26, hi: 0x2D27, type: 'ON' },
    { lo: 0x2D28, hi: 0x2D2D, type: 'L' },
    { lo: 0x2D2E, hi: 0x2D2F, type: 'ON' },
    { lo: 0x2D30, hi: 0x2D7F, type: 'L' },
    { lo: 0x2D80, hi: 0x2DDF, type: 'R' },
    { lo: 0x2DE0, hi: 0x2DFF, type: 'NSM' },
    { lo: 0x2E00, hi: 0x2E7F, type: 'ON' },
    { lo: 0x2E80, hi: 0x2EFF, type: 'L' },
    { lo: 0x2F00, hi: 0x2FDF, type: 'L' },
    { lo: 0x2FF0, hi: 0x303F, type: 'ON' },
    { lo: 0x3040, hi: 0x309F, type: 'L' },
    { lo: 0x30A0, hi: 0x30FF, type: 'L' },
    { lo: 0x3100, hi: 0x31BF, type: 'L' },
    { lo: 0x31F0, hi: 0x31FF, type: 'L' },
    { lo: 0x3200, hi: 0x33FF, type: 'L' },

    // ---- LTR Indic / SEA / CJK and everything else in between ----
    { lo: 0x3400, hi: 0x4DBF, type: 'L' },
    { lo: 0x4E00, hi: 0x9FFF, type: 'L' },
    { lo: 0xA000, hi: 0xFB1C, type: 'L' },

    // ---- Hebrew presentation forms ----
    { lo: 0xFB1D, hi: 0xFB1D, type: 'R' },
    { lo: 0xFB1E, hi: 0xFB1E, type: 'NSM' },
    { lo: 0xFB1F, hi: 0xFB4F, type: 'R' },

    // ---- Arabic presentation forms A ----
    { lo: 0xFB50, hi: 0xFDFF, type: 'AL' },
    { lo: 0xFE00, hi: 0xFE0F, type: 'NSM' },
    { lo: 0xFE10, hi: 0xFE1F, type: 'ON' },
    { lo: 0xFE20, hi: 0xFE2F, type: 'NSM' },
    { lo: 0xFE30, hi: 0xFE4F, type: 'ON' },
    { lo: 0xFE50, hi: 0xFE6F, type: 'ON' },

    // ---- Arabic presentation forms B ----
    { lo: 0xFE70, hi: 0xFEFE, type: 'AL' },
    { lo: 0xFEFF, hi: 0xFEFF, type: 'BN' },

    // ---- Halfwidth and fullwidth forms ----
    { lo: 0xFF01, hi: 0xFF20, type: 'ON' },
    { lo: 0xFF21, hi: 0xFF3A, type: 'L' },
    { lo: 0xFF3B, hi: 0xFF40, type: 'ON' },
    { lo: 0xFF41, hi: 0xFF5A, type: 'L' },
    { lo: 0xFF5B, hi: 0xFF65, type: 'ON' },
    { lo: 0xFF66, hi: 0xFF9F, type: 'L' },
    { lo: 0xFFA0, hi: 0xFFDC, type: 'L' },
    { lo: 0xFFE0, hi: 0xFFE6, type: 'ON' },
    { lo: 0xFFE8, hi: 0xFFEE, type: 'L' },

    // ---- Rumi numeral symbols ----
    { lo: 0x10E60, hi: 0x10E7E, type: 'AN' },

    // ---- Arabic mathematical alphabetic symbols ----
    { lo: 0x1EE00, hi: 0x1EEFF, type: 'AL' },
]

// Default strong type for unlisted code points. Treating unknown characters
// as L keeps Latin/CJK/emoji-dominant terminal output stable.
const DEFAULT_TYPE: BidiType = 'L'

/**
 * Look up the Bidi_Class of a code point via binary search over the
 * sorted interval table.
 */
export function bidiType (codePoint: number): BidiType {
    let lo = 0
    let hi = RANGES.length - 1
    while (lo <= hi) {
        const mid = (lo + hi) >> 1
        const r = RANGES[mid]
        if (codePoint < r.lo) {
            hi = mid - 1
        } else if (codePoint > r.hi) {
            lo = mid + 1
        } else {
            return r.type
        }
    }
    // Unassigned code points inside Arabic script blocks take the strong
    // type AL (UAX #9 rules P2/P3 "first strong character" handling of
    // default bidi classes), so newly encoded letters join RTL runs.
    if (
        codePoint >= 0x0600 && codePoint <= 0x06FF ||
        codePoint >= 0x0750 && codePoint <= 0x077F ||
        codePoint >= 0x08A0 && codePoint <= 0x08FF ||
        codePoint >= 0xFB50 && codePoint <= 0xFDFF ||
        codePoint >= 0xFE70 && codePoint <= 0xFEFE
    ) {
        return 'AL'
    }
    // Unassigned Hebrew block code points default to R.
    if (codePoint >= 0x0590 && codePoint <= 0x05FF) {
        return 'R'
    }
    return DEFAULT_TYPE
}

/** Explicit directional / embedding control characters. */
export function isExplicitFormat (t: BidiType): boolean {
    return t === 'LRE' || t === 'LRO' || t === 'RLE' || t === 'RLO'
        || t === 'PDF' || t === 'LRI' || t === 'RLI'
        || t === 'FSI' || t === 'PDI'
}

/** White space and segment separators that participate in neutral resolution. */
export function isWhitespaceType (t: BidiType): boolean {
    return t === 'WS' || t === 'B'
}
