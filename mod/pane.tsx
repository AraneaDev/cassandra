import type { PaneDetail, PaneModel, PaneRow, PaneTab, RowState } from '../src/core/pane.ts'
import { cells, fit, padTo, spaces } from './draw-text.ts'
import type { ColourSet, Tone } from './kit/colours.ts'
import { paint } from './kit/paint.ts'
import {
  clip, columns as columnsOf, footer, groups, header, MARKS, panel, roomIn, SIGNS, sizeOf, spread, STATE_TONES, table, tabs, tiles,
  type PanelRow, type Segment, type State,
} from './kit/parts.ts'
import { FULL_INDENT_CELLS, RETEST_LABEL_CELLS, blockRows, marginOf, roomyTiles, widthOf, type PaneLayout } from './layout.ts'

export { fit } from './draw-text.ts'

/** Key prefix of a row Button; the record's full hash follows, so two records sharing a displayed id never share a key. */
export const ROW_KEY_PREFIX = 'row:'
/** Key of the Forget button. */
export const KEY_FORGET = 'forget'
/** Key of the Forget all button. */
export const KEY_FORGET_ALL = 'forget-all'
/** Key of the button that confirms forgetting everything. */
export const KEY_CONFIRM = 'forget-all-confirm'
/** Key of the button that backs out of forgetting everything. */
export const KEY_CANCEL = 'forget-all-cancel'
/** Key prefix of a tab Button; the tab follows (`tab:history`). */
export const KEY_TAB_PREFIX = 'tab:'
/** Key of the Retest button. */
export const KEY_RETEST = 'retest'
/** Key of the button that runs the shown call again. */
export const KEY_RETEST_CONFIRM = 'retest-confirm'
/** Key of the button that backs out of a retest. */
export const KEY_RETEST_CANCEL = 'retest-cancel'
/** Key of the Full output button. */
export const KEY_FULL = 'full'
/** Key of the button that shows the full output's next page. */
export const KEY_NEXT_PAGE = 'next-page'
/** Key of the button that shows the full output's previous page. */
export const KEY_PREV_PAGE = 'prev-page'
/** Key of the button that dismisses the Just warned card. */
export const KEY_DISMISS = 'dismiss'
/** Key of the Search button. */
export const KEY_SEARCH = 'search'
/** Key of the button that shows the key list. */
export const KEY_HELP = 'help'
/** Key of the hidden twin whose `j` moves the marker down a row. */
export const KEY_DOWN = 'down'
/** Key of the hidden twin whose `k` moves the marker up a row. */
export const KEY_UP = 'up'
/** Key prefix of a tab's hidden twin, which carries its digit; the tab follows (`tabkey:warnings`). */
export const KEY_TABKEY_PREFIX = 'tabkey:'
/** Key prefix of the hidden twin of a key the bar had no room for; the key follows (`twin:help`). */
export const KEY_TWIN_PREFIX = 'twin:'
/** Key of the search field. */
export const KEY_SEARCH_FIELD = 'search-field'
/** Key of the button that clears the search. */
export const KEY_SEARCH_CLEAR = 'search-clear'

/** The one line a body too short for the pane shows. */
const TOO_SHORT = 'Pane too short; make the window taller.'

/** The tabs in order, with the digit that opens each. */
const TABS: ReadonlyArray<{ id: PaneTab; name: string; digit: string }> = [
  { id: 'history', name: 'History', digit: '1' },
  { id: 'warnings', name: 'Warnings', digit: '2' },
  { id: 'stale', name: 'Stale', digit: '3' },
  { id: 'denied', name: 'Denied', digit: '4' },
]

/** How a record stands: one that would warn now is wrong, a denial is worth a look, a stale one says nothing now. */
const STATE_OF: Record<RowState, State> = { warns: 'wrong', denied: 'look', stale: 'neutral' }

/** An engine element constructor, called through the JSX factory. */
type Tag = (props: Record<string, unknown>) => unknown

/** The engine's elements, resolved from `$.ui.resolve`. */
export interface Elements { Box: unknown; Text: unknown; Button: unknown; Input?: unknown }

/** How the pane is drawn: its colours, and whether it is in the terminal, where tab and enter work and every font is of equal widths. */
export interface Style {
  set: ColourSet
  isTerminal: boolean
  /** Text in a fixed width, which the terminal always has. An older Claude Code refuses it, and draws nothing over it. */
  mono: boolean
}
/** Claude Code's own colours, which are right in every theme. */
const PLAIN: Style = { set: 'claude', isTerminal: true, mono: false }

