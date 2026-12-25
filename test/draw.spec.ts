import { beforeAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeFix } from '../src/core/fixes.ts'
import { fingerprint } from '../src/core/fingerprint.ts'
import { stateStamp } from '../src/core/freshness.ts'
import { paneModel, unreadableModel, type PaneDetail, type PaneModel, type PaneRow, type PaneView } from '../src/core/pane.ts'
import { pathsFor } from '../src/core/paths.ts'
import { upsertRecord } from '../src/core/record.ts'
import { nodeIo } from '../src/io/node.ts'
import type { Io } from '../src/core/io.ts'
import { cells, padTo } from '../mod/draw-text.ts'
import { COLOURS } from '../mod/kit/colours.ts'
import { fullDetailRows, justWarnedRows, layoutOf, PANE_MIN_LINES, ROWS } from '../mod/layout.ts'

interface Node { type: string; props: Record<string, any>; children: any[] }
const g = globalThis as any
g.h = (type: string, props: Record<string, any> | null, ...children: any[]): Node => ({ type, props: props ?? {}, children: children.flat() })
g.Fragment = 'Fragment'
const el = { Box: 'Box', Text: 'Text', Button: 'Button' }

let pane: typeof import('../mod/pane.tsx')
beforeAll(async () => {
  pane = await import('../mod/pane.tsx')
})

function walk(n: any, out: Node[] = []): Node[] {
  if (n && typeof n === 'object') {
    out.push(n)
    for (const c of n.children) walk(c, out)
  }
  return out
}
const text = (n: Node): string => n.children.map((c) => (typeof c === 'string' ? c : text(c))).join('')
/** What a line draws: a plain Button with a hotkey draws `k: ` before its label; a `display="none"` Box nothing. */
const drawnText = (n: Node): string => {
  if (n.type === 'Box' && n.props.display === 'none') return ''
  const own = n.children.map((c) => (typeof c === 'string' ? c : drawnText(c))).join('')
  return n.type === 'Button' && n.props.hotkey ? `${n.props.hotkey}: ${own}` : own
}

/** What the kit's colours are in Claude Code's own theme keys, as a pane is drawn when nothing else is known. */
const C = COLOURS.claude
/** A drawn line without the edge of its block. */
const inside = (t: string): string => t.replace('▎', '').trim()
/** Whether a drawn line stands on a ground, by the ground of its texts. */
const groundsOf = (l: Node): string[] => [...new Set(walk(l).flatMap((n) => (n.type === 'Text' && n.props.backgroundColor ? [n.props.backgroundColor as string] : [])))]

const NOW = new Date()
const iso = (minutesAgo: number): string => new Date(NOW.getTime() - minutesAgo * 60_000).toISOString()
const row = (i: number, over: Partial<PaneRow> = {}): PaneRow => ({
  hash: `${String(i).padStart(8, '0')}ffffffff`, id: String(i).padStart(8, '0'), display: `bun test case-${i}`, where: '',
  state: 'warns', count: 2, time: '12:39', group: 'Today', ...over,
})
const detail: PaneDetail = {
  exitCode: 1, reason: 'Expected: "git"  Received: "mtime"', full: 'line one\nline two', warnsNow: true,
  evidenceThen: 'HEAD 0cc107b, working tree clean', evidenceNow: 'HEAD 0cc107b, working tree clean',
  firstSeen: iso(40), lastSeen: iso(2), tries: 3, session: 'in this session', fix: 'Use bun run test instead.',
  retest: { ok: true, tool: 'Bash', input: { command: 'bun test case-0' }, cwd: '/p' },
}
function model(over: Partial<PaneModel> = {}, view: Partial<PaneView> = {}): PaneModel {
  const base = unreadableModel()
  const rows = over.rows ?? [row(0), row(1), row(2, { state: 'stale', group: 'Yesterday' }), row(3, { state: 'denied', group: 'Last week' })]
  return {
    ...base, error: null, project: 'cassandra', git: { branch: 'ci/release-please', head: '0cc107b' },
    tabs: { history: rows.length, warnings: 2, stale: 1, denied: 1 },
    counters: { warnNow: 2, remembered: rows.length, warningsToday: 3, clearedByRetest: 1 },
    rates: 'fp 4.0% · same_context 12.5%', rows, selected: rows[0]?.hash ?? null, detail: rows.length > 0 ? detail : null,
    total: rows.length, hashes: rows.map((r) => r.hash), ...over, view: { ...base.view, ...view },
  }
}
const warned = { hash: '00000000ffffffff', at: iso(1), display: 'bun test case-0', count: 3, lastSeen: iso(2), reason: 'boom', evidence: 'Repository unchanged since: HEAD 0cc107b, the same working tree clean.', fix: null }

/** The pane drawn at a size, through its own layout, as nodes and as its lines. */
function draw(m: PaneModel, columns: number, rows: number, elements: typeof el & { Input?: string } = el) {
  const layout = layoutOf(m, columns, rows)
  const root = pane.drawPane(elements, m, columns, layout) as Node
  const lines = root.children as Node[]
  return { root, all: walk(root), lines, texts: lines.map(drawnText), layout }
}
const buttons = (all: Node[]) => all.filter((n) => n.type === 'Button')
const byKey = (all: Node[], key: string) => all.find((n) => n.props.key === key)

const SIZES: Array<[number, number]> = [[40, 15], [70, 30], [120, 50]]

