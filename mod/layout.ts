import { sanitiseFull } from '../src/core/engine.ts'
import type { PaneDetail, PaneModel } from '../src/core/pane.ts'
import { visible, wrapCells } from './draw-text.ts'
import { isRoomy, roomIn } from './kit/parts.ts'

/** How much width the pane has: decides what the header says of git. */
export type Tier = 'narrow' | 'medium' | 'wide'

/** One line of a wrapped block: the label it starts with ('' on a continued line), and its text. */
export interface LabelledLine { label: string; text: string }

/** Cells the labels of the retest confirm take, before the call's own text. */
export const RETEST_LABEL_CELLS = 8
/** Least room for the call's text beside the labels; narrower, the confirm is not offered. */
const RETEST_MIN_TEXT = 12
/** Cells an opened row's lines are set in, so they stand under its time. */
export const FULL_INDENT_CELLS = 2

/** The cells left free at either side of the pane. */
export const marginOf = (columns: number, roomy: boolean): number => Math.min(roomy ? 2 : 1, Math.floor(columns / 2))
/** The cells between the pane's margins, which its header, tabs, tiles and blocks fill. */
export const widthOf = (columns: number, roomy: boolean): number => Math.max(0, columns - 2 * marginOf(columns, roomy))
/** The cells the text of a block has inside its edges. */
export const textRoomOf = (columns: number, roomy: boolean): number => roomIn(widthOf(columns, roomy), { roomy })

/** `label` and then `text`, its lines and their overflow wrapped to `room` cells, each continued line unlabelled. */
function labelled(label: string, text: string, room: number): LabelledLine[] {
  return text.split('\n').flatMap((l) => wrapCells(l, room)).map((t, i) => ({ label: i === 0 ? label : '', text: t }))
}

/**
 * Every line the retest confirm shows for the call, wrapped to `inner` cells and never cut:
 * for Bash the exact command, the directory it runs from, and any other argument it takes;
 * for any other tool its name and its whole input, pretty-printed. Control characters show
 * as their pictures. Null when the pane is too narrow to show the call beside its labels.
 */
export function retestBody(retest: Extract<PaneDetail['retest'], { ok: true }>, inner: number): LabelledLine[] | null {
  const room = inner - RETEST_LABEL_CELLS
  if (room < RETEST_MIN_TEXT) return null
  const input = retest.input
  if (retest.tool === 'Bash' && input !== null && typeof input === 'object' && !Array.isArray(input) && typeof (input as { command?: unknown }).command === 'string') {
    // The description is the model's note to the person, not part of the call.
    const rest = Object.fromEntries(Object.entries(input).filter(([k]) => k !== 'command' && k !== 'description'))
    return [
      ...labelled('run', visible((input as { command: string }).command), room),
      ...labelled('in', visible(retest.cwd), room),
      ...(Object.keys(rest).length > 0 ? labelled('with', visible(JSON.stringify(rest)), room) : []),
    ]
  }
  return [
    ...labelled('tool', visible(retest.tool), room),
    ...labelled('input', visible(JSON.stringify(input, null, 2) ?? String(input)), room),
  ]
}

/** What the full output says of a record that kept none. */
export const FULL_NOT_KEPT = 'The full output was not kept for this record.'

/**
 * The marked record's full output as the pane draws it, wrapped to `inner` cells less the
 * indent: the stored, sanitised output (sanitised again, so a tab draws as spaces); a record
 * that kept none shows its excerpt and says so.
 */
export function fullBody(detail: PaneDetail, inner: number): string[] {
  const room = inner - FULL_INDENT_CELLS
  const text = detail.full === null
    ? `${detail.reason ?? '(no output captured)'}\n${FULL_NOT_KEPT}`
    : visible(sanitiseFull(detail.full).replace(/\t/g, '    '))
  return text.split('\n').flatMap((l) => wrapCells(l, room))
}

