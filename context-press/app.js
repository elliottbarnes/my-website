import { ferry } from './samples.js'
import { build, inspect, MAX, readBatch } from './press.js'

const $ = id => document.getElementById(id)
const format = n => n.toLocaleString('en-US')
const file = (name, text) => new File([text], name, { type: 'text/plain' })
const { question: sampleQuestion, files: examples } = ferry

let entries = [], manual = null, packet, example = false, ignored = 0, serial = 0, generation = 0
let busy = false, budgetEdited = false, exportedURL

function text(tag, value, className) {
  const element = document.createElement(tag)
  element.textContent = value
  if (className) element.className = className
  return element
}

function makeRows(focusIndex) {
  const rows = document.createDocumentFragment()
  const view = $('filter').value
  for (const { entry, index, score } of packet.ranked) {
    const included = packet.selected.has(index)
    if ((view === 'in' && !included) || (view === 'out' && included)) continue
    const item = document.createElement('li')
    const label = document.createElement('label')
    const box = document.createElement('input')
    box.id = 'entry-' + index
    box.type = 'checkbox'
    box.checked = included
    box.disabled = Boolean(entry.reason) || busy
    box.addEventListener('change', () => {
      if (!manual) manual = new Set(packet.selected)
      if (box.checked) manual.add(index)
      else manual.delete(index)
      render(index)
    })
    const name = text('span', entry.name, 'filename')
    const reason = entry.reason || (included ? (score ? 'Question match' : 'Included') : manual ? 'Left out' : 'Outside budget')
    const labelText = text('span', '', 'description')
    labelText.append(name, text('small', reason))
    label.append(box, labelText, text('span', entry.size ? format(entry.size) + ' B' : 'Skipped', 'file-size'))
    item.append(label)
    rows.append(item)
  }
  if (!rows.childElementCount) rows.append(text('li', entries.length ? 'No files in this view.' : 'Choose files, paste some text or load the example.', 'empty'))
  $('list').replaceChildren(rows)
  if (focusIndex !== undefined) {
    const next = $('entry-' + focusIndex) || $('list').querySelector('input:enabled') || $('filter')
    next.focus({ preventScroll: true })
  }
}

function render(focusIndex) {
  const budget = $('limit').valueAsNumber
  packet = build(entries, $('task').value, budget, manual)
  const { source, size, tokens, selected, warning } = packet
  $('sample-note').textContent = example ? 'Example project · Adding files replaces it.' : 'Text only · 256 KiB per file'
  $('sample').hidden = example || entries.length > 0
  $('count').textContent = selected.size + ' of ' + entries.length + ' included'
  $('mode').textContent = manual ? 'Manual' : 'Auto-fit'
  $('estimate').textContent = format(tokens)
  $('estimate').classList.toggle('long', tokens >= 100000)
  $('gauge').value = budget > 0 ? 100 * tokens / budget : 0
  $('gauge').setAttribute('aria-valuetext', warning || format(tokens) + ' of ' + format(budget) + ' tokens')
  $('source-size').textContent = format(source) + ' B'
  $('packet-size').textContent = format(size) + ' B'
  for (const id of ['before', 'after']) $(id).max = Math.max(1, source, size)
  $('before').value = source
  $('after').value = size
  $('before').setAttribute('aria-valuetext', format(source) + ' bytes')
  $('after').setAttribute('aria-valuetext', format(size) + ' bytes')
  const delta = source - size
  const percent = source ? Math.abs(delta * 100 / source) : 0
  const proportion = percent < 0.1 ? '<0.1' : (percent > 99.9 && percent < 100) ? '>99.9' : percent.toFixed(1).replace(/\.0$/, '')
  $('change').textContent = !size ? 'No packet yet' : !delta ? 'Same size as source' :
    proportion + '% ' + (delta > 0 ? 'smaller' : 'larger') + ' · ' + format(Math.abs(delta)) + ' B ' + (delta > 0 ? 'saved' : 'added')
  $('warning').textContent = warning
  $('warning').hidden = !warning
  $('overflow').textContent = ignored + ' files left unread. A session holds up to ' + MAX.entries + ' entries.'
  $('overflow').hidden = !ignored
  $('review').disabled = Boolean(warning) || busy
  $('fit').disabled = !manual || busy
  $('limit').disabled = $('task').disabled = $('browse').disabled = $('open-paste').disabled = $('sample').disabled = busy
  $('drop').classList.toggle('busy', busy)
  makeRows(focusIndex)
}