describe('drawPane', () => {
  test('every line is exactly the pane wide and the pane never outgrows its rows, at every size', () => {
    const many = Array.from({ length: 40 }, (_, i) => row(i, { group: ['Today', 'Yesterday', 'Monday'][Math.floor(i / 14)]!, display: `bun run test --filter case-${i} ${'x'.repeat(i * 3)}`, where: i % 5 === 0 ? ' (in packages/a)' : '' }))
    const variants = [
      model({ rows: many, hashes: many.map((r) => r.hash), total: 40 }),
      model({ rows: many, total: 40, justWarned: warned, selected: many[20]!.hash }, { expanded: true, notice: 'Could not forget the selected record.' }),
      model({ rows: many, total: 40 }, { confirmAll: true }),
    ]
    for (const m of variants) {
      for (const [columns, rows] of [...SIZES, [24, 8], [56, 22], [99, 21], [100, 22], [160, 60]] as Array<[number, number]>) {
        for (let r = PANE_MIN_LINES; r <= rows; r++) {
          const { texts } = draw(m, columns, r)
          expect(texts.length).toBe(r)
          for (const t of texts) expect(cells(t)).toBe(columns)
        }
      }
    }
  })

  test('at the four-row minimum, Just warned with an open row draws within its rows at the exact width', () => {
    const m = model({ justWarned: warned }, { expanded: true })
    for (const columns of [24, 40, 70, 120]) {
      const { texts } = draw(m, columns, PANE_MIN_LINES)
      expect(texts.length).toBeGreaterThan(0)
      expect(texts.length).toBeLessThanOrEqual(PANE_MIN_LINES)
      for (const t of texts) expect(cells(t)).toBe(columns)
    }
  })

  test('a full list fills its rows exactly', () => {
    const many = Array.from({ length: 40 }, (_, i) => row(i))
    for (const [columns, rows] of SIZES) {
      const m = model({ rows: many, total: 40, justWarned: warned }, { expanded: true })
      expect(draw(m, columns, rows).texts).toHaveLength(rows)
    }
  })

  test('narrow shows the tabs without counts and no branch; medium counts and branch; wide the commit too', () => {
    const narrow = draw(model(), 40, 15)
    expect(narrow.texts[0]).not.toContain('ci/release-please')
    expect(narrow.texts[1]).toMatch(/^ {2}History +Warnings +Stale +Denied +$/)
    const medium = draw(model(), 70, 30)
    expect(medium.texts[0]).toContain('cassandra · ci/release-please')
    expect(medium.texts[0]).not.toContain('0cc107b')
    expect(medium.texts[2]).toMatch(/History 4 +Warnings 2 +Stale 1 +Denied 1/)
    expect(draw(model(), 120, 50).texts[0]).toContain('ci/release-please · 0cc107b')
  })

  test('the header: the mark and the name, the project, and at the right how many would warn, with its sign', () => {
    const { lines, texts } = draw(model(), 70, 30)
    expect(texts[0]).toStartWith(' 警  cassandra  ')
    expect(texts[0]).toEndWith('✕ 2 would warn ')
    const status = (l: Node, t: string) => walk(l).find((n) => n.type === 'Text' && text(n).includes(t))!.props.color
    expect(status(lines[0]!, '2 would warn')).toBe(C.wrong)
    const calm = draw(model({ tabs: { history: 4, warnings: 0, stale: 4, denied: 0 } }), 70, 30)
    expect(calm.texts[0]).toContain('● nothing would warn')
    expect(status(calm.lines[0]!, 'nothing would warn')).toBe(C.good)
  })

  test('tabs are keyed Buttons, the open one a chip', () => {
    const { all, texts } = draw(model({}, { tab: 'stale' }), 120, 50)
    const tabs = buttons(all).filter((b) => String(b.props.key).startsWith(pane.KEY_TAB_PREFIX))
    expect(tabs.map((b) => b.props.key)).toEqual(['tab:history', 'tab:warnings', 'tab:stale', 'tab:denied'])
    expect(groundsOf(tabs[2]!)).toEqual([C.selected!])
    expect(groundsOf(tabs[0]!)).toEqual([])
    // The list is titled after the tab it shows.
    expect(texts.some((t) => t.trim().startsWith('STALE'))).toBe(true)
  })

  test('counters: four tiles side by side, two by two when narrow, in the header when short', () => {
    const tall = draw(model(), 120, 50).texts
    expect(tall[5]).toMatch(/▎ +WARN NOW +▎ +REMEMBERED +▎ +TODAY +▎ +CLEARED/)
    expect(tall[7]).toMatch(/▎ +2 +▎ +4 +▎ +3 +▎ +1 /)
    const narrow = draw(model(), 40, 30).texts
    expect(narrow[4]).toMatch(/WARN NOW +▎ REMEMBERED/)
    expect(narrow[7]).toMatch(/TODAY +▎ CLEARED/)
    const short = draw(model(), 120, 15).texts
    expect(short[0]).toContain('4 remembered · 3 today · 1 cleared')
    expect(short[2]).toContain('HISTORY')
  })

  test('the list has its title in capitals, how many records it holds, and the names of its columns at the right', () => {
    const { lines, texts } = draw(model(), 70, 30)
    const at = texts.findIndex((t) => t.includes('HISTORY'))
    expect(texts[at]).toMatch(/^ {3}HISTORY {2}4 records +TRIES +STATE {2}$/)
    const title = walk(lines[at]!).find((n) => n.type === 'Text' && text(n).includes('HISTORY'))!
    expect([title.props.color, title.props.bold]).toEqual([C.second, true])
  })

  test('the Just warned block says what ran, what matched, because, still bad and the fix, on an amber edge', () => {
    const w = { ...warned, fix: 'Use bun run test.' }
    for (const [columns, rows] of [[70, 30], [90, 50]] as const) {
      const { lines, texts, all, layout } = draw(model({ justWarned: w }), columns, rows)
      const at = lines.findIndex((l) => l.props.key === 'warned-0')
      const block = lines.filter((l) => String(l.props.key).startsWith('warned-') && l.props.key !== 'warned-gap')
      expect(block).toHaveLength(justWarnedRows(w, layout.roomy))
      const labels = block.map((l) => text(l).replace('▎', '').trim().split(/ {2,}/)[0]).filter((t) => t !== '')
      expect(labels).toEqual(['JUST WARNED', 'you ran', 'matched', 'because', 'still bad', 'fix'])
      expect(block.some((l) => text(l).includes('the same call, 3× before'))).toBe(true)
      for (const l of block) {
        expect(groundsOf(l)).toEqual([C.panel!])
        expect(walk(l).find((n) => n.type === 'Text' && text(n).startsWith('▎'))!.props.color).toBe(C.look)
      }
      // A blank row before it and after it.
      expect(texts[at - 1]!.trim()).toBe('')
      expect(texts[at + block.length]!.trim()).toBe('')
      const dismiss = all.find((n) => n.type === 'Button' && String(n.props.key).endsWith(pane.KEY_DISMISS))
      expect(dismiss?.props.hotkey).toBe('d')
    }
    // Without a fix note the block is a row shorter.
    expect(justWarnedRows(warned, false)).toBe(justWarnedRows(w, false) - 1)
  })

  test('day groups under bold labels, a blank line between them, the marked row lit, only the call a Button', () => {
    const { lines, texts, all } = draw(model(), 70, 30)
    const label = (name: string) => texts.findIndex((t) => t.trim() === name)
    expect(label('Today')).toBeGreaterThan(0)
    expect(texts[label('Yesterday') - 1]!.trim()).toBe('')
    expect(texts[label('Last week') - 1]!.trim()).toBe('')
    expect(walk(lines[label('Today')]!).find((n) => n.type === 'Text' && text(n).includes('Today'))!.props.bold).toBe(true)
    const rows = buttons(all).filter((b) => String(b.props.key).startsWith(pane.ROW_KEY_PREFIX))
    expect(rows.map((r) => r.props.key)).toEqual(['row:00000000ffffffff', 'row:00000001ffffffff', 'row:00000002ffffffff', 'row:00000003ffffffff'])
    expect(rows.map(text)).toEqual(['bun test case-0', 'bun test case-1', 'bun test case-2', 'bun test case-3'])
    const drawn = (i: number) => lines.find((l) => l.props.key === `row-${row(i).hash}`)!
    expect([0, 1, 2, 3].map((i) => groundsOf(drawn(i)).includes(C.selected!))).toEqual([true, false, false, false])
    expect(text(drawn(0))).toMatch(/^ ▎ ✕ 12:39 {2}bun test case-0 +×2 +warns {2}$/)
    expect(text(drawn(2))).toMatch(/● 12:39 .* ×2 +stale {2}$/)
    expect(text(drawn(3))).toMatch(/▲ 12:39 .* ×2 +denied {2}$/)
  })

  test('an expanded row opens in place: why it failed, would it warn now, seen, session and the fix', () => {
    const { texts, lines, layout } = draw(model({}, { expanded: true }), 120, 50)
    const at = lines.findIndex((l) => l.props.key === `row-${row(0).hash}`)
    const n = fullDetailRows(detail, layout.roomy)
    const block = texts.slice(at + 1, at + 1 + n)
    for (const label of ['why it failed', 'would it warn now', 'seen', 'session', 'fix']) expect(block.some((t) => t.includes(label))).toBe(true)
    expect(block[1]).toContain('exit 1')
    expect(block[2]).toContain('Expected: "git"  Received: "mtime"')
    expect(block[3]).toContain('yes')
    expect(block.some((t) => t.includes('3 tries'))).toBe(true)
    expect(lines[at + 1 + n]!.props.key).toBe(`row-${row(1).hash}`)
    for (const l of lines.slice(at + 1, at + 1 + n)) expect(groundsOf(l)).toEqual([C.panel!])
    // Compact on a shorter pane: three rows, every label still there.
    const short = draw(model({}, { expanded: true }), 70, 12)
    expect(short.layout.detail).toBe('compact')
    const c = short.lines.findIndex((l) => l.props.key === `row-${row(0).hash}`)
    const compact = short.texts.slice(c + 1, c + 1 + ROWS.compactDetail).join('\n')
    for (const label of ['why it failed', 'would it warn now', 'seen', 'session']) expect(compact).toContain(label)
    // Not expanded: no detail at all.
    expect(draw(model(), 120, 50).texts.some((t) => t.includes('why it failed'))).toBe(false)
  })

  test("a denial's detail offers no retest; a call with its input stored does", () => {
    const denied = model({ detail: { ...detail, retest: { ok: false, why: 'denied' } } }, { expanded: true })
    expect(byKey(draw(denied, 120, 50).all, pane.KEY_RETEST)).toBeUndefined()
    const ok = byKey(draw(model(), 120, 50).all, pane.KEY_RETEST)!
    expect([text(ok), ok.props.hotkey]).toEqual(['retest', 'r'])
  })

  test('the key bar: forget and forget all with f and a, on no ground, tab and enter left to Claude Code', () => {
    const { all, lines, texts } = draw(model(), 70, 30)
    const f = byKey(all, pane.KEY_FORGET)!
    const a = byKey(all, pane.KEY_FORGET_ALL)!
    expect([text(f), f.props.hotkey]).toEqual(['forget', 'f'])
    expect([text(a), a.props.hotkey]).toEqual(['forget all', 'a'])
    expect(lines.at(-1)!.props.key).toBe('action-row')
    expect(groundsOf(lines.at(-1)!)).toEqual([])
    expect(texts.at(-1)).toContain('r: retest   f: forget   a: forget all   o: full output   h: keys')
    const wide = draw(model(), 120, 50, { ...el, Input: 'Input' }).texts.at(-1)!
    expect(wide).toContain('j k: move   enter: open   r: retest   f: forget   a: forget all   o: full output   s: search   h: keys')
    // Narrow, the keys that matter least give way; forget and forget all stay.
    const narrow = draw(model(), 40, 15).texts.at(-1)!
    expect(narrow).toContain('f: forget   a: forget all')
    expect(narrow).not.toContain('search')
  })

  test('confirming Forget all swaps the keys for the exact count and Cancel', () => {
    const b = buttons(draw(model({}, { confirmAll: true }), 70, 30).all)
    const keysSeen = b.map((x) => x.props.key)
    expect(keysSeen).toContain(pane.KEY_CONFIRM)
    expect(keysSeen).not.toContain(pane.KEY_FORGET)
    expect(text(byKey(b, pane.KEY_CONFIRM)!)).toBe('forget all 4 records')
    expect(text(byKey(b, pane.KEY_CANCEL)!)).toBe('cancel')
    const one = model({ rows: [row(0)], total: 1, hashes: [row(0).hash] }, { confirmAll: true })
    expect(text(byKey(draw(one, 70, 30).all, pane.KEY_CONFIRM)!)).toBe('forget all 1 record')
  })

  test('the full output opens under the detail, windowed to the pane with a count of the rest', () => {
    const full = Array.from({ length: 60 }, (_, i) => `out ${i}`).join('\n')
    const { texts, layout } = draw(model({ detail: { ...detail, full } }, { expanded: true, showFull: true }), 70, 30)
    expect(texts).toHaveLength(30)
    expect(layout.full!.pages).toBeGreaterThan(1)
    expect(texts.some((t) => inside(t) === 'FULL OUTPUT')).toBe(true)
    expect(texts.some((t) => inside(t) === `lines 1–${layout.full!.lines.length} of 60`)).toBe(true)
    for (const t of texts) expect(cells(t)).toBe(70)
    // All of it when it fits, and no count.
    const small = draw(model({ detail: { ...detail, full: 'one\ntwo' } }, { expanded: true, showFull: true }), 70, 30)
    expect(small.layout.full).toEqual({ lines: ['one', 'two'], first: 0, total: 2, page: 0, pages: 1, per: 2 })
    expect(small.texts.some((t) => /lines \d/.test(t))).toBe(false)
  })

  describe('paging the full output', () => {
    const full = Array.from({ length: 60 }, (_, i) => `out ${i}`).join('\n')
    const paged = (fullPage: number, columns = 70, over: Partial<PaneView> = {}) => {
      const m = model({ detail: { ...detail, full } }, { expanded: true, showFull: true, ...over })
      const layout = layoutOf(m, columns, 30, { searching: false, showKeys: false, keyRows: 0, fullPage })
      const root = pane.drawPane(el, m, columns, layout) as Node
      const lines = root.children as Node[]
      return { all: walk(root), texts: lines.map(drawnText), layout }
    }
    const barKeys = (all: Node[]) => buttons(all).map((b) => String(b.props.key))

    test('the note counts the lines shown of the whole, on every page, each line the pane wide', () => {
      const { layout } = paged(0)
      const per = layout.full!.lines.length
      const last = layout.full!.pages - 1
      for (const [page, from, to] of [[0, 1, per], [1, per + 1, 2 * per], [last, last * per + 1, 60]] as const) {
        const { texts } = paged(page)
        expect(texts.some((t) => inside(t) === `lines ${from}–${to} of 60`)).toBe(true)
        expect(texts.some((t) => inside(t) === `out ${from - 1}`)).toBe(true)
        for (const t of texts) expect(cells(t)).toBe(70)
      }
    })

    test('n shows only when a next page exists, p only when a previous one does', () => {
      // Offered: drawn in the bar, or kept on a hidden twin when the bar has no room.
      const offered = (all: Node[]) => barKeys(all).map((k) => k.replace(pane.KEY_TWIN_PREFIX, ''))
      const last = paged(0).layout.full!.pages - 1
      expect(offered(paged(0).all)).toContain(pane.KEY_NEXT_PAGE)
      expect(offered(paged(0).all)).not.toContain(pane.KEY_PREV_PAGE)
      expect(offered(paged(1).all)).toEqual(expect.arrayContaining([pane.KEY_NEXT_PAGE, pane.KEY_PREV_PAGE]))
      expect(offered(paged(last).all)).toContain(pane.KEY_PREV_PAGE)
      expect(offered(paged(last).all)).not.toContain(pane.KEY_NEXT_PAGE)
      // With room for both, the bar draws them.
      const wide = paged(1, 160).texts.at(-1)!
      expect(wide).toContain('n: next page')
      expect(wide).toContain('p: previous page')
      // No paging keys while the full output is closed, or when it fits on one page.
      expect(offered(paged(0, 70, { showFull: false }).all).filter((k) => k.endsWith('-page'))).toEqual([])
      const small = model({ detail: { ...detail, full: 'one' } }, { expanded: true, showFull: true })
      expect(offered(draw(small, 70, 30).all).filter((k) => k.endsWith('-page'))).toEqual([])
    })

    test('the shorter last page is drawn as tall as the others, padded on the output ground, each line the pane wide', () => {
      const per = paged(0).layout.full!.lines.length
      const odd = Array.from({ length: 2 * per + 1 }, (_, i) => `out ${i}`).join('\n')
      const at = (fullPage: number) => {
        const m = model({ detail: { ...detail, full: odd } }, { expanded: true, showFull: true })
        const layout = layoutOf(m, 70, 30, { searching: false, showKeys: false, keyRows: 0, fullPage })
        const lines = (pane.drawPane(el, m, 70, layout) as Node).children as Node[]
        return { lines, texts: lines.map(drawnText), layout }
      }
      const first = at(0)
      const last = at(2)
      expect(last.layout.full!.lines).toHaveLength(1)
      const block = (lines: Node[]) => {
        const keys = lines.map((n) => String(n.props.key))
        return lines.slice(keys.indexOf('full-title'), keys.indexOf('full-more') + 1)
      }
      expect(block(first.lines)).toHaveLength(ROWS.fullTitle + per + ROWS.fullMore)
      expect(block(last.lines)).toHaveLength(block(first.lines).length)
      // What follows the block starts on the same row on both pages.
      expect(last.lines.map((n) => n.props.key).indexOf('full-more')).toBe(first.lines.map((n) => n.props.key).indexOf('full-more'))
      // The padding is blank and on the same ground as the output lines.
      const pads = block(last.lines).slice(2, -1)
      expect(pads).toHaveLength(per - 1)
      for (const pad of pads) {
        expect(inside(drawnText(pad))).toBe('')
        expect(groundsOf(pad)).toEqual([C.panel!])
      }
      for (const { texts } of [first, last]) {
        expect(texts).toHaveLength(30)
        for (const t of texts) expect(cells(t)).toBe(70)
      }
    })

    test('dropped for width, the paging keys keep their hotkeys on hidden twins', () => {
      const { all, texts } = paged(1, 24)
      for (const t of texts) expect(cells(t)).toBe(24)
      const next = byKey(all, `${pane.KEY_TWIN_PREFIX}${pane.KEY_NEXT_PAGE}`)
      const prev = byKey(all, `${pane.KEY_TWIN_PREFIX}${pane.KEY_PREV_PAGE}`)
      expect(next?.props.hotkey).toBe('n')
      expect(prev?.props.hotkey).toBe('p')
    })
  })

  test('a pending retest for the marked row draws its whole call above Run and Cancel', () => {
    const { all, texts, layout } = draw(model({}, { confirmRetest: row(0).hash }), 70, 30)
    expect(layout.retest).not.toBeNull()
    expect(layout.retest).not.toBe('too-small')
    expect(texts.some((t) => t.includes('RETEST'))).toBe(true)
    expect(byKey(all, pane.KEY_RETEST_CONFIRM)).toBeDefined()
    expect(byKey(all, pane.KEY_RETEST_CANCEL)).toBeDefined()
    expect(byKey(all, 'retest-row')).toBeDefined()
    for (const t of texts) expect(cells(t)).toBe(70)
  })

  test('a pending retest for another row than the marked one draws nothing', () => {
    const { all, layout } = draw(model({}, { confirmRetest: 'not-the-marked-row' }), 70, 30)
    expect(layout.retest).toBeNull()
    expect(byKey(all, pane.KEY_RETEST_CONFIRM)).toBeUndefined()
    expect(byKey(all, 'action-row')).toBeDefined()
  })

  test('a notice gets its own row above the key bar, whole at 40 columns, and the pane stays its height', () => {
    const notice = 'Could not forget the selected record.'
    const many = Array.from({ length: 20 }, (_, i) => row(i))
    const { texts, lines } = draw(model({ rows: many, total: 20 }, { notice }), 40, 15)
    expect(texts).toHaveLength(15)
    expect(texts.at(-2)).toBe(` ${notice} `.padEnd(40))
    expect(texts.at(-2)).toContain(notice)
    expect(lines.at(-2)!.props.key).toBe('notice')
    expect(texts.at(-1)).not.toContain('Could not')
    for (const t of texts) expect(cells(t)).toBe(40)
    // Where the layout has no row for it, it follows the keys in the bar.
    const least = draw(model({}, { notice: 'Forgot 1.' }), 120, PANE_MIN_LINES)
    expect(least.layout.notice).toBe(false)
    expect(least.texts.at(-1)).toContain('h: keys   Forgot 1.')
  })

  test('records above the window are counted too, so a scrolled list never looks whole', () => {
    const many = Array.from({ length: 40 }, (_, i) => row(i))
    const at = (i: number, rows = 30) => draw(model({ rows: many, total: 40, selected: many[i]!.hash }), 70, rows)
    const middle = at(20)
    expect(middle.layout.list.start).toBeGreaterThan(0)
    expect(middle.layout.list.more).toBeGreaterThan(0)
    expect(middle.texts.some((t) => t.trim() === `${middle.layout.list.start} more ↑   ${middle.layout.list.more} more ↓`)).toBe(true)
    // Scrolled to its end: only what stands above is left to count.
    const end = at(39)
    expect(end.layout.list.more).toBe(0)
    expect(end.texts.some((t) => t.trim() === `${end.layout.list.start} more ↑`)).toBe(true)
    // At the top there is nothing above.
    expect(at(0).texts.some((t) => t.includes('↑'))).toBe(false)
    // The line takes its row from the list, and the marked record stays in the window.
    for (const drawn of [middle, end]) expect(drawn.texts.some((t) => t.includes(`bun test case-${drawn === middle ? 20 : 39} `))).toBe(true)
  })

  test('the values of a compact detail share one column', () => {
    const { texts, layout } = draw(model({}, { expanded: true }), 120, 12)
    expect(layout.detail).toBe('compact')
    const starts = [['why it failed', 'exit 1'], ['would it warn now', 'yes'], ['seen', /\d\d-\d\d \d\d:\d\d/]].map(([label, value]) => {
      const line = texts.find((t) => t.includes(label as string))!
      return line.search(value as string | RegExp) - line.indexOf(label as string)
    })
    expect(new Set(starts)).toEqual(new Set([19]))
  })

  test('more records below the window end the list with n more ↓; the tightest pane drops it, then the label and the title', () => {
    const many = Array.from({ length: 20 }, (_, i) => row(i))
    const m = model({ rows: many, total: 20 })
    const tall = draw(m, 70, 15)
    expect(tall.texts.at(-2)).toMatch(/^ {3}\d+ more ↓ +$/)
    expect(tall.texts.at(-2)).toContain(`${tall.layout.list.more} more ↓`)
    const least = draw(m, 70, PANE_MIN_LINES).texts
    expect(least).toHaveLength(PANE_MIN_LINES)
    expect(least.some((t) => t.includes('more ↓') || t.includes('HISTORY') || t.trim() === 'Today')).toBe(false)
    const five = draw(m, 70, PANE_MIN_LINES + 1).texts
    expect(five.some((t) => t.includes('HISTORY'))).toBe(true)
    expect(five.some((t) => t.includes('more ↓') || t.trim() === 'Today')).toBe(false)
  })

  test('the package suffix stays and the call gives way; nothing is wider than the pane', () => {
    const r = row(0, { display: 'bun run test --coverage --watch', where: ' (in packages/a)' })
    const m = model({ rows: [r], total: 1 })
    const narrow = text(byKey(draw(m, 56, 15).all, 'row:00000000ffffffff')!)
    expect(narrow).toMatch(/^bun.*…$/)
    expect(draw(m, 56, 15).texts.some((t) => t.includes(`${narrow} (in packages/a)`))).toBe(true)
    expect(draw(m, 120, 50).texts.some((t) => t.includes('bun run test --coverage --watch (in packages/a)'))).toBe(true)
    for (const columns of [24, 12]) for (const t of draw(m, columns, 15).texts) expect(cells(t)).toBe(columns)
  })

  test('empty, the error line, and the too-short line', () => {
    const empty = model({ rows: [], total: 0, hashes: [], selected: null, detail: null })
    const drawn = draw(empty, 70, 30)
    expect(drawn.texts.some((t) => t.trim() === 'Nothing remembered in this project.')).toBe(true)
    expect(byKey(drawn.all, pane.KEY_FORGET)).toBeUndefined()
    expect(byKey(drawn.all, pane.KEY_FORGET_ALL)).toBeUndefined()
    const err = draw(unreadableModel(), 70, 30)
    expect(err.all.filter((n) => n.type === 'Text').map(text)).toEqual(["Cassandra could not read this project's store."])
    expect(buttons(err.all)).toEqual([])
    for (let r = 1; r < PANE_MIN_LINES; r++) {
      const short = draw(model(), 70, r)
      expect(short.all.filter((n) => n.type === 'Text').map(text)).toEqual(['Pane too short; make the window taller.'])
      expect(buttons(short.all)).toEqual([])
    }
    expect(draw(model(), 10, 3).all.filter((n) => n.type === 'Text').map(text)[0]).toBe('Pane too …')
  })

  test('every Button has onPress; only Box, Text and Button; Text holds strings; no prop is undefined', () => {
    const all = draw(model({ justWarned: warned }, { expanded: true, notice: 'n' }), 120, 50).all
    for (const b of buttons(all)) {
      expect(typeof b.props.onPress).toBe('function')
      expect(b.props.onPress()).toBeUndefined()
    }
    for (const n of all) {
      expect(['Box', 'Text', 'Button']).toContain(n.type)
      for (const v of Object.values(n.props)) expect(v).not.toBeUndefined()
    }
    for (const t of all.filter((n) => n.type === 'Text')) for (const c of t.children) expect(typeof c).toBe('string')
    const colours = new Set(all.flatMap((n) => [n.props.color, n.props.backgroundColor]).filter((c) => c !== undefined))
    const theme = new Set(Object.values(C))
    for (const c of colours) expect(theme.has(c)).toBe(true)
  })
})

