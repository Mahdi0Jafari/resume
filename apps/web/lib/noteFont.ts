import localFont from 'next/font/local'

// Mikhak, for notes: a round pen's warmth without imitating handwriting.
// SIL Open Font License, see assets/fonts/Mikhak-OFL.txt.
// Two files, so a note in one script doesn't fetch the other.
const persian = localFont({
  src: '../assets/fonts/Mikhak-Arabic.woff2',
  variable: '--font-note-persian',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+20, U+A0, U+60C, U+615, U+61B, U+61F, U+621-63A, U+640-657, U+65A, U+660-671, U+679, U+67E, U+686, U+688, U+691, U+695, U+698, U+6A1, U+6A4, U+6A9-6AA, U+6AF, U+6B5, U+6BA, U+6BE, U+6C0-6C3, U+6C6, U+6CA, U+6CC, U+6CE, U+6D2, U+6D4-6D8, U+6DB, U+6DD, U+6E1, U+6F0-6F9, U+200C-200D',
    },
  ],
})

const latin = localFont({
  src: '../assets/fonts/Mikhak-Latin.woff2',
  variable: '--font-note-latin',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+20-7E, U+A0-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2212, U+2215, U+FEFF',
    },
  ],
})

export const noteFont = `${persian.variable} ${latin.variable}`
