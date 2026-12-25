// AraneaDev UI kit 0.4.0, a copy from aranea-marketplace/ui-kit. Do not edit it here.
import { cells } from './cells.js'

/**
 * A terminal drawn in an SVG.
 *
 * An SVG uses the monospaced font the reader has, and those differ in width.
 * So every character is placed on its own cell instead of after the one before
 * it. A browser leaves a hairline between two rectangles that only meet, so
 * grounds that touch are drawn as one.
 */
export interface Rect { x: number; y: number; width: number; height: number; fill: string }

const round = (n: number): number => Math.round(n * 100) / 100
const same = (a: number, b: number): boolean => Math.abs(a - b) < 0.02

/** Rectangles with the ones of one colour that touch joined: along a row first, then row on row. */
export function joined(rects: readonly Rect[]): Rect[] {
  const rows: Rect[] = []
  for (const r of rects) {
    const left = rows.find((o) => o.fill === r.fill && same(o.height, r.height) && same(o.y, r.y) && same(o.x + o.width, r.x))
    if (left === undefined) rows.push({ ...r })
    else left.width += r.width
  }
  const blocks: Rect[] = []
  for (const r of rows) {
    const above = blocks.find((o) => o.fill === r.fill && same(o.x, r.x) && same(o.width, r.width) && same(o.y + o.height, r.y))
    if (above === undefined) blocks.push(r)
    else above.height += r.height
  }
  return blocks.map((r) => ({ x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height), fill: r.fill }))
}

/** A rectangle as SVG. */
export const rectSvg = (r: Rect): string => `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${r.fill}"/>`

/**
 * The `x` of a `<text>` or `<tspan>` that puts every character on its own cell.
 * @param text What it says.
 * @param from Where the first character stands.
 * @param width How wide a cell is.
 */
export function placed(text: string, from: number, width: number): string {
  let at = 0
  return Array.from(text, (character) => {
    const x = round(from + at * width)
    at += cells(character)
    // An SVG counts in units of UTF-16, and an emoji has two.
    return Array<number>(character.length).fill(x).join(' ')
  }).join(' ')
}