/** What the pane shows, decided from its model and its size. Pure data; the drawing follows it. */
export interface PaneLayout {
  tier: Tier; tooShort: boolean
  /** The pane's rows: the drawing fills the body with blank rows to this, so the key bar ends the pane. */
  height: number
  /** The house style's roomy setting: air inside the blocks and a blank row under a title. A smaller pane is set tight. */
  roomy: boolean
  /** Whether a blank row stands between the parts of the pane; a short pane gives those rows to the list. */
  gaps: boolean
  header: { branch: boolean; commit: boolean }
  counters: 'tiles' | 'in-header'
  justWarned: boolean
  /** Whether the list's title has a row; on the shortest pane it gives it to the list. */
  historyTitle: boolean
  /** Whether a blank row stands under the list's title. */
  historyGap: boolean
  /** Whether the last action's notice has its own row above the key bar, taken from the list. */
  notice: boolean
  /** The search row under the list's title, taken from the list: the open field, the applied query, or none. */
  search: 'field' | 'query' | null
  /** Rows the key list takes from the list (its gap, the block around it and as many of its rows as fit), 0 when closed. */
  keys: number
  /**
   * Records `start` .. `start + count` of `model.rows`; `more` records follow the window.
   * `rows` is what the list may take: day labels, blanks and the `n more` line, not the detail.
   */
  list: { start: number; count: number; more: number; rows: number }
  detail: 'full' | 'compact' | 'none'
  /**
   * The retest confirm: drawn whole (`lines`, in a block of their own), or `too-small`
   * when the whole call does not fit, so the pane says so and offers no Run; null with no
   * retest waiting for the marked record.
   */
  retest: { lines: LabelledLine[] } | 'too-small' | null
  /**
   * The open detail's full output, one page of it: its `lines`, the index of the first of
   * them in the whole (`first` of `total` lines), and which `page` of `pages` this is. More
   * than one page and a quiet line counts the lines shown. Every page takes `per` rows for its
   * lines, the shorter last one too, so the rows below stay put while paging. Null when not shown.
   */
  full: { lines: string[]; first: number; total: number; page: number; pages: number; per: number } | null
}

/**
 * What the pane shows beside the model, from its own state: an open search field, an open
 * key list, and the page of the full output asked for (clamped to the pages there are).
 */
export interface PaneExtras { searching: boolean; showKeys: boolean; keyRows: number; fullPage: number }

const NO_EXTRAS: PaneExtras = { searching: false, showKeys: false, keyRows: 0, fullPage: 0 }

/** Which records a list of some rows holds. */
type Window = Omit<PaneLayout['list'], 'rows'>

/** Header, tabs, one list row and the key bar: below this only a one-line fallback fits. */
export const PANE_MIN_LINES = 4
/** Below this many rows the parts lose the blank row between them. */
const APART_FROM = 16
/** The tiles give way before the list has fewer rows than this. */
const LIST_WITH_TILES = 10
const NARROW_BELOW = 56
const WIDE_FROM = 100
/** From this width between the margins the four tiles stand side by side, below it two by two. */
const TILES_SIDE_BY_SIDE = 64

/** Rows each part of the pane costs: the layout budgets these, and the drawing draws exactly these. */
export const ROWS = {
  header: 1, tabs: 1, gap: 1, historyTitle: 1, notice: 1, search: 1, keyBar: 1, compactDetail: 3, fullTitle: 1, fullMore: 1,
} as const

/** Rows a block takes around its own lines: its title, and in a roomy pane the air above, under and below. */
export const blockRows = (roomy: boolean): number => (roomy ? 4 : 1)
/** The blank row a roomy pane has under the list's title, and below what is opened in the list. */
export const airRows = (roomy: boolean): number => (roomy ? 1 : 0)

/** How the tiles are set: in the roomy form only where all four stand side by side. */
export const roomyTiles = (columns: number, roomy: boolean): boolean => roomy && widthOf(columns, roomy) >= TILES_SIDE_BY_SIDE
/** Rows the four tiles take: one row of them, or two with a blank row between. */
export function tileRows(columns: number, roomy: boolean): number {
  const each = roomyTiles(columns, roomy) ? 6 : 2
  return widthOf(columns, roomy) >= TILES_SIDE_BY_SIDE ? each : 2 * each + 1
}

