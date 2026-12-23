// Public, fictional data. This module has no dependency on the builder UI.
import { build, readBatch, estimate } from './press.js'

const sampleQuestion = 'Why does the ferry board miss the last departure? Check the schedule and its tests.'
const schedule = `// Find the next ferry departing at or after now.
// Times are minutes after local midnight.
export function nextFerry(schedule, now) {
  const index = schedule.findIndex(time => time > now)
  if (index < 0) return null
  return schedule[index]
}

export function boardRow(schedule, now) {
  const time = nextFerry(schedule, now)
  return time === null ? 'Service ended' : time - now + ' min'
}`
const examples = [
  ['schedule.js', schedule],
  ['schedule.test.js', `import { strict as assert } from 'node:assert'
import { nextFerry, boardRow } from './schedule.js'

const sailings = [480, 570, 660, 750, 840, 930]
assert.equal(nextFerry(sailings, 470), 480)
assert.equal(nextFerry(sailings, 929), 930)
assert.equal(boardRow(sailings, 930), '0 min')
assert.equal(boardRow(sailings, 931), 'Service ended')`],
  ['theme.css', `/* Contrast and type for the terminal display */
:root {
  color-scheme: dark;
  --panel: #01353a;
  --paper: #fffdf0;
  --highlight: #ff795c;
}
body {
  margin: 0;
  font-family: system-ui, sans-serif;
  color: var(--paper);
  background: var(--panel);
}
main {
  display: grid;
  place-items: center;
  min-height: 100vh;
  font-variant-numeric: tabular-nums;
}
@media (prefers-reduced-motion: reduce) {
  main * { animation: none }
}`],
  ['old-schedule.js', schedule],
  ['departures.json', JSON.stringify(Array.from({length: 8}, (_, day) => ({
    day: day + 1, route: 'Harbour Loop', sailings: [480, 570, 660, 750, 840, 930]
  })), null, 2)]
]

export const ferry = {
  id: 'ferry',
  title: 'Harbour Loop ferry',
  question: sampleQuestion,
  files: examples,
  focus: ['schedule.js', 'schedule.test.js']
}

const marketCode = `// Group night market listings by the day in St. John's.
export function marketDay(startsAt) {
  return new Date(startsAt).toISOString().slice(0, 10)
}

export function groupListings(stalls) {
  const groups = new Map()
  for (const stall of stalls) {
    const day = marketDay(stall.startsAt)
    if (!groups.has(day)) groups.set(day, [])
    groups.get(day).push(stall.name)
  }
  return groups
}`
export const market = {
  id: 'market',
  title: 'St. John’s night market',
  question: 'Why is the night market listed a day late? Check the date grouping tests.',
  files: [
    ['market.js', marketCode],
    ['market.test.js', `import assert from 'node:assert/strict'
import { marketDay } from './market.js'

const day = '2026-12-11'
assert.equal(marketDay(day + 'T19:15:00-03:30'), day)
assert.equal(marketDay(day + 'T22:15:00-03:30'), day)`],
    ['vendor-guide.md', `# Winter stalls
Visitors can find the craft tables on the first floor.
All stalls use the same folding counter. The organisers provide labels and reusable bags.
Use a freestanding sign for prices. Return borrowed signs to the desk before leaving.
Pack up your own display at closing time and take reusable supplies with you.
A spare table is available by the entrance for packaging.
For community group tables, check in with a volunteer before setting up the display.`],
    ['market-copy.js', marketCode],
    ['stalls.json', JSON.stringify(Array.from({length: 18}, (_, n) => ({
      name: 'Stall ' + (n + 1), startsAt: '2026-12-11T22:15:00-03:30'
    })), null, 2)]
  ],
  focus: ['market.js', 'market.test.js']
}

export const samples = [ferry, market]
export const budgets = [160, 300, 500]

export async function benchmark(id, budget) {
  const sample = samples.find(s => s.id === id)
  if (!sample || !budgets.includes(budget)) throw new RangeError('Unsupported sample or budget')
  const { entries } = await readBatch(sample.files.map(([name, text]) => new File([text], name)))
  const result = build(entries, sample.question, budget)
  return {
    sample: id,
    budget,
    sourceBytes: result.source,
    packetBytes: result.size,
    sourceTokensEstimate: estimate(result.source),
    packetTokensEstimate: result.tokens,
    files: Array.from(result.selected, i => entries[i].name)
  }
}
