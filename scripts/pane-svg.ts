/**
 * Renders the pane `/cassandra` opens as an SVG card for the README, from the pane's own code.
 *
 * The model comes from `paneModel`, the layout from `layoutOf` and the lines from
 * `drawPane`, the same three calls the mod makes. `drawPane` returns an element tree;
 * a small `h` shim collects it here, and every Text run becomes a `<tspan>` in the
 * colours the pane has in the dark theme, so the image is the pane as it draws rather than a
 * second layout that could drift from it. One `<text xml:space="preserve">` per pane
 * row, monospaced and never reflowed, every row exactly the pane's width.
 *
 * Used by `scripts/readme-images.ts`; see there for the staged demo data.
 */
import { cells } from '../mod/draw-text.ts'
import { COLOURS } from '../mod/kit/colours.ts'
import { joined, placed, rectSvg, type Rect } from '../mod/kit/svg.ts'
import { layoutOf, type PaneExtras } from '../mod/layout.ts'
import { drawPane } from '../mod/pane.tsx'
import type { PaneModel } from '../src/core/pane.ts'

/** What stands behind the pane and the CLI's output: the house style's near-black. */
export const GROUND = '#08090b'
export const FRAME = '#26303d'
export const FONT = 'ui-monospace, SFMono-Regular, &#34;SF Mono&#34;, Menlo, Consolas, &#34;DejaVu Sans Mono&#34;, monospace'

/** Claude Code's dark or light theme, and what a terminal in it has behind the pane. */
export type Theme = 'dark' | 'light'
const BEHIND = { dark: { ground: GROUND, frame: FRAME }, light: { ground: '#fbfcfd', frame: '#d0d7de' } }

/** The edge of a block, a quarter of a cell wide: drawn as a rectangle, since fonts leave gaps between the rows. */
const EDGE = '▎'

const FONT_SIZE = 13
const LINE_HEIGHT = 19
const CHAR_WIDTH = FONT_SIZE * 0.6
const PAD = 22

/** One run of a drawn row: its text and the colours it is drawn in. */
export interface Run { text: string; color?: string; bg?: string; bold?: boolean }

interface Node { type: string; props: Record<string, unknown>; children: unknown[] }

export const escapeXml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The element tree `drawPane` returns, built by a shim in place of the engine's `h`. */
function tree(model: PaneModel, columns: number, rows: number, extras: PaneExtras | undefined, theme: Theme): Node {
  const g = globalThis as Record<string, unknown>
  const saved = { h: g.h, Fragment: g.Fragment }
  g.h = (type: string, props: Record<string, unknown> | null, ...children: unknown[]): Node => ({ type, props: props ?? {}, children: children.flat() })
  g.Fragment = 'Fragment'
  try {
    // The terminal's elements, Input included, so the bar offers Search as it does there.
    return drawPane({ Box: 'Box', Text: 'Text', Button: 'Button', Input: 'Input' }, model, columns, layoutOf(model, columns, rows, extras), { set: theme, isTerminal: true, mono: false }) as Node
  } finally {
    g.h = saved.h
    g.Fragment = saved.Fragment
  }
}

/**
 * The runs a node draws, styles inherited downwards as the engine does: a Box's ground, a
 * Text's colour, ground and weight. A hidden Box draws nothing; a plain Button with a hotkey
 * draws `k: ` before its label.
 */
function runsOf(n: unknown, inherited: Omit<Run, 'text'>, out: Run[]): Run[] {
  if (typeof n === 'string' || typeof n === 'number') {
    out.push({ ...inherited, text: String(n) })
    return out
  }
  if (n === null || typeof n !== 'object') return out
  const node = n as Node
  if (node.type === 'Box' && node.props.display === 'none') return out
  const style = { ...inherited }
  if (typeof node.props.backgroundColor === 'string') style.bg = node.props.backgroundColor
  if (node.type === 'Text') {
    if (typeof node.props.color === 'string') style.color = node.props.color
    if (node.props.bold === true) style.bold = true
  }
  if (node.type === 'Button' && typeof node.props.hotkey === 'string') out.push({ ...style, text: `${node.props.hotkey}: ` })
  for (const c of node.children) runsOf(c, style, out)
  return out
}