async function addFiles(files, useExample = false) {
  if (!files.length || busy) return
  const ticket = ++generation
  busy = true
  $('notice').textContent = 'Checking files locally…'
  render()
  const start = example || useExample
  try {
    const batch = await readBatch(files, start ? [] : entries, () => ticket !== generation)
    if (ticket !== generation) return
    const blocked = batch.entries.filter(item => item.reason && !item.duplicate).length
    const duplicates = batch.entries.filter(item => item.duplicate).length
    if (start) {
      if (useExample || $('task').value === sampleQuestion) $('task').value = useExample ? sampleQuestion : ''
      if (!useExample && !budgetEdited) $('limit').value = '4000'
      entries = []
      ignored = 0
      manual = null
    }
    entries.push(...batch.entries)
    ignored += batch.overflow
    $('filter').value = 'all'
    example = useExample
    $('notice').textContent = useExample ? '' : [
      blocked && blocked + ' skipped by filters',
      duplicates && duplicates + ' duplicate' + (duplicates > 1 ? 's' : ''),
      manual && 'Manual mode. Select newly added files or use Auto-fit.',
      batch.overflow && 'The session is full.'
    ].filter(Boolean).join(' · ')
  } catch {
    $('notice').textContent = 'Could not import files. Try individual UTF-8 files.'
  } finally {
    if (ticket === generation) { busy = false; render() }
  }
}

function loadSample() {
  if (entries.length || busy) return
  if (!budgetEdited) $('limit').value = '300'
  addFiles(examples.map(pair => file(...pair)), true)
}

function forgetExport() {
  if (exportedURL) URL.revokeObjectURL(exportedURL)
  exportedURL = undefined
  $('preview').textContent = $('result').textContent = $('proof-count').textContent = ''
}

function clear() {
  generation++
  busy = example = budgetEdited = false
  entries = []
  ignored = serial = 0
  manual = null
  forgetExport()
  $('task').value = $('snippet').value = $('picker').value = ''
  $('notice').textContent = ''
  $('limit').value = '4000'
  $('filter').value = 'all'
  $('paste-error').textContent = ''
  render()
  for (const id of ['paste', 'proof']) {
    const dialog = $(id)
    if (dialog.open) dialog.close?.()
  }
}

$('browse').onclick = () => $('picker').click()
$('picker').onchange = () => {
  const files = [...$('picker').files]
  $('picker').value = ''
  addFiles(files)
}
for (const event of ['dragover', 'drop']) document.addEventListener(event, e => e.preventDefault())
$('drop').ondragover = () => $('drop').classList.add('over')
$('drop').ondragleave = () => $('drop').classList.remove('over')
$('drop').ondrop = e => {
  $('drop').classList.remove('over')
  if (!e.dataTransfer.files.length) $('notice').textContent = 'Drop files here or use Paste text.'
  else addFiles([...e.dataTransfer.files])
}
$('open-paste').onclick = () => $('paste').showModal()
$('cancel').onclick = () => $('paste').close()
$('paste').onclose = () => { $('snippet').value = ''; $('paste-error').textContent = '' }
$('add').onclick = () => {
  const name = 'snippet-' + (serial + 1) + '.txt'
  const value = $('snippet').value
  const issue = inspect(name, value).reason
  if (issue) { $('paste-error').textContent = issue + '. Edit the snippet and try again.'; return }
  serial++
  $('paste').close()
  addFiles([file(name, value)])
}
$('task').oninput = () => render()
$('limit').oninput = () => {
  budgetEdited = true
  render()
}
$('filter').onchange = () => makeRows()
$('fit').onclick = () => {
  manual = null
  $('notice').textContent = ''
  $('filter').value = 'all'
  render()
  $('limit').focus()
}
$('clear').onclick = () => { clear(); $('browse').focus() }
$('sample').onclick = loadSample
$('theme').onclick = () => {
  const page = document.documentElement
  const dark = page.dataset.theme ? page.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  page.dataset.theme = dark ? 'light' : 'dark'
}
$('review').onclick = () => {
  if (packet.warning || busy) return
  $('proof-count').textContent = packet.selected.size + ' of ' + entries.length + ' included · ' + format(packet.size) + ' bytes'
  $('preview').textContent = packet.text
  $('preview').scrollTop = 0
  $('proof').showModal()
}
$('back').onclick = () => $('proof').close()
$('proof').onclose = forgetExport
$('copy').onclick = async () => {
  if (!$('proof').open || packet.warning) return
  try {
    await navigator.clipboard.writeText(packet.text)
    $('result').textContent = 'Copied to your system clipboard.'
  } catch {
    $('result').textContent = 'Clipboard unavailable. Select the preview text to copy it or save a file.'
  }
}
$('download').onclick = () => {
  if (!$('proof').open || packet.warning) return
  if (exportedURL) URL.revokeObjectURL(exportedURL)
  exportedURL = URL.createObjectURL(new Blob([packet.text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = exportedURL
  link.download = 'review-packet.txt'
  link.click()
  $('result').textContent = 'Download requested. The text file may contain private information.'
}
window.addEventListener('pagehide', clear)
loadSample()