describe('search, the key list and the hidden twins', () => {
  const withInput = { ...el, Input: 'Input' }
  const drawWith = (m: PaneModel, columns: number, rows: number, extras: { searching?: boolean; showKeys?: boolean }) => {
    const layout = layoutOf(m, columns, rows, { searching: extras.searching ?? false, showKeys: extras.showKeys ?? false, keyRows: pane.keyListRows(m).length, fullPage: 0 })
    const root = pane.drawPane(withInput, m, columns, layout) as Node
    const lines = root.children as Node[]
    return { all: walk(root), lines, texts: lines.map(drawnText), layout }
  }

  test('the open search field takes the row under the list title, as wide as the row allows, at every width', () => {
    for (const columns of [40, 70, 120]) {
      const { all, lines, texts, layout } = drawWith(model({}, { query: 'bun' }), columns, 30, { searching: true })
      expect(layout.search).toBe('field')
      // The Input draws no text of its own here: it fills the Box sized for it.
      const box = byKey(all, `${pane.KEY_SEARCH_FIELD}-box`)!
      lines.forEach((l, i) => expect(cells(texts[i]!) + (walk(l).includes(box) ? box.props.width : 0)).toBe(columns))
      const field = byKey(all, pane.KEY_SEARCH_FIELD)!
      expect(field.type).toBe('Input')
      expect(field.props.value).toBe('bun')
      expect(typeof field.props.onSubmit).toBe('function')
      expect(field.props.onSubmit()).toBeUndefined()
      const at = lines.findIndex((l) => l.props.key === 'search')
      expect(lines[at - 1]!.props.key).toBe('history-title')
      const clear = byKey(all, pane.KEY_SEARCH_CLEAR) ?? byKey(all, `${pane.KEY_TWIN_PREFIX}${pane.KEY_SEARCH_CLEAR}`)
      expect(clear?.props.hotkey).toBe('x')
    }
  })

  test('an applied search shows its query, and x clears it; a pane too short has no row for it', () => {
    const { texts } = drawWith(model({}, { query: 'bun test' }), 80, 30, {})
    expect(texts.find((t) => t.includes('search'))).toContain('bun test')
    expect(texts.at(-1)).toContain('x: clear search')
    expect(drawWith(model({}, { query: 'bun' }), 80, 5, {}).layout.search).toBeNull()
  })

  test('a surface with no Input offers no Search, not even on a hidden twin; an applied query still shows and x clears it', () => {
    const keysOf = (elements: typeof el, m: PaneModel, columns: number, rows: number) =>
      buttons(walk(pane.drawPane(elements, m, columns, layoutOf(m, columns, rows)) as Node)).map((b) => String(b.props.key))
    for (const columns of [40, 120]) {
      expect(keysOf(withInput, model(), columns, 30).some((k) => k === pane.KEY_SEARCH || k === `${pane.KEY_TWIN_PREFIX}${pane.KEY_SEARCH}`)).toBe(true)
      const without = keysOf(el, model(), columns, 30)
      expect(without).not.toContain(pane.KEY_SEARCH)
      expect(without).not.toContain(`${pane.KEY_TWIN_PREFIX}${pane.KEY_SEARCH}`)
    }
    // An applied query: on its own row with Clear, or, too short for that row, on the bar.
    const shown = drawWith(model({}, { query: 'bun' }), 80, 30, {})
    expect(shown.texts.find((t) => t.includes('search'))).toContain('bun')
    for (const rows of [30, 5]) {
      const keys = keysOf(el, model({}, { query: 'bun' }), 80, rows)
      expect(keys.some((k) => k === pane.KEY_SEARCH_CLEAR || k === `${pane.KEY_TWIN_PREFIX}${pane.KEY_SEARCH_CLEAR}`)).toBe(true)
      expect(keys).not.toContain(pane.KEY_SEARCH)
    }
  })

  test('the key list opens under the list, rates first, and never pushes the pane past its rows', () => {
    for (const [columns, rows] of [[40, 15], [80, 30], [120, 50]] as const) {
      const { lines, texts, layout } = drawWith(model(), columns, rows, { showKeys: true })
      expect(texts.length).toBe(rows)
      for (const t of texts) expect(cells(t)).toBe(columns)
      const title = texts.findIndex((t) => t.includes('KEYS'))
      expect(texts[title + (layout.roomy ? 2 : 1)]).toContain('fp 4.0%')
      expect(lines.filter((l) => String(l.props.key).startsWith('keys-'))).toHaveLength(layout.keys)
    }
  })

  test('the tabs carry j, k and each digit on hidden twins; a key the bar has no room for keeps its hotkey on one', () => {
    const { all, texts } = drawWith(model(), 40, 30, {})
    const twins = all.filter((n) => n.type === 'Box' && n.props.display === 'none').map((n) => n.children[0] as Node)
    const hot = Object.fromEntries(twins.map((b) => [b.props.key, b.props.hotkey]))
    expect(hot).toMatchObject({ down: 'j', up: 'k', 'tabkey:history': '1', 'tabkey:warnings': '2', 'tabkey:stale': '3', 'tabkey:denied': '4' })
    expect(Object.keys(hot).filter((k) => k.startsWith(pane.KEY_TWIN_PREFIX)).length).toBeGreaterThan(0)
    for (const t of twins) expect(typeof t.props.label).toBe('string')
    for (const t of texts) expect(cells(t)).toBe(40)
  })

  test('twinTarget sends the ring to the tab after a twin, back to the tab before, or nowhere', () => {
    expect(pane.twinTarget('down', null)).toBe('tab:history')
    expect(pane.twinTarget('up', 'tab:history')).toBeNull()
    expect(pane.twinTarget('tabkey:stale', 'tab:warnings')).toBe('tab:stale')
    expect(pane.twinTarget('tabkey:stale', 'tab:stale')).toBe('tab:warnings')
    expect(pane.twinTarget('tabkey:history', 'tab:history')).toBeNull()
    expect(pane.twinTarget('twin:help', null)).toBeNull()
    expect(pane.twinTarget('tab:stale', null)).toBeUndefined()
    expect(pane.twinTarget('tabkey:nope', null)).toBeUndefined()
  })
})