/** Rows the Just warned block takes: what ran, what matched, why, the evidence, and the fix when there is one. */
export const justWarnedRows = (warned: NonNullable<PaneModel['justWarned']>, roomy: boolean): number =>
  blockRows(roomy) + 4 + (warned.fix ? 1 : 0)

/**
 * Rows an open detail takes in full: its seven fixed lines, the fix note when there is one,
 * why no retest is offered when none is, and in a roomy pane the air above and below them.
 */
export const fullDetailRows = (d: PaneDetail, roomy = false): number => 7 + (d.fix ? 1 : 0) + (d.retest.ok ? 0 : 1) + 2 * airRows(roomy)

/** The width tier of a pane `columns` wide. */
export function tierOf(columns: number): Tier {
  if (columns < NARROW_BELOW) return 'narrow'
  return columns < WIDE_FROM ? 'medium' : 'wide'
}

/**
 * The records that fit `budget` rows from `start`, counting the day label above each group
 * and the blank line between groups. At least one record when there is one: a single row is
 * always worth showing, the drawing leaves its label out when that is all that fits.
 */
function fits(model: PaneModel, start: number, budget: number): number {
  let used = 0
  let count = 0
  let group: string | null = null
  for (let i = start; i < model.rows.length; i++) {
    const row = model.rows[i]!
    const cost = row.group === group ? 1 : (group === null ? 2 : 3)
    if (count > 0 && used + cost > budget) break
    used += cost
    count++
    group = row.group
  }
  return count
}

/** The window onto `model.rows` that holds the selected row, scrolled no further than it must. */
function scrolled(model: PaneModel, budget: number): Window {
  const total = model.rows.length
  if (total === 0 || budget < 1) return { start: 0, count: 0, more: total }
  const found = model.rows.findIndex((r) => r.hash === model.selected)
  const selected = found < 0 ? 0 : found
  let start = 0
  let count = fits(model, 0, budget)
  while (start + count <= selected) {
    start++
    count = fits(model, start, budget)
  }
  return { start, count, more: total - start - count }
}

/**
 * The window for `budget` rows. When records remain above or below it, the `n more` line
 * that counts them takes one of those rows.
 */
function windowOf(model: PaneModel, budget: number): Window {
  const whole = scrolled(model, budget)
  return (whole.start > 0 || whole.more > 0) && budget > 1 ? scrolled(model, budget - 1) : whole
}

/**
 * Decide what shows for `model` in a pane of `columns` by `rows`. `extras` says whether the
 * search field and the key list are open, and how many rows the key list holds.
 */
