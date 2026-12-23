// No builder imports, form reads or page state beyond the lab's own preset.
import { samples, budgets, benchmark } from './samples.js'

const select = document.getElementById('preset')
const button = document.getElementById('compare')
const status = document.getElementById('lab-status')
const output = document.getElementById('results')
const live = ['127.0.0.1', 'localhost'].includes(location.hostname) &&
  document.documentElement.dataset.lab === 'live'

async function pair(sample, budget) {
  // Both dimensions come from closed lists owned by this module.
  const id = sample.id
  const url = live ? '/api/bench?sample=' + id + '&budget=' + budget
                   : './api/bench/' + id + '-' + budget + '.json'
  const response = await fetch(url, {
    method: 'GET', mode: 'same-origin', credentials: 'omit', referrerPolicy: 'no-referrer',
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(4000)
  })
  if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json')) throw new Error()
  const row = await response.json()
  const counts = [row.sourceBytes, row.packetBytes, row.packetTokensEstimate, row.sourceTokensEstimate]
  if (row.sample !== id || row.budget !== budget ||
      !counts.every(value => Number.isSafeInteger(value) && value > 0 && value < 10000) ||
      row.packetTokensEstimate > budget || row.packetTokensEstimate !== Math.ceil(row.packetBytes / 4) ||
      row.sourceTokensEstimate !== Math.ceil(row.sourceBytes / 4) || !Array.isArray(row.files) ||
      row.files.length > sample.files.length || row.files.some(name => !sample.files.some(file => file[0] === name))) {
    throw new Error()
  }
  return row
}

function node(tag, value) {
  const el = document.createElement(tag)
  el.textContent = value
  return el
}

function card(row, sample) {
  const item = document.createElement('article')
  const measure = document.createElement('progress')
  measure.max = row.budget
  measure.value = row.packetTokensEstimate
  measure.setAttribute('aria-label', sample.title + ' estimated tokens used')
  measure.setAttribute('aria-valuetext', row.packetTokensEstimate + ' of ' + row.budget)
  const absent = sample.focus.filter(name => !row.files.includes(name))
  const verdict = absent.length ? 'Missing ' + absent.join(' and ') + '. Try 300 tokens.' :
    row.files.length > sample.focus.length ? 'The extra file is optional. Try 300 tokens.' :
    'The code and boundary test both fit.'
  item.append(
    node('h3', sample.title),
    node('p', sample.question),
    node('strong', row.packetTokensEstimate + ' of ' + row.budget + ' est. tokens'),
    measure,
    node('p', row.sourceBytes.toLocaleString('en-US') + ' B → ' + row.packetBytes.toLocaleString('en-US') + ' B'),
    node('code', row.files.join(' · ')),
    node('p', verdict)
  )
  return item
}

select.addEventListener('change', () => {
  output.replaceChildren()
  status.textContent = 'Compare again to see this preset.'
})
button.addEventListener('click', async () => {
  if (button.disabled) return
  const budget = budgets.find(size => String(size) === select.value)
  if (!budget) return
  select.disabled = button.disabled = true
  status.textContent = 'Comparing both samples…'
  output.replaceChildren()
  try {
    let rows
    let origin
    try {
      rows = await Promise.all(samples.map(sample => pair(sample, budget)))
      origin = live ? 'Live sample results' : 'Published sample results'
    } catch {
      rows = await Promise.all(samples.map(sample => benchmark(sample.id, budget)))
      origin = 'Host unavailable. Calculated in this tab'
    }
    output.replaceChildren(...rows.map((row, i) => card(row, samples[i])))
    status.textContent = origin + ' · ' + budget + ' tokens per sample'
  } catch {
    status.textContent = 'Sample comparison unavailable. The file builder still works independently.'
  } finally {
    select.disabled = button.disabled = false
    button.focus({ preventScroll: true })
  }
})