describe('keyListRows', () => {
  test('the warning rates come first, then the keys', () => {
    const rows = pane.keyListRows(model())
    expect(rows[0]).toBe('fp 4.0% · same_context 12.5%')
    expect(rows.slice(1).some((r) => r.startsWith('r ') && r.includes('retest'))).toBe(true)
    expect(rows.slice(1).some((r) => r.startsWith('h '))).toBe(true)
    expect(pane.keyListRows(model({ rates: null }))[0]).toBe('No warning raised yet, so no rates.')
  })

  test('where no text field can be drawn, search is left out and clearing one stays', () => {
    const rows = pane.keyListRows(model(), false)
    expect(rows.some((r) => r.startsWith('s '))).toBe(false)
    expect(rows.some((r) => r.startsWith('x '))).toBe(true)
    expect(rows).toHaveLength(pane.keyListRows(model()).length - 1)
    expect(pane.keyListRows(model(), true).some((r) => r.startsWith('s '))).toBe(true)
  })

  test('the open key list of a surface with no Input names no search key and still fills its rows', () => {
    const m = model()
    const rows = 30
    const layout = layoutOf(m, 80, rows, { searching: false, showKeys: true, keyRows: pane.keyListRows(m, false).length, fullPage: 0 })
    const lines = (pane.drawPane(el, m, 80, layout) as Node).children as Node[]
    const texts = lines.map(drawnText)
    expect(texts.some((t) => t.includes('search the calls'))).toBe(false)
    expect(texts.some((t) => t.includes('clear the search'))).toBe(true)
    expect(lines.filter((l) => String(l.props.key).startsWith('keys-'))).toHaveLength(layout.keys)
  })
})

