// The Humanfia H and the wordmark, as numbers.
export const MARK = { width: 96, height: 108 }

export const SLOPE = 1 / 3
export const ANGLE = Math.atan(SLOPE)

export const MARK_PATH = 'M0 0H24V50L96 26V108H72V55L24 71V108H0Z'

export const PIECES = {
  stem: [[0, 0], [24, 0], [24, 108], [0, 108]],
  bar: [[24, 50], [96, 26], [96, 47], [24, 71]],
  post: [[72, 34], [96, 26], [96, 108], [72, 108]],
} satisfies Record<string, [number, number][]>

export const DOT = { cx: 84, cy: 12, r: 12 }

const LETTERS: { x: number; d: string }[] = [
  { x: 0, d: 'M0 0H16V32H56V108H40V48H16V108H0Z' }, // h
  { x: 68, d: 'M0 32H16V92H40V32H56V108H0Z' }, // u
  { x: 136, d: 'M0 32H88V108H72V48H52V108H36V48H16V108H0Z' }, // m
  { x: 236, d: 'M0 32H56V108H0V64H40V48H0ZM16 80V92H40V80Z' }, // a
  { x: 304, d: 'M0 32H56V108H40V48H16V108H0Z' }, // n
  { x: 372, d: 'M8 0H40V16H24V32H40V48H24V108H8V48H0V32H8Z' }, // f
  { x: 424, d: 'M0 32H16V108H0Z' }, // i, dotless
  { x: 452, d: 'M0 32H56V108H0V64H40V48H0ZM16 80V92H40V80Z' }, // a
]

export const WORD_X = 136

export const WORD_PATH = LETTERS.map(({ x, d }) =>
  d.replace(/([MHL])(-?[\d.]+)/g, (_, cmd: string, n: string) => `${cmd}${+n + WORD_X + x}`),
).join('')

export const I_DOT = { cx: WORD_X + 424 + 8, cy: DOT.cy, r: DOT.r }

export const WORDMARK = { width: WORD_X + 508, height: MARK.height }