// A press does nothing here: the real actions run in `ui.press` hooks keyed by element key.
const noop = (): void => {}

/**
 * A run of text in one style, of the UI kit. `press` is the key of the Button it is. A
 * `twin` is a Button out of sight, there only for its hotkey; a `field` is a text field as
 * wide as its text.
 */
interface Seg extends Segment<string> {
  twin?: { label: string }
  field?: { value: string; placeholder: string }
}
type Cells = Seg[]
/** One drawn line: its key and its segments between the pane's margins. */
interface Line { key: string; segs: Cells }

/** Where everything stands: the pane's columns, its margin, the room between, the room for a block's text, and the setting. */
interface Frame { columns: number; margin: number; width: number; room: number; roomy: boolean }

function frameFor(columns: number, roomy: boolean): Frame {
  const width = widthOf(columns, roomy)
  return { columns, margin: marginOf(columns, roomy), width, room: roomIn(width, { roomy }), roomy }
}

const blank = (key: string): Line => ({ key, segs: [] })
const keyed = (prefix: string, rows: Cells[]): Line[] => rows.map((segs, i) => ({ key: `${prefix}-${i}`, segs }))
/** A Button out of sight: it takes no cells. */
const twin = (key: string, label: string, hotkey: string): Seg => ({ text: '', press: key, key, hotkey, twin: { label } })
/** A label padded to its column, quiet, then its value. */
const field = (label: string, labelWidth: number, value: Cells): Cells => [{ text: padTo(label, labelWidth), tone: 'quiet' }, ...value]

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`
const two = (n: number): string => String(n).padStart(2, '0')

/** Local HH:MM of an ISO time; '' when it does not parse. */
function clock(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${two(d.getHours())}:${two(d.getMinutes())}`
}