describe('fit', () => {
  test('cuts with … and is never wider than the width', () => {
    expect(pane.fit('hello world', 20)).toBe('hello world')
    expect(pane.fit('hello world', 8)).toBe('hello w…')
    expect(pane.fit('hello', 1)).toBe('…')
    expect(pane.fit('hello', 0)).toBe('')
    expect(pane.fit('hello', -3)).toBe('')
    for (const s of ['日本語のテキスト', 'a👍b👍c', 'é́ combining', 'plain']) {
      for (let w = 0; w <= 12; w++) expect(cells(pane.fit(s, w))).toBeLessThanOrEqual(w)
    }
    expect(pane.fit('日本語', 4)).toBe('日…')
  })
})

describe('cells', () => {
  test('a text-presentation symbol is 1 cell, 2 with U+FE0F, and an emoji-presentation one stays 2', () => {
    for (const c of ['⚠', '✔', '©', '™', '↔', '▶', '☺']) {
      expect(cells(c)).toBe(1)
      expect(cells(`${c}\uFE0F`)).toBe(2)
    }
    for (const c of ['✅', '👍', '🚀', '❌']) expect(cells(c)).toBe(2)
    expect(cells('a⚠b')).toBe(3)
    expect(cells('a⚠\uFE0Fb')).toBe(4)
  })

  test('fit and padTo give rows with symbols exactly the width', () => {
    for (const s of ['⚠ warned', '⚠\uFE0F warned', '✔ ok ✅', '© ™ ↔ ▶ ☺']) {
      for (let w = 4; w <= 14; w++) {
        expect(cells(padTo(s, w))).toBe(w)
        expect(cells(pane.fit(s, w))).toBeLessThanOrEqual(w)
      }
    }
  })
})