export function layoutOf(model: PaneModel, columns: number, rows: number, extras: PaneExtras = NO_EXTRAS): PaneLayout {
  const tier = tierOf(columns)
  const tooShort = rows < PANE_MIN_LINES
  const roomy = !tooShort && isRoomy(columns, rows)
  if (tooShort) {
    return {
      tier, tooShort, height: rows, roomy, gaps: false, header: { branch: false, commit: false }, counters: 'in-header', justWarned: false,
      historyTitle: false, historyGap: false, notice: false, search: null, keys: 0, list: { start: 0, count: 0, more: model.rows.length, rows: 0 }, detail: 'none',
      retest: null, full: null,
    }
  }
  // A short pane gives the blank rows between its parts to the list first, never a line that says something.
  const gaps = rows >= APART_FROM
  const gap = gaps ? ROWS.gap : 0
  // Header, tabs, the list's title and the key bar, a blank row after each of the first two and one before the last.
  let available = rows - ROWS.header - gap - ROWS.tabs - gap - ROWS.historyTitle - airRows(roomy) - gap - ROWS.keyBar
  // The card goes first when it would leave the list nothing.
  const warnedRows = model.justWarned === null ? 0 : justWarnedRows(model.justWarned, roomy) + gap
  const justWarned = model.justWarned !== null && available - warnedRows >= 1
  if (justWarned) available -= warnedRows
  // The tiles only where the list keeps its rows: they go before any blank row does.
  const tilesTake = tileRows(columns, roomy) + gap
  const counters: PaneLayout['counters'] = gaps && available - tilesTake >= LIST_WITH_TILES ? 'tiles' : 'in-header'
  if (counters === 'tiles') available -= tilesTake
  // With nothing left the list's title gives its row to the one list row.
  const historyGap = roomy
  const historyTitle = available >= 1
  if (!historyTitle) available += ROWS.historyTitle
  // The search row comes before the notice: an open field must stay where it can be typed in.
  const wantsSearch: PaneLayout['search'] = extras.searching ? 'field' : model.view.query ? 'query' : null
  const search = wantsSearch !== null && available - ROWS.search >= 1 ? wantsSearch : null
  if (search !== null) available -= ROWS.search
  // A retest waiting for the marked record shows the whole call, or is not offered at all.
  const pending = model.detail?.retest
  let retest: PaneLayout['retest'] = null
  // The blank row above it stays in a short pane too: the question must not read as a row of the list.
  const retestAround = ROWS.gap + blockRows(roomy)
  if (pending?.ok === true && model.view.confirmRetest !== null && model.view.confirmRetest === model.selected) {
    const lines = retestBody(pending, textRoomOf(columns, roomy))
    retest = lines !== null && available - retestAround - lines.length >= 1 ? { lines } : 'too-small'
  }
  if (retest !== null && retest !== 'too-small') available -= retestAround + retest.lines.length
  // The notice takes its row from the list, as long as one list row is left. A retest too
  // big for the pane says so there.
  const notice = (Boolean(model.view.notice) || retest === 'too-small') && available - ROWS.notice >= 1
  if (notice) available -= ROWS.notice
  // The key list takes what it can and leaves one list row; its title alone is not worth a row.
  const keyHead = gap + blockRows(roomy)
  const keyRoom = extras.showKeys ? Math.min(keyHead + extras.keyRows, available - 1) : 0
  const keys = keyRoom > keyHead ? keyRoom : 0
  available -= keys
  let detail: PaneLayout['detail'] = 'none'
  const fullRows = model.detail === null ? 0 : fullDetailRows(model.detail, roomy)
  if (model.view.expanded && model.detail !== null) {
    if (available - fullRows >= 1) detail = 'full'
    else if (available - ROWS.compactDetail >= 1) detail = 'compact'
  }
  let taken = detail === 'full' ? fullRows : detail === 'compact' ? ROWS.compactDetail : 0
  // The full output opens under the detail: its title and as many lines as leave one list
  // row. Output that does not fit is paged, a line of its own counting the lines shown, and
  // every page takes the rows of a whole one.
  let full: PaneLayout['full'] = null
  // Its title, and in a roomy pane the blank row under that and the one below the lines.
  const fullAround = ROWS.fullTitle + 2 * airRows(roomy)
  if (model.view.showFull && detail !== 'none' && model.detail !== null) {
    const body = fullBody(model.detail, textRoomOf(columns, roomy))
    const room = available - taken - fullAround - 1
    const per = body.length <= room ? body.length : room - ROWS.fullMore
    if (per >= 1) {
      const pages = Math.ceil(body.length / per)
      const page = Math.min(pages - 1, Math.max(0, Math.trunc(extras.fullPage) || 0))
      const lines = body.slice(page * per, (page + 1) * per)
      full = { lines, first: page * per, total: body.length, page, pages, per }
      taken += fullAround + per + (pages > 1 ? ROWS.fullMore : 0)
    }
  }
  return {
    tier, tooShort, height: rows, roomy, gaps, header: { branch: tier !== 'narrow', commit: tier === 'wide' },
    counters, justWarned, historyTitle, historyGap, notice, search, keys, list: { ...windowOf(model, available - taken), rows: available - taken }, detail,
    retest, full,
  }
}