/** The pane's rows as runs, top to bottom, each exactly `columns` cells. Throws when one is not. */
export function paneRuns(model: PaneModel, columns: number, rows: number, extras?: PaneExtras, theme: Theme = 'dark'): Run[][] {
  const root = tree(model, columns, rows, extras, theme)
  const lines = root.children.map((l) => runsOf(l, {}, []))
  lines.forEach((runs, i) => {
    const w = runs.reduce((n, r) => n + cells(r.text), 0)
    if (w !== columns) throw new Error(`pane row ${i} is ${w} cells, not ${columns}`)
  })
  return lines
}

/** A row as plain text, for checking an image without opening it. */
export const plain = (runs: Run[]): string => runs.map((r) => r.text).join('')

/** One run's colour and weight as SVG attributes; no colour reads as the pane's text. */
function paint(r: Run, theme: Theme): string {
  const fill = r.color ?? COLOURS[theme].text!
  return r.bold === true ? `fill="${fill}" font-weight="bold"` : `fill="${fill}"`
}

/** The pane's rows as an SVG card: grounds as rectangles behind, one `<text>` per row. */
export function svgOf(lines: Run[][], columns: number, theme: Theme = 'dark'): string {
  const width = Math.ceil(columns * CHAR_WIDTH + PAD * 2)
  const height = lines.length * LINE_HEIGHT + PAD * 2
  const top = (row: number): number => PAD + LINE_HEIGHT * row
  const drawn: string[] = []
  const grounds: Rect[] = []
  const edges: Rect[] = []
  const ground = (row: number, col: number, width: number, fill: string): Rect => ({ x: PAD + col * CHAR_WIDTH, y: top(row), width: width * CHAR_WIDTH, height: LINE_HEIGHT, fill })
  lines.forEach((runs, row) => {
    // Every character sits on its own cell, as in a terminal: a font whose advance is not
    // exactly CHAR_WIDTH would otherwise drift text off its ground.
    let col = 0
    const spans = runs.filter((r) => r.text !== '').map((r) => {
      if (r.bg !== undefined) grounds.push(ground(row, col, cells(r.text), r.bg))
      let at = col
      for (const ch of Array.from(r.text)) {
        if (ch === EDGE) edges.push(ground(row, at, 1 / 4, r.color ?? COLOURS[theme].text!))
        at += cells(ch)
      }
      const span = `<tspan x="${placed(r.text, PAD + col * CHAR_WIDTH, CHAR_WIDTH)}" ${paint(r, theme)}>${escapeXml(r.text.replaceAll(EDGE, ' '))}</tspan>`
      col = at
      return span
    }).join('')
    drawn.push(`  <text y="${top(row) + LINE_HEIGHT - 5}" xml:space="preserve">${spans}</text>`)
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}" font-size="${FONT_SIZE}">
  <rect width="${width}" height="${height}" rx="8" fill="${BEHIND[theme].ground}"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="none" stroke="${BEHIND[theme].frame}"/>
${[...joined(grounds), ...joined(edges)].map((r) => `  ${rectSvg(r)}`).join('\n')}
${drawn.join('\n')}
</svg>
`
}

/** The pane for `model` at `columns` by `rows`, as an SVG and as its plain rows. */
export function paneSvg(model: PaneModel, columns: number, rows: number, extras?: PaneExtras, theme: Theme = 'dark'): { svg: string; text: string[] } {
  const lines = paneRuns(model, columns, rows, extras, theme)
  return { svg: svgOf(lines, columns, theme), text: lines.map(plain) }
}