describe('redraw cost', () => {
  test('one full redraw of a store of 1,000 records stays well under the bound', async () => {
    // A real store on disk: the in-memory double lists a directory by scanning every file,
    // which no real filesystem does.
    const tmp = mkdtempSync(join(tmpdir(), 'cass-redraw-'))
    const cwd = join(tmp, 'proj')
    mkdirSync(cwd)
    writeFileSync(join(cwd, 'a.txt'), 'one')
    let now = ''
    const io: Io = { ...nodeIo, env: async (name) => (name === 'CASSANDRA_HOME' ? join(tmp, 'home') : nodeIo.env(name)), now: () => now }
    try {
      const paths = await pathsFor(io, cwd)
      const stamp = await stateStamp(io, cwd)
      const hashes: string[] = []
      for (let i = 0; i < 1000; i++) {
        const hash = (await fingerprint(io, 'Bash', { command: `false ${i}` }))!
        now = new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString()
        await upsertRecord(io, paths, hash, {
          tool: 'Bash', display: `false ${i}`, kind: 'failure', stateStamp: stamp.value, stateKind: stamp.kind as 'mtime',
          sessionId: 's1', compactions: 0, errorExcerpt: 'Exit code 1',
        })
        hashes.push(hash)
      }
      await writeFix(io, paths, hashes[997]!, { kind: 'elsewhere', at: '2026-10-09T00:00:00Z', files: [], more: 0 } as never)
      // Moving between rows: each redraw selects another row.
      const redraw = async (selected: string) => {
        const m = await paneModel(io, cwd, { ...unreadableModel().view, selected }, 's1')
        const layout = layoutOf(m, 100, 40)
        return { layout, all: walk(pane.drawPane(el, m, 100, layout)) }
      }
      await redraw(hashes[999]!)
      const runs: number[] = []
      for (const h of hashes.slice(-5)) {
        const t0 = performance.now()
        const { layout, all } = await redraw(h)
        runs.push(performance.now() - t0)
        const rows = all.filter((n) => n.type === 'Button' && String(n.props.key).startsWith('row:'))
        expect(rows).toHaveLength(layout.list.count)
        const marked = rows.find((n) => walk(n).some((t) => t.props.backgroundColor === 'userMessageBackground'))
        expect(marked?.props.key).toBe(`row:${h}`)
      }
      const ms = Math.max(...runs)
      expect(ms).toBeLessThan(2000)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }, 60_000)
})

describe('spacing and narrow tiles', () => {
  test('an open detail is followed by exactly one blank row before the next day group', () => {
    const m = model({ selected: row(1).hash }, { expanded: true })
    const { texts, lines, layout } = draw(m, 120, 50)
    const end = lines.findIndex((l) => l.props.key === `row-${row(1).hash}`) + 1 + fullDetailRows(detail, layout.roomy)
    expect(lines[end - 1]!.props.key).toBe('detail-below')
    expect(texts[end - 2]).toContain('fix')
    expect(texts[end]!.trim()).toBe('')
    expect(groundsOf(lines[end]!)).toEqual([])
    expect(texts[end + 1]!.trim()).toBe('Yesterday')
  })

  test('the retest confirm has a blank row above its title, and the pane keeps to its rows', () => {
    for (const rows of [16, 30]) {
      const { texts, layout } = draw(model({}, { confirmRetest: row(0).hash }), 70, rows)
      expect(layout.retest).not.toBe('too-small')
      const title = texts.findIndex((t) => t.includes('RETEST'))
      expect(title).toBeGreaterThan(0)
      expect(texts[title - 1]!.trim()).toBe('')
      expect(texts.length).toBeLessThanOrEqual(rows)
    }
  })

  test('at 40 to 63 columns the four counters stand two by two, every figure and label whole', () => {
    for (let columns = 40; columns <= 63; columns++) {
      const counters = { warnNow: 12, remembered: 1000, warningsToday: 123, clearedByRetest: 45 }
      const { texts, layout } = draw(model({ counters }), columns, 30)
      expect(layout.counters).toBe('tiles')
      const block = texts.slice(4, 9).join('\n')
      for (const t of ['WARN NOW', 'REMEMBERED', 'TODAY', 'CLEARED', '12', '1000', '123', '45']) expect(block).toContain(t)
      expect(block).not.toContain('…')
    }
  })
})

test('an open detail draws exactly fullDetailRows lines, with its fix and retest lines, in every combination', () => {
  const openedFor = (d: PaneDetail) => {
    const { texts, lines, layout } = draw(model({ detail: d }, { expanded: true }), 120, 50)
    return { roomy: layout.roomy, block: texts.filter((_, i) => String(lines[i]!.props.key).startsWith('detail-')) }
  }
  for (const fix of [null, 'Use bun run test instead.']) {
    for (const retest of [detail.retest, { ok: false, why: 'denied' } as const]) {
      const d: PaneDetail = { ...detail, fix, retest }
      const { block, roomy } = openedFor(d)
      expect(block).toHaveLength(fullDetailRows(d, roomy))
      expect(block.some((t) => t.includes('Use bun run test instead.'))).toBe(fix !== null)
      expect(block.some((t) => t.includes('not offered for a denied call'))).toBe(!retest.ok)
      // Air above and below its lines, none between them.
      expect(block.slice(1, -1).every((t) => inside(t) !== '')).toBe(true)
    }
  }
})

describe('the design: the blocks, the tiles, the footer and the ground', () => {
  const showing = (columns: number, rows: number, extras: Partial<{ showKeys: boolean }> = {}, over: Partial<PaneModel> = {}, view: Partial<PaneView> = {}) => {
    const m = model(over, view)
    const layout = layoutOf(m, columns, rows, { searching: false, showKeys: extras.showKeys ?? false, keyRows: pane.keyListRows(m, false).length, fullPage: 0 })
    const lines = (pane.drawPane(el, m, columns, layout) as Node).children as Node[]
    return { lines, keys: lines.map((l) => String(l.props.key)), texts: lines.map(drawnText), layout }
  }

  test('roomy, every title has one blank row under it; tight, none', () => {
    for (const [columns, rows] of [[40, 40], [70, 31], [70, 60], [120, 60]] as const) {
      const isRoomy = columns >= 60 && rows >= 32
      const drawnPanes = [
        showing(columns, rows, {}, { justWarned: warned, detail: { ...detail, full: 'one\ntwo' } }, { expanded: true, showFull: true }),
        showing(columns, rows, {}, {}, { confirmRetest: row(0).hash }),
        showing(columns, rows, { showKeys: true }),
      ]
      for (const title of ['JUST WARNED', 'HISTORY', 'FULL OUTPUT', 'RETEST', 'KEYS']) {
        const drawn = drawnPanes.find((c) => c.texts.some((t) => inside(t).startsWith(title)))!
        const at = drawn.texts.findIndex((t) => inside(t).startsWith(title))
        expect([title, drawn.layout.roomy, inside(drawn.texts[at + 1]!) === '']).toEqual([title, isRoomy, isRoomy])
        expect(inside(drawn.texts[at + (isRoomy ? 2 : 1)]!)).not.toBe('')
      }
    }
  })

  test('a blank row stands before each part, in a tight pane of 22 rows too', () => {
    for (const [columns, rows] of [[70, 50], [70, 24], [40, 30]] as const) {
      const { keys, texts } = showing(columns, rows, {}, { justWarned: warned })
      for (const first of ['tabs', 'warned-0', 'history-title', 'action-row']) expect(texts[keys.indexOf(first) - 1]!.trim()).toBe('')
      if (keys.includes('tiles-0')) expect(texts[keys.indexOf('tiles-0') - 1]!.trim()).toBe('')
    }
  })

  test('the tiles give way before a blank row does, when the list would keep too little', () => {
    const low = showing(70, 22, {}, { justWarned: { ...warned, fix: 'Use bun run test.' } })
    expect([low.layout.counters, low.layout.gaps]).toEqual(['in-header', true])
    expect(low.keys).not.toContain('tiles-0')
    expect(low.texts[low.keys.indexOf('history-title') - 1]!.trim()).toBe('')
  })

  test('the tiles say how each counter stands: red for what would warn now, amber for today, mint for cleared', () => {
    const edges = (l: Node) => walk(l).filter((n) => n.type === 'Text' && text(n).startsWith('▎')).map((n) => n.props.color)
    const { lines, keys } = showing(120, 50)
    expect(keys.filter((k) => /^tiles-\d$/.test(k))).toHaveLength(6)
    expect(edges(lines[keys.indexOf('tiles-0')]!)).toEqual([C.wrong, C.second, C.look, C.good])
    const none = showing(120, 50, {}, { counters: { warnNow: 0, remembered: 0, warningsToday: 0, clearedByRetest: 0 } })
    expect(edges(none.lines[none.keys.indexOf('tiles-0')]!)).toEqual([C.good, C.second, C.second, C.second])
  })

  test('the header is the first row and the tabs stand a blank row below it; a short pane keeps them right under', () => {
    for (const columns of [40, 70, 120]) {
      const { texts } = showing(columns, 40)
      expect(texts[0]).toContain('would warn')
      expect(texts[1]!.trim()).toBe('')
      expect(texts[2]).toContain('History')
      expect(texts[3]!.trim()).toBe('')
    }
    expect(showing(70, 15).texts[1]).toContain('History 4')
  })

  test('the key bar ends the pane at every height, filled with blank rows over a short list', () => {
    const many = Array.from({ length: 40 }, (_, i) => row(i))
    for (const m of [model(), model({ rows: [], total: 0, hashes: [], selected: null, detail: null }), model({ rows: many, total: 40 })]) {
      for (const columns of [40, 70, 120]) {
        for (const rows of [PANE_MIN_LINES, 5, 8, 15, 21, 22, 30, 50, 60]) {
          const { lines, texts } = showing(columns, rows, {}, m)
          expect(texts).toHaveLength(rows)
          expect(lines.at(-1)!.props.key).toBe('action-row')
          for (const t of texts) expect(cells(t)).toBe(columns)
        }
      }
    }
    // The fill sits above the bar, blank and on no ground.
    const { lines, keys } = showing(70, 40)
    const fill = lines.filter((l, i) => keys[i]!.startsWith('fill-'))
    expect(fill.length).toBeGreaterThan(0)
    expect(keys.lastIndexOf(keys.filter((k) => k.startsWith('fill-')).at(-1)!)).toBe(lines.length - 3)
    for (const l of fill) expect(groundsOf(l)).toEqual([])
  })

  test('the pane lies on the terminal\'s own ground: only the blocks, the marked row and the open tab paint one', () => {
    const { lines, keys } = showing(120, 50, {}, { justWarned: warned }, { expanded: true })
    for (const [i, l] of lines.entries()) {
      const paints = /^(tiles-\d|warned-\d|detail-|tabs$)/.test(keys[i]!) || keys[i] === `row-${row(0).hash}`
      expect([keys[i], groundsOf(l).length > 0]).toEqual([keys[i], paints])
      for (const n of walk(l)) if (n.type === 'Box') expect(n.props.backgroundColor).toBeUndefined()
    }
    const root = pane.drawPane(el, model(), 70, layoutOf(model(), 70, 30)) as Node
    expect(root.props.backgroundColor).toBeUndefined()
  })

  test('the brand colours are drawn where they are asked for, and equal widths are asked for only outside the terminal', () => {
    const m = model()
    const texts = (set: 'dark' | 'light', isTerminal: boolean) =>
      walk(pane.drawPane(el, m, 120, layoutOf(m, 120, 50), { set, isTerminal, mono: !isTerminal })).filter((n) => n.type === 'Text')
    for (const set of ['dark', 'light'] as const) {
      const colours = new Set<unknown>(Object.values(COLOURS[set]))
      for (const n of texts(set, true)) {
        if (text(n).trim() !== '') expect(colours.has(n.props.color)).toBe(true)
        expect(n.props.mono).toBeUndefined()
      }
      expect(texts(set, false).every((n) => n.props.mono === true)).toBe(true)
    }
  })

  test('text stands three cells inside the margin of a roomy pane, two inside that of a tight one', () => {
    for (const [columns, rows, lead] of [[40, 40, 3], [70, 30, 3], [70, 50, 5], [120, 50, 5]] as const) {
      const { keys, texts } = showing(columns, rows, {}, { justWarned: warned })
      const indent = (k: string) => texts[keys.indexOf(k)]!.replace('▎', ' ').match(/^ */)![0].length
      for (const k of ['history-title', `group-${row(0).hash}`, `row-${row(0).hash}`]) expect([columns, rows, k, indent(k)]).toEqual([columns, rows, k, lead])
    }
  })
})