/** Local MM-DD HH:MM of an ISO time; '' when it does not parse. */
function stamp(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${two(d.getMonth() + 1)}-${two(d.getDate())} ${clock(iso)}`
}

/** The kit's block with its edge in the colour of what it says. */
function block(f: Frame, key: string, title: string, note: string | undefined, rows: Cells[], tone: Tone): Line[] {
  const lines = panel<string>({ title, ...(note === undefined ? {} : { note }), rows: rows.map((r) => ({ cells: r })) }, f.width, { roomy: f.roomy })
  return keyed(key, lines.map(([, ...rest]) => [{ text: '▎', tone, fill: 'panel' }, ...rest]))
}

/** Rows of a list, every other one striped, without the title the kit draws above them. */
const listed = (f: Frame, rows: PanelRow<string>[]): Cells[] => table<string>({ title: '', rows }, f.width, { roomy: f.roomy }).slice(-rows.length)

/** One line inside an opened row: on the block's ground, its edge that of the lit row above it. */
function opened(f: Frame, key: string, segs: Cells): Line {
  const inside = clip<string>([{ text: spaces(FULL_INDENT_CELLS) }, ...segs], f.room)
  const edge: Cells = [{ text: '▎', tone: 'accent' }, { text: f.roomy ? '  ' : ' ' }]
  const row = [...edge, ...inside, { text: spaces(f.width - sizeOf(edge) - sizeOf(inside)) }]
  return { key, segs: row.map((s) => ({ ...s, fill: 'panel' as const })) }
}

/**
 * The top line: the project, its branch and short commit where there is room, the counters
 * when the pane has no tiles, as many as fit, and how many records would warn now.
 */
function headLine(f: Frame, model: PaneModel, layout: PaneLayout): Line {
  const n = model.tabs.warnings
  const status = n > 0 ? { state: 'wrong' as const, text: `${n} would warn` } : { state: 'fine' as const, text: 'nothing would warn' }
  const about = [model.project]
  if (model.git && layout.header.branch && model.git.branch) about.push(model.git.branch)
  if (model.git && (layout.header.commit || (layout.header.branch && !model.git.branch))) about.push(model.git.head)
  // What the kit keeps for the mark, the name, the status and the gaps between them.
  const room = f.width - cells(`${MARKS.cassandra}  cassandra`) - cells(`  ${SIGNS[status.state]} ${status.text}`) - 2
  if (layout.counters === 'in-header') {
    const c = model.counters
    for (const more of [`${c.remembered} remembered`, `${c.warningsToday} today`, `${c.clearedByRetest} cleared`]) {
      if (cells([...about, more].join(' · ')) <= room) about.push(more)
    }
  }
  return { key: 'header', segs: header({ mark: MARKS.cassandra, name: 'cassandra', context: about.join(' · '), status }, f.width) }
}

/**
 * The tabs, each with its count, the open one as a chip; a narrow pane leaves the counts
 * out, then the tabs furthest from the open one. A Button with a hotkey draws `1: ` before
 * its name, so each tab's digit rides on a hidden twin just before it, and so do `j` and
 * `k`, before the first tab; the focus hook moves the ring off a twin (`twinTarget`).
 */
function tabLine(f: Frame, model: PaneModel): Line {
  const active = Math.max(0, TABS.findIndex((t) => t.id === model.view.tab))
  const items = (counted: boolean) => TABS.map((t) => ({ label: counted ? `${t.name} ${model.tabs[t.id]}` : t.name, press: `${KEY_TAB_PREFIX}${t.id}`, key: `${KEY_TAB_PREFIX}${t.id}` }))
  const whole = items(true).reduce((sum, t) => sum + cells(t.label) + 3, -1) <= f.width
  const twins = [twin(KEY_DOWN, 'Next row', 'j'), twin(KEY_UP, 'Previous row', 'k')]
  const segs: Cells = []
  const drawn = new Set<string>()
  for (const s of tabs<string>(items(whole), active, f.width) as Cells) {
    // The open tab stays a Button, so the keyboard keeps its place on it.
    const key = s.key ?? (s.fill === 'selected' ? `${KEY_TAB_PREFIX}${TABS[active]!.id}` : undefined)
    if (key === undefined) {
      segs.push(s)
      continue
    }
    const tab = TABS.find((t) => `${KEY_TAB_PREFIX}${t.id}` === key)!
    segs.push(...(drawn.size === 0 ? twins : []), twin(`${KEY_TABKEY_PREFIX}${tab.id}`, tab.name, tab.digit), { ...s, press: key, key })
    drawn.add(tab.id)
  }
  if (drawn.size === 0) segs.push(...twins)
  // A tab with no room keeps its digit, on a twin after those that are drawn.
  for (const t of TABS) if (!drawn.has(t.id)) segs.push(twin(`${KEY_TWIN_PREFIX}${KEY_TAB_PREFIX}${t.id}`, t.name, t.digit))
  return { key: 'tabs', segs }
}

/**
 * Where a focus ring headed for a hidden twin goes instead: onto the tab it sits before, or,
 * when the ring comes from that tab (a backward walk), onto the tab before it; null keeps the
 * ring where it is (backward past the first tab, or onto a bar key's twin). Undefined for any
 * element not a twin.
 */
export function twinTarget(element: string, focused: string | null): string | null | undefined {
  // A bar key's twin sits after every key the bar drew, as does that of a tab with no room: the ring stops before it.
  if (element.startsWith(KEY_TWIN_PREFIX)) return null
  const id = element === KEY_DOWN || element === KEY_UP
    ? TABS[0]!.id
    : element.startsWith(KEY_TABKEY_PREFIX) ? element.slice(KEY_TABKEY_PREFIX.length) : null
  const at = TABS.findIndex((t) => t.id === id)
  if (at < 0) return undefined
  if (focused !== `${KEY_TAB_PREFIX}${TABS[at]!.id}`) return `${KEY_TAB_PREFIX}${TABS[at]!.id}`
  const before = element === KEY_DOWN || element === KEY_UP ? undefined : TABS[at - 1]
  return before === undefined ? null : `${KEY_TAB_PREFIX}${before.id}`
}

/** The four counters as tiles. */
function counterTiles(f: Frame, model: PaneModel): Line[] {
  const c = model.counters
  return keyed('tiles', tiles([
    { label: 'warn now', figure: String(c.warnNow), remark: 'if run again', state: c.warnNow > 0 ? 'wrong' : 'fine' },
    { label: 'remembered', figure: String(c.remembered), remark: 'in this project', state: 'neutral' },
    { label: 'today', figure: String(c.warningsToday), remark: c.warningsToday === 1 ? 'warning' : 'warnings', state: c.warningsToday > 0 ? 'look' : 'neutral' },
    { label: 'cleared', figure: String(c.clearedByRetest), remark: 'by a retest', state: c.clearedByRetest > 0 ? 'fine' : 'neutral' },
  ], f.width, { roomy: roomyTiles(f.columns, f.roomy) }))
}

/** What was just warned about: what was run, what it matched, why that failed, the evidence and the fix. */
function justWarned(f: Frame, w: NonNullable<PaneModel['justWarned']>): Line[] {
  const lw = 11
  return block(f, 'warned', 'Just warned', clock(w.at), [
    field('you ran', lw, [{ text: w.display, bold: true }]),
    field('matched', lw, [{ text: `the same call, ${w.count}× before ` }, { text: `(last ${clock(w.lastSeen)})`, tone: 'quiet' }]),
    field('because', lw, [w.reason === null ? { text: '(no output captured)', tone: 'quiet' } : { text: w.reason, tone: 'wrong' }]),
    field('still bad', lw, [{ text: w.evidence }]),
    ...(w.fix ? [field('fix', lw, [{ text: w.fix, tone: 'good' }])] : []),
  ], 'look')
}

/** The least of the call's own text a row keeps before its suffix is cut with it. */
const MIN_DISPLAY = 4
/** Cells of a row before its call: the sign, and the time in its column. */
const ROW_HEAD_CELLS = 9
/** The least a row keeps for its call beside the columns at the right. */
const MIN_CALL = 16

/** The columns at the right of the list. The sign says the state too, so that one goes first. */
const listColumns = (f: Frame) => columnsOf([{ name: 'tries', width: 6 }, { name: 'state', width: 9 }], f.room - ROW_HEAD_CELLS - MIN_CALL)

/**
 * One record as a list row: its sign, its time, the call with its package suffix, then how
 * often it was tried and its state. Only the call is the Button. It gives way first, so
 * the suffix stays whole while it can.
 */
function recordCells(f: Frame, r: PaneRow): Cells {
  const cols = listColumns(f)
  const state = STATE_OF[r.state]
  const room = f.room - ROW_HEAD_CELLS - (cols.width > 0 ? cols.width + 2 : 0)
  const isWhole = room - cells(r.where) >= MIN_DISPLAY
  const call = isWhole ? fit(r.display, room - cells(r.where)) : fit(`${r.display}${r.where}`, Math.max(1, room))
  const press = `${ROW_KEY_PREFIX}${r.hash}`
  return spread<string>([
    { text: `${SIGNS[state]} `, tone: STATE_TONES[state] },
    { text: padTo(r.time, ROW_HEAD_CELLS - 2), tone: 'quiet' },
    { text: call, ...(r.state === 'stale' ? { tone: 'quiet' as const } : {}), press, key: press },
    ...(isWhole && r.where !== '' ? [{ text: r.where, tone: 'quiet' as const }] : []),
  ], cols.cells([{ text: `×${r.count}` }, { text: r.state, tone: r.state === 'stale' ? 'quiet' : STATE_TONES[state] }]) as Cells, f.room)
}

const exitCells = (d: PaneDetail): Cells => (d.exitCode === null ? [] : [{ text: `exit ${d.exitCode}`, tone: 'wrong', bold: true }, { text: '  ' }])
const reasonCell = (d: PaneDetail): Seg => (d.reason === null ? { text: '(no output captured)', tone: 'quiet' } : { text: d.reason, tone: 'wrong' })
const warnsCell = (d: PaneDetail): Seg => (d.warnsNow ? { text: 'yes', tone: 'wrong', bold: true } : { text: 'no', tone: 'good', bold: true })
const seenLast = (d: PaneDetail): string => `${stamp(d.lastSeen)} · ${plural(d.tries, 'try', 'tries')}`
const seenText = (d: PaneDetail): string => {
  const span = d.firstSeen === d.lastSeen ? stamp(d.lastSeen) : `${stamp(d.firstSeen)} → ${stamp(d.lastSeen)}`
  return `${span} · ${plural(d.tries, 'try', 'tries')}`
}

/**
 * The marked row opened in place: why it failed, whether it would warn now with the
 * evidence then and now, when it was seen, which session, the fix. Exactly the rows the
 * layout gave it, full or compact.
 */
function detailLines(f: Frame, d: PaneDetail, size: 'full' | 'compact'): Line[] {
  const lw = 19
  if (size === 'compact') {
    // The session shares the line: where both do not fit, the time it was first seen gives way.
    const session: Cells = [{ text: '  session  ', tone: 'quiet' }, { text: d.session }]
    const isWhole = lw + cells(seenText(d)) + sizeOf(session) <= f.room - FULL_INDENT_CELLS
    return [
      opened(f, 'detail-why', field('why it failed', lw, [...exitCells(d), reasonCell(d)])),
      opened(f, 'detail-warns', field('would it warn now', lw, [warnsCell(d), { text: ` · now ${d.evidenceNow}` }])),
      opened(f, 'detail-seen', field('seen', lw, [{ text: isWhole ? seenText(d) : seenLast(d) }, ...session])),
    ]
  }
  const air = (key: string): Line[] => (f.roomy ? [opened(f, key, [])] : [])
  return [
    ...air('detail-above'),
    opened(f, 'detail-why', field('why it failed', lw, exitCells(d))),
    opened(f, 'detail-reason', field('', lw, [reasonCell(d)])),
    opened(f, 'detail-warns', field('would it warn now', lw, [warnsCell(d)])),
    opened(f, 'detail-then', field('  then', lw, [{ text: d.evidenceThen }])),
    opened(f, 'detail-now', field('  now', lw, [{ text: d.evidenceNow }])),
    opened(f, 'detail-seen', field('seen', lw, [{ text: seenText(d) }])),
    opened(f, 'detail-session', field('session', lw, [{ text: d.session }])),
    ...(d.fix ? [opened(f, 'detail-fix', field('fix', lw, [{ text: d.fix, tone: 'good' }]))] : []),
    ...(d.retest.ok ? [] : [opened(f, 'detail-retest', field('retest', lw, [{ text: NO_RETEST[d.retest.why], tone: 'quiet' }]))]),
    ...air('detail-below'),
  ]
}

/** Why the marked record offers no retest, as its detail says it. */
const NO_RETEST: Record<Extract<PaneDetail['retest'], { ok: false }>['why'], string> = {
  'denied': 'not offered for a denied call',
  'no-input': 'not possible: the call\'s input was not kept',
  'too-large': 'not possible: the call\'s input was too large to keep',
  'secret': 'not possible: the call looked like it held a secret, so its input was not kept',
}

/**
 * The open detail's full output: its title, the page of its lines the layout gave it, blank
 * lines filling a shorter last page to a whole one, and, when it runs to more than one page,
 * which lines of how many show.
 */
function fullLines(f: Frame, full: NonNullable<PaneLayout['full']>): Line[] {
  const range = `lines ${full.first + 1}–${full.first + full.lines.length} of ${full.total}`
  const air = (key: string): Line[] => (f.roomy ? [opened(f, key, [])] : [])
  return [
    opened(f, 'full-title', [{ text: 'FULL OUTPUT', tone: 'second', bold: true }]),
    ...air('full-under'),
    ...Array.from({ length: full.per }, (_, i) => opened(f, `full-${i}`, [{ text: full.lines[i] ?? '' }])),
    ...(full.pages > 1 ? [opened(f, 'full-more', [{ text: range, tone: 'quiet' }])] : []),
    ...air('full-below'),
  ]
}

/** What a retest too big for the pane says in place of its confirm. */
export const RETEST_TOO_SMALL = 'Pane too small for the whole call; enlarge it.'

/** The notice the pane shows: a retest it cannot show whole, else the last action's. */
const noticeOf = (model: PaneModel, layout: PaneLayout): string | null =>
  layout.retest === 'too-small' ? RETEST_TOO_SMALL : model.view.notice

/** The list's title, with how many records it lists and the search they match, and the names of its columns. */
function listTitle(f: Frame, model: PaneModel, layout: PaneLayout): Line {
  const query = model.view.query && layout.search === null ? ` matching ${model.view.query}` : ''
  const [title] = table<string>({
    title: TABS.find((t) => t.id === model.view.tab)?.name ?? 'History',
    note: `${plural(model.rows.length, 'record', 'records')}${query}`,
    heads: model.rows.length > 0 ? listColumns(f).heads : [],
    rows: [],
  }, f.width, { roomy: f.roomy })
  return { key: 'history-title', segs: title! }
}

/**
 * The list: the layout's window onto the rows, each day group under its label with a blank
 * line between groups, the marked row lit and opened in place when expanded, and `n more ↑`
 * and `n more ↓` on its last line when records stand above and below. Never more than the
 * layout's rows: on the tightest pane the first label goes, then the more line.
 */
function listLines(f: Frame, model: PaneModel, layout: PaneLayout): Line[] {
  const { start, count, more, rows } = layout.list
  const inside = (key: string, segs: Cells): Line => ({ key, segs: [{ text: f.roomy ? '   ' : '  ' }, ...clip<string>(segs, f.room)] })
  if (model.rows.length === 0) {
    return [inside('empty', [{ text: model.total === 0 ? 'Nothing remembered in this project.' : 'Nothing in this tab.', tone: 'quiet' }])]
  }
  const shown = model.rows.slice(start, start + count)
  const cost = (labels: boolean, moreLine: boolean): number =>
    shown.reduce((n, r, i) => n + 1 + (i === 0 ? (labels ? 1 : 0) : r.group === shown[i - 1]!.group ? 0 : 2), 0) + (moreLine ? 1 : 0)
  let firstLabel = true
  let moreLine = start > 0 || more > 0
  if (cost(firstLabel, moreLine) > rows) firstLabel = false
  if (cost(firstLabel, moreLine) > rows) moreLine = false
  const open = model.view.expanded && layout.detail !== 'none' && model.detail !== null
  const out: Line[] = []
  for (const [i, group] of groupsOf(shown).entries()) {
    const name = group[0]!
    if (i > 0) out.push(blank(`gap-${name.hash}`))
    if (i > 0 || firstLabel) out.push(inside(`group-${name.hash}`, [{ text: name.group, tone: 'quiet', bold: true }]))
    const drawn = listed(f, group.map((r) => ({ cells: recordCells(f, r), selected: r.hash === model.selected })))
    group.forEach((r, at) => {
      out.push({ key: `row-${r.hash}`, segs: drawn[at]! })
      if (r.hash !== model.selected || !open) return
      out.push(...detailLines(f, model.detail!, layout.detail as 'full' | 'compact'))
      if (layout.full !== null) out.push(...fullLines(f, layout.full))
    })
  }
  if (moreLine) {
    const hidden = [...(start > 0 ? [`${start} more ↑`] : []), ...(more > 0 ? [`${more} more ↓`] : [])]
    out.push(inside('more', [{ text: hidden.join('   '), tone: 'quiet' }]))
  }
  return out
}

/** Neighbouring rows of one day together. */
function groupsOf(rows: readonly PaneRow[]): PaneRow[][] {
  const out: PaneRow[][] = []
  for (const r of rows) {
    const last = out.at(-1)
    if (last?.[0]?.group === r.group) last.push(r)
    else out.push([r])
  }
  return out
}

/** The search row under the list's title: the field, open and as wide as the row, or the query it applied. */
function searchLine(f: Frame, model: PaneModel, search: 'field' | 'query'): Line {
  const label: Cells = [{ text: f.roomy ? '   ' : '  ' }, { text: 'search  ', tone: 'quiet' }]
  const query = model.view.query
  if (search === 'query') return { key: 'search', segs: clip<string>([...label, { text: query, bold: true }], f.width) }
  return { key: 'search', segs: [...label, { text: spaces(Math.max(1, f.width - sizeOf(label))), field: { value: query, placeholder: 'part of a call, then Enter' } }] }
}

/** The key list `h` opens, in the rows the layout gave it: the rates, then the keys. */
function keyList(f: Frame, model: PaneModel, layout: PaneLayout, searchable: boolean): Line[] {
  const room = layout.keys - blockRows(f.roomy) - (layout.gaps ? 1 : 0)
  const rows = keyListRows(model, searchable).slice(0, room).map((text, i): Cells => [{ text, ...(i === 0 ? { tone: 'quiet' as const } : {}) }])
  return block(f, 'keys', 'Keys', undefined, rows, 'second')
}

/** One key in the bar: the Button it is (none for a key Claude Code handles itself), and how much it matters when the bar is short of room (lower stays). */
interface BarKey { key: string; does: string; id?: string; keep: number }

/** The keys that act here, in order. Search only where `searchable`: a surface with no text field could never submit one. */
function barKeys(model: PaneModel, layout: PaneLayout, searchable: boolean, isTerminal: boolean): BarKey[] {
  const full = layout.full
  const keys: Array<BarKey | false> = [
    isTerminal && model.selected !== null && { key: 'j k', does: 'move', keep: 6 },
    isTerminal && model.selected !== null && { key: 'enter', does: model.view.expanded ? 'close' : 'open', keep: 7 },
    model.detail?.retest.ok === true && { key: 'r', does: 'retest', id: KEY_RETEST, keep: 2 },
    model.selected !== null && { key: 'f', does: 'forget', id: KEY_FORGET, keep: 0 },
    model.total > 0 && { key: 'a', does: 'forget all', id: KEY_FORGET_ALL, keep: 1 },
    model.detail !== null && { key: 'o', does: 'full output', id: KEY_FULL, keep: full === null ? 4 : 1.2 },
    // Paging the full output, only towards a page there is.
    full !== null && full.page < full.pages - 1 && { key: 'n', does: 'next page', id: KEY_NEXT_PAGE, keep: 1.3 },
    full !== null && full.page > 0 && { key: 'p', does: 'previous page', id: KEY_PREV_PAGE, keep: 1.3 },
    layout.justWarned && { key: 'd', does: 'dismiss', id: KEY_DISMISS, keep: 3.5 },
    model.total > 0 && searchable && layout.search !== 'field' && { key: 's', does: 'search', id: KEY_SEARCH, keep: 5 },
    (Boolean(model.view.query) || layout.search === 'field') && { key: 'x', does: 'clear search', id: KEY_SEARCH_CLEAR, keep: 1.5 },
    { key: 'h', does: 'keys', id: KEY_HELP, keep: 3 },
  ]
  return keys.filter((k) => k !== false)
}

/**
 * The key bar, the pane's last row. Normally the keys that act here, the ones that matter
 * least left out when the width is short (their hotkeys kept on hidden twins). While a
 * Forget all waits for its answer, the confirm and Cancel; while a retest does, Run (only
 * under the whole call) and Cancel. A notice the layout gave no row of its own follows.
 */
function keyBar(f: Frame, model: PaneModel, layout: PaneLayout, searchable: boolean, isTerminal: boolean): Line {
  const text = noticeOf(model, layout)
  const notice: Cells = text && !layout.notice ? [{ text: '   ' }, { text, tone: 'look' }] : []
  const button = (key: string, label: string, tone: Tone): Seg => ({ text: label, tone, press: key, key })
  const answer = (key: string, yes: Cells, no: string): Line => ({
    key, segs: clip<string>([...yes, ...(yes.length > 0 ? [{ text: '   ' }] : []), button(no, 'cancel', 'accent'), ...notice], f.width),
  })
  if (model.view.confirmAll && model.total > 0) {
    return answer('confirm-row', [button(KEY_CONFIRM, `forget all ${plural(model.total, 'record', 'records')}`, 'wrong')], KEY_CANCEL)
  }
  // A retest waiting for its answer: Run only when the whole call is drawn above.
  if (layout.retest !== null) {
    return answer('retest-row', layout.retest === 'too-small' ? [] : [button(KEY_RETEST_CONFIRM, 'run it', 'look')], KEY_RETEST_CANCEL)
  }
  const keys = barKeys(model, layout, searchable, isTerminal)
  const drawn = (some: BarKey[]): Cells => footer<string>(some.map(({ key, does, id }) => ({ key, does, ...(id === undefined ? {} : { press: id }) })), Infinity)
    .map((s) => (s.press === undefined ? s : { ...s, key: s.press }))
  let kept: BarKey[] = []
  for (const k of [...keys].sort((a, b) => a.keep - b.keep)) {
    const more = keys.filter((x) => x === k || kept.includes(x))
    if (sizeOf(drawn(more)) <= f.width) kept = more
  }
  // A key left out keeps its hotkey on a hidden twin, so a narrow pane still answers it.
  const twins = keys.filter((k) => k.id !== undefined && !kept.includes(k)).map((k) => twin(`${KEY_TWIN_PREFIX}${k.id!}`, k.does, k.key))
  return { key: 'action-row', segs: [...clip<string>([...drawn(kept), ...notice], f.width), ...twins] }
}

/**
 * The rows of the key list `h` opens: the warning rates first, so they stay in reach without
 * a tile of their own, then every key and what it does. `s` only where `searchable`, as on
 * the key bar; `x` stays, since an applied search still clears.
 */
export function keyListRows(model: PaneModel, searchable = true): string[] {
  const rows = [
    model.rates ?? 'No warning raised yet, so no rates.',
    '1–4    switch tabs',
    'j k    move the marker (or the arrows)',
    'Enter  open or close the marked row',
    'r      retest the marked call (asks first)',
    'f      forget the marked record',
    'a      forget every record (asks first)',
    'o      the marked record\'s full output',
    'n p    the next or previous page of the full output',
    's      search the calls; Enter applies it',
    'x      clear the search',
    'd      dismiss what was just warned about',
    'h      show or hide this list',
  ]
  return searchable ? rows : rows.filter((r) => !r.startsWith('s '))
}

/** Neighbouring plain segments of one style joined, so a line is few Texts. */
function merged(segs: readonly Seg[]): Seg[] {
  const out: Seg[] = []
  const own = (s: Seg): boolean => s.press !== undefined || s.field !== undefined
  for (const s of segs) {
    if (s.text === '' && !own(s)) continue
    const last = out.at(-1)
    if (last === undefined || own(last) || own(s) || last.fill !== s.fill || last.tone !== s.tone || last.bold !== s.bold) out.push(s)
    else out[out.length - 1] = { ...last, text: last.text + s.text }
  }
  return out
}

/**
 * Draws the pane as an element tree, top to bottom: header, tabs, tiles, what was just
 * warned about, the list and the key bar, each in exactly the rows `layout` budgets, the
 * body filled with blank rows so the key bar is the pane's last row, every line exactly
 * `columns` cells so nothing wraps. Pure: no I/O. Buttons carry a no-op `onPress` and are
 * told apart by key. A store that cannot be read, or a body shorter than the pane's least,
 * draws one line.
 */
export function drawPane(el: Elements, model: PaneModel, columns: number, layout: PaneLayout, style: Style = PLAIN): unknown {
  const Box = el.Box as Tag
  const Text = el.Text as Tag
  const Button = el.Button as Tag
  // Mobile draws no text field: there the search shows what it holds as text, and is not offered.
  const Input = el.Input as Tag | undefined
  const props = (s: Seg): Record<string, unknown> => ({ wrap: 'truncate-end', ...(style.mono ? { mono: true } : {}), ...paint(s, style.set) })

  const one = (s: string): unknown => <Box flexDirection="column"><Text wrap="truncate-end">{fit(s, columns)}</Text></Box>
  if (model.error) return one(model.error)
  if (layout.tooShort) return one(TOO_SHORT)

  const f = frameFor(columns, layout.roomy)
  const gap = (k: string): Line[] => (layout.gaps ? [blank(k)] : [])
  const retest = layout.retest !== null && layout.retest !== 'too-small' ? layout.retest.lines : null
  const body: Line[] = [
    headLine(f, model, layout),
    ...gap('head-gap'),
    tabLine(f, model),
    ...gap('tabs-gap'),
    ...(layout.counters === 'tiles' ? [...counterTiles(f, model), ...gap('tiles-gap')] : []),
    ...(layout.justWarned && model.justWarned !== null ? [...justWarned(f, model.justWarned), ...gap('warned-gap')] : []),
    ...(layout.historyTitle ? [listTitle(f, model, layout)] : []),
    ...(layout.historyTitle && layout.historyGap ? [blank('history-under')] : []),
    ...(layout.search === null ? [] : [searchLine(f, model, layout.search)]),
    ...listLines(f, model, layout),
    ...(layout.keys > 0 ? [...gap('keys-gap'), ...keyList(f, model, layout, Input !== undefined)] : []),
    ...(retest === null ? [] : [
      blank('retest-gap'),
      ...block(f, 'retest', 'Retest', 'runs through your permission settings', retest.map((l) => field(l.label, RETEST_LABEL_CELLS, [{ text: l.text }])), 'look'),
    ]),
  ]
  const foot: Line[] = [
    ...gap('foot-gap'),
    ...(layout.notice && noticeOf(model, layout) ? [{ key: 'notice', segs: clip<string>([{ text: noticeOf(model, layout)!, tone: 'look' }], f.width) }] : []),
    keyBar(f, model, layout, Input !== undefined, style.isTerminal),
  ]
  // The key bar ends the pane: blank rows fill a shorter body, and a taller one never pushes it out.
  const room = Math.max(0, layout.height - foot.length)
  const shown = body.slice(0, room)
  const lines: Line[] = [...shown, ...Array.from({ length: room - shown.length }, (_, i) => blank(`fill-${i}`)), ...foot]

  const drawField = (s: Seg): unknown => {
    const wide = cells(s.text)
    return (
      <Box key={`${KEY_SEARCH_FIELD}-box`} width={wide} flexShrink={0} overflow="hidden">
        {Input === undefined
          ? <Text {...props(s)}>{padTo(fit(s.field!.value, wide), wide)}</Text>
          : <Input key={KEY_SEARCH_FIELD} value={s.field!.value} placeholder={s.field!.placeholder} submitLabel="search" onSubmit={noop} />}
      </Box>
    )
  }
  const drawLine = (l: Line): unknown => {
    const end = columns - f.margin - sizeOf(l.segs)
    const segs = merged([{ text: spaces(f.margin) }, ...l.segs, { text: spaces(end) }])
    return (
      <Box key={l.key} flexDirection="row" width={columns} height={1} flexShrink={0} overflow="hidden">
        {groups<string>(segs).flatMap(({ segments, press, hotkey }) => {
          const [first] = segments as Cells
          if (first?.field !== undefined) return drawField(first)
          if (press === undefined) return segments.map((s) => <Text {...props(s)}>{s.text}</Text>)
          const key = hotkey === undefined ? {} : { hotkey }
          if (first?.twin !== undefined) {
            return <Box key={`${press}-twin`} display="none"><Button key={press} plain label={first.twin.label} {...key} onPress={noop} /></Box>
          }
          return <Button key={press} plain {...key} onPress={noop}>{segments.map((s) => <Text {...props(s)}>{s.text}</Text>)}</Button>
        })}
      </Box>
    )
  }
  return (
    <Box key="cassandra-pane" flexDirection="column">
      {lines.map(drawLine)}
    </Box>
  )
}
