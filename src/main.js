import { example, iconsInit } from './sample.js'
import { translate, t, summary, onlyLabel, keepSlides } from './i18n.js'
import {
  makePage,
  active,
  cleaned,
  readImage,
  exportPage,
  layer,
  paintText,
  textLayout,
  canvasOf,
} from './model.js'
import { buildDeck } from './deck.js'
import { choosePages } from './choose.js'
import { copyPng, downloadPng } from './snapshot.js'
import { embedded } from './embedded.js'

const $ = (id) => document.getElementById(id)
const query = new URLSearchParams(location.search)
const pressed = (node, value) => node.setAttribute('aria-pressed', String(value))
const current = () => pages[index]
const selected = () => current().boxes[current().selected]
let pages = [],
  index = 0,
  dirty = false,
  original = false,
  drawing = false
let cache, timer, drag
const preview = $('preview')
const ctx = preview.getContext('2d')
let lastExport = null
let sourceDeck = null

function updateResult() {
  $('slide-scope').hidden = !sourceDeck
  if (sourceDeck) $('scope-label').textContent = keepSlides(sourceDeck.deck.count)
  $('result').hidden = !lastExport
  if (!lastExport) return
  $('summary').textContent = summary(lastExport.pages, lastExport.count)
  $('verify').textContent = t(lastExport.count ? 'verify' : 'imageOnly')
  $('try-own').hidden = !current().sample
  $('star').hidden = !lastExport.count
}

function changed() {
  dirty = true
  current().dateExample = false
  current().pickFirst = false
  lastExport = null
  updateResult()
  updateSubtitle()
}

function updateSubtitle() {
  const page = current()
  let key = 'subtitle'
  if (page.pickFirst) key = 'chooseFirst'
  else if (page.manualImport && !page.boxes.length) key = 'manualIntro'
  else if (page.dateExample)
    key = $('single').checked && !$('manual').checked ? 'singleIntro' : 'dateIntro'
  $('subtitle').textContent = t(key)
}

function notice(key) {
  clearTimeout(timer)
  $('toast').textContent = t(key)
  $('toast').hidden = false
  timer = setTimeout(() => ($('toast').hidden = true), 5500)
}

function place(node, box) {
  const { width, height } = current()
  Object.assign(node.style, {
    left: (box.x / width) * 100 + '%',
    top: (box.y / height) * 100 + '%',
    width: (box.w / width) * 100 + '%',
    height: (box.h / height) * 100 + '%',
  })
}

function drawPreview() {
  const page = current()
  if (original) {
    ctx.drawImage(page.canvas, 0, 0)
    return
  }
  cache ??= cleaned(page)
  ctx.putImageData(cache, 0, 0)
  for (const box of active(page)) {
    const { width, minX, maxX, minY, maxY } = paintText(ctx, box)
    box.clipped = box.x < minX || box.x > maxX || box.y < minY || box.y > maxY
    box.overflow = width > box.w * 1.09
  }
}

function hintKey() {
  const box = selected()
  if (drawing) return 'marking'
  if (current().pickFirst) return 'firstHint'
  if (!box) return current().manualImport ? 'startDrawing' : 'none'
  if (!box.enabled) return 'muted'
  if (box.clipped) return 'clipped'
  if (box.complex) return 'complex'
  if (box.overflow) return 'overflow'
  if (box.confidence < 65) return 'uncertain'
  return current().boxes.some((b) => !b.enabled && !b.manual) ? 'switchLine' : 'helpLine'
}

function hint() {
  const key = hintKey()
  $('hint').textContent = t(key)
  $('hint').classList.toggle('warn', ['uncertain', 'complex', 'overflow', 'clipped'].includes(key))
}

function select(i, focus = false) {
  const page = current()
  page.selected = i
  if (original || drawing) setMode('edit')
  const box = selected()
  // Only the first intentional choice on an untouched page enables a line.
  // Subsequent clicks on unchecked text must preserve the existing edits.
  if (focus && box && page.pickFirst) {
    box.enabled = true
    changed()
    renderLayers()
  }
  for (const [n, row] of Array.from($('lines').children).entries())
    row.classList.toggle('active', n === i)
  for (const el of $('targets').children) pressed(el, +el.dataset.index === i)
  for (const id of ['value', 'color', 'font', 'bold']) $(id).disabled = !box?.enabled
  $('reset').disabled = !box
  updatePositionControl(box)
  $('only').disabled = !box
  if (box && !box.enabled) $('only').setAttribute('aria-describedby', 'hint')
  else $('only').removeAttribute('aria-describedby')
  $('reset').textContent = t(box?.manual ? 'remove' : 'reset')
  $('value').value = box?.text ?? ''
  $('hex').textContent = $('color').value = box?.color ?? '#000000'
  $('font').value = box ? Math.round(box.fontSize) : ''
  pressed($('bold'), !!box?.bold)
  hint()
  if (!box) return
  const list = $('lines'),
    row = list.children[i]
  const y = row.getBoundingClientRect().top - list.getBoundingClientRect().top
  if (y < 0 || y + row.offsetHeight > list.clientHeight) list.scrollTop += y - 8
  if (!focus) return
  if (box.enabled) {
    $('value').focus()
    $('value').select()
  } else {
    // Picking a line in the image must not change which edits get exported.
    $('only').focus({ preventScroll: true })
    $('only').closest('.panel').scrollIntoView({ block: 'nearest' })
  }
}

function updatePositionControl(box) {
  $('restore-position').hidden = !box?.enabled || (box.x === box.defaults.x && box.y === box.defaults.y)
}

function positionLine(box, area, x, y) {
  box.x = x
  box.y = y
  place(area, box)
  drawPreview()
  hint()
}

function moveLine(box, area, x, y) {
  const { minX, maxX, minY, maxY } = textLayout(ctx, box)
  // When text cannot fit at any position, leave that axis in place and warn.
  positionLine(
    box,
    area,
    minX > maxX ? box.x : Math.max(minX, Math.min(maxX, x)),
    minY > maxY ? box.y : Math.max(minY, Math.min(maxY, y)),
  )
}

// A short press still opens the text input. Only commit a move on pointer-up,
// so a touch cancellation or Escape can leave the edit history untouched.
function movable(area, box, i) {
  let start,
    moved = false
  area.setAttribute('aria-description', t('moveLine'))
  area.title = t('moveLine')
  area.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    moved = false
    start = {
      ...point(e),
      left: box.x,
      top: box.y,
      clientX: e.clientX,
      clientY: e.clientY,
      pointerId: e.pointerId,
    }
    area.setPointerCapture(e.pointerId)
  }
  area.onpointermove = (e) => {
    if (start?.pointerId !== e.pointerId) return
    if (!moved && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 4) return
    if (!moved) select(i)
    moved = true
    const p = point(e)
    moveLine(box, area, start.left + p.x - start.x, start.top + p.y - start.y)
  }
  area.onpointerup = (e) => {
    if (start?.pointerId !== e.pointerId) return
    if (moved && (start.left !== box.x || start.top !== box.y)) changed()
    if (moved) updatePositionControl(box)
    start = null
  }
  function cancelMove() {
    if (!start) return
    if (moved) positionLine(box, area, start.left, start.top)
    start = null
  }
  area.onlostpointercapture = cancelMove
  area.onpointercancel = cancelMove
  area.onclick = (e) => {
    if (!moved || e.detail === 0) select(i, true)
    moved = false
  }
  area.onkeydown = (e) => {
    if (e.key === 'Escape') cancelMove()
    if (start || e.altKey || e.ctrlKey || e.metaKey) return
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      e.key
    ]
    if (!direction) return
    e.preventDefault()
    select(i)
    const step = e.shiftKey ? 10 : 1
    const { x, y } = box
    moveLine(box, area, x + direction[0] * step, y + direction[1] * step)
    if (box.x !== x || box.y !== y) changed()
    updatePositionControl(box)
  }
}

function renderLayers() {
  const page = current()
  $('lines').replaceChildren()
  $('targets').replaceChildren()
  const n = active(page).length
  $('count').textContent = n + ' / ' + page.boxes.length
  $('toggle').disabled = !page.boxes.length
  $('toggle').textContent = t(n === page.boxes.length ? 'selectNone' : 'selectAll')
  if (!page.boxes.length) {
    const p = document.createElement('p')
    p.textContent = t(page.manualImport ? 'skipped' : 'none')
    $('lines').append(p)
  }
  page.boxes.forEach((box, i) => {
    const row = document.createElement('div')
    row.className = 'entry'
    const check = document.createElement('input')
    check.type = 'checkbox'
    check.checked = box.enabled
    check.setAttribute('aria-label', box.defaults.text || t('blank'))
    check.onchange = () => {
      changed()
      box.enabled = check.checked
      page.selected = i
      renderLayers()
    }
    const button = document.createElement('button')
    const label = document.createElement('span')
    label.textContent = box.text || t('blank')
    button.append(label)
    if (box.complex || box.confidence < 65) {
      const flag = document.createElement('em')
      flag.textContent = t('check')
      button.append(flag)
    }
    button.onclick = () => select(i, true)
    row.append(check, button)
    $('lines').append(row)
    // A disabled manual box has no recognized text to target in the source.
    if (!box.enabled && box.manual) return
    const area = document.createElement('button')
    area.className = 'area'
    area.dataset.index = i
    const visibleText = box.enabled ? box.text : box.defaults.text
    area.setAttribute('aria-label', visibleText || t('blank'))
    if (!box.enabled) {
      area.classList.add('muted')
      area.setAttribute('aria-description', t(page.pickFirst ? 'chooseFirst' : 'pickLine'))
      area.classList.toggle('candidate', !!page.pickFirst)
    }
    if (box.enabled) movable(area, box, i)
    else area.onclick = () => select(i, true)
    place(area, box.enabled ? box : box.defaults)
    $('targets').append(area)
  })
  cache = null
  setMode('edit')
  select(page.selected)
}

function setMode(mode) {
  drag = null
  original = mode === 'original'
  drawing = mode === 'draw'
  $('rect').hidden = true
  $('targets').hidden = original
  $('paper').classList.toggle('drawing', drawing)
  for (const key of ['draw', 'edit', 'original']) pressed($(key), mode === key)
  $('draw').querySelector('span').textContent = t(drawing ? 'cancel' : 'draw')
  drawPreview()
  hint()
}

function switchPage(n) {
  index = n
  const page = current()
  updateSubtitle()
  $('only').textContent = pages.length > 1 ? onlyLabel(index + 1) : t('only')
  $('scan').querySelector('span').textContent = t(page.manualImport ? 'scanPage' : 'scan')
  $('sample').hidden = !page.sample
  $('pageName').textContent = page.name
  $('size').textContent = page.width + ' × ' + page.height
  preview.width = page.width
  preview.height = page.height
  $('paper').style.setProperty('--limit', (650 * page.width) / page.height + 'px')
  for (const [i, node] of Array.from($('filmstrip').children).entries()) pressed(node, i === index)
  renderLayers()
  if (page.manualImport && !page.boxes.length) setMode('draw')
}

function show(slides, source = null) {
  sourceDeck = source
  $('keep-others').checked = false
  pages = slides
  dirty = false
  lastExport = null
  updateResult()
  $('filmstrip').replaceChildren()
  if (pages.length > 1)
    pages.forEach((page, n) => {
      const button = document.createElement('button')
      const thumb = canvasOf(Math.ceil((60 * page.width) / page.height), 60)
      thumb.getContext('2d').drawImage(page.canvas, 0, 0, thumb.width, 60)
      const img = document.createElement('img')
      img.src = thumb.toDataURL()
      img.alt = ''
      button.append(img, String(n + 1))
      button.onclick = () => switchPage(n)
      $('filmstrip').append(button)
    })
  switchPage(0)
}

function change(key, value) {
  const box = selected()
  if (!box?.enabled) return
  if (original || drawing) setMode('edit')
  changed()
  box[key] = value
  $('hex').textContent = box.color
  pressed($('bold'), box.bold)
  const i = current().selected
  $('lines').children[i].querySelector('span').textContent = box.text || t('blank')
  $('targets')
    .querySelector('[data-index="' + i + '"]')
    .setAttribute('aria-label', box.text || t('blank'))
  drawPreview()
  hint()
}

$('value').oninput = (e) => change('text', e.target.value)
$('color').oninput = (e) => change('color', e.target.value)
$('bold').onclick = () => change('bold', !selected().bold)
$('only').onclick = () => {
  for (const box of current().boxes) box.enabled = box === selected()
  changed()
  renderLayers()
  select(current().selected, true)
}
$('font').oninput = (e) => {
  if (e.target.validity.valid && e.target.value) change('fontSize', +e.target.value)
}
$('font').onblur = () => {
  if (selected()) $('font').value = Math.round(selected().fontSize)
}
$('toggle').onclick = () => {
  const boxes = current().boxes
  const enable = !boxes.every((b) => b.enabled)
  for (const b of boxes) b.enabled = enable
  changed()
  renderLayers()
}
$('reset').onclick = () => {
  const page = current(),
    box = selected()
  if (box.manual) {
    page.boxes.splice(page.selected, 1)
    page.selected = Math.max(0, page.selected - 1)
  } else Object.assign(box, box.defaults, { enabled: true })
  changed()
  renderLayers()
}
$('original').onclick = () => setMode('original')
$('restore-position').onclick = () => {
  const box = selected()
  if (!box?.enabled) return
  const area = $('targets').querySelector('[data-index="' + current().selected + '"]')
  setMode('edit')
  positionLine(box, area, box.defaults.x, box.defaults.y)
  changed()
  updatePositionControl(box)
  area.focus({ preventScroll: true })
}
$('edit').onclick = () => setMode('edit')
$('draw').onclick = () => setMode(drawing ? 'edit' : 'draw')
window.addEventListener('keydown', (e) => {
  if (drawing && e.key === 'Escape') setMode('edit')
})

// The mask stays in source pixels independently of zoom and viewport size.
function point(e) {
  const bounds = preview.getBoundingClientRect()
  const px = (v) => Math.max(0, Math.min(1, v))
  return {
    x: Math.round(px((e.clientX - bounds.left) / bounds.width) * preview.width),
    y: Math.round(px((e.clientY - bounds.top) / bounds.height) * preview.height),
  }
}
function region(e) {
  const { x, y } = point(e)
  return {
    x: Math.min(x, drag.x),
    y: Math.min(y, drag.y),
    w: Math.abs(x - drag.x),
    h: Math.abs(y - drag.y),
  }
}
$('paper').onpointerdown = (e) => {
  if (!drawing || !e.isPrimary || e.button !== 0) return
  drag = point(e)
  $('paper').setPointerCapture(e.pointerId)
}
$('paper').onpointermove = (e) => {
  if (!drag || !e.isPrimary) return
  $('rect').hidden = false
  place($('rect'), region(e))
}
$('paper').onpointercancel = () => setMode('edit')
$('paper').onpointerup = (e) => {
  if (!drag || !e.isPrimary) return
  const box = region(e),
    page = current()
  setMode('edit')
  if (box.w < 5 || box.h < 5) return
  const b = layer(page, {
    ...box,
    manual: true,
    text: '',
    confidence: 100,
    fontSize: Math.round(box.h * 1.14),
  })
  page.boxes.push(b)
  page.selected = page.boxes.length - 1
  changed()
  renderLayers()
  $('value').placeholder = t('newLine')
  select(page.selected, true)
}

const busy = $('busy')
busy.oncancel = (e) => e.preventDefault()
function start(key) {
  $('toast').hidden = true
  $('step').textContent = t(key)
  $('percent').value = 0
  busy.showModal()
}
async function scanCanvas(canvas, n = 0, total = 1) {
  if (import.meta.env.SLIDEPEEL_PORTABLE) throw new Error('Manual import only')
  $('step').textContent = t('scanStep') + ' · ' + (n + 1) + ' / ' + total
  const { recognize } = await import('./ocr.js')
  return recognize(canvas, $('language').value, (p) => {
    $('percent').value = (n + p) / total
  })
}
function prepareSelection(page, single) {
  if (single && page.boxes.length) {
    for (const box of page.boxes) box.enabled = false
    page.selected = -1
    page.pickFirst = true
  }
}
$('scan').onclick = async () => {
  if (dirty && !confirm(t('rescan'))) return
  start('scanStep')
  try {
    const { canvas, name } = current()
    const regions = await scanCanvas(canvas)
    const page = makePage(canvas, name, regions)
    page.sample = current().sample
    page.exampleKind = current().exampleKind
    // Skipping OCR only defers recognition. Use the current choice on every scan,
    // including scans of the example and pages imported for manual editing.
    prepareSelection(page, $('single').checked)
    pages[index] = page
    lastExport = null
    updateResult()
    switchPage(index)
  } catch {
    notice('fail')
  } finally {
    busy.close()
  }
}
async function pick(name, count, preview) {
  const request = $('file').getAttribute('data-batch')
  if (request !== null) {
    const selected = request ? JSON.parse(request) : Array.from({ length: count }, (_, i) => i + 1)
    if (
      !Array.isArray(selected) ||
      !selected.length ||
      selected.length > 10 ||
      new Set(selected).size !== selected.length ||
      selected.some((n) => !Number.isInteger(n) || n < 1 || n > count)
    ) {
      notice('pageBounds')
      return null
    }
    return selected
  }
  if (count === 1) return [1]
  busy.close()
  const selected = await choosePages(name, count, preview)
  if (selected) start('loading')
  return selected
}

async function picturePreview(blob) {
  const image = await createImageBitmap(blob)
  try {
    const scale = Math.min(1, 360 / Math.max(image.width, image.height))
    const canvas = canvasOf(Math.round(image.width * scale), Math.round(image.height * scale))
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    image.close()
  }
}

let opening = Promise.resolve()
function openFiles(files, exampleKind = null, single = $('single').checked) {
  if (!files.length || busy.open || $('picker').open) return
  if (files.length > 10 || files.reduce((s, f) => s + f.size, 0) > 30 * 1024 * 1024)
    return notice('limit')
  // The picker disappears before its close event and the final preview finish.
  // Serialize a new drop with that cleanup so the next file isn't discarded.
  const begin = () => importFiles(files, exampleKind, single)
  opening = opening.then(begin, begin)
  return opening
}

async function importFiles(files, exampleKind, single) {
  if (dirty && !confirm(t('confirm'))) return
  start('loading')
  let error = 'limit'
  let pdf
  let source
  try {
    const queue = []
    for (const file of files) {
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        if (import.meta.env.SLIDEPEEL_PORTABLE) return notice('pdfUnavailable')
        if (files.length !== 1) return notice('onePdf')
        error = 'badPdf'
        const { inspectPdf } = await import('./pdf.js')
        pdf = await inspectPdf(new Uint8Array(await file.arrayBuffer()))
        const ids = await pick(file.name, pdf.count, (n) => pdf.render(n, true))
        if (!ids) return
        for (const number of ids) queue.push({ number, name: file.name + ' · ' + number })
      } else if (/\.pptx$/i.test(file.name)) {
        error = 'badDeck'
        const { inspectSlides } = await import('./import.js')
        const deck = inspectSlides(new Uint8Array(await file.arrayBuffer()))
        const ids =
          files.length === 1
            ? await pick(file.name, deck.count, (n) => picturePreview(deck.extract([n])[0]))
            : Array.from({ length: deck.count }, (_, i) => i + 1)
        if (!ids) return
        if (queue.length + ids.length > 10) return notice('limit')
        const blobs = deck.extract(ids)
        if (files.length === 1 && ids.length < deck.count) source = { deck, ids }
        blobs.forEach((blob, i) => queue.push({ blob, name: file.name + ' · ' + ids[i] }))
      } else if (/^image\/(png|jpeg|webp)$/.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name)) {
        queue.push({ blob: file, name: file.name || t('page') })
      } else return notice('limit')
    }
    if (!queue.length || queue.length > 10) return notice('limit')
    const slides = []
    const manualImport = import.meta.env.SLIDEPEEL_PORTABLE || $('manual').checked
    let failed = false
    for (const { blob, name, number } of queue) {
      error = pdf ? 'badPdf' : 'badImage'
      const canvas = pdf ? await pdf.render(number) : await readImage(blob)
      let regions = []
      if (!manualImport && !failed) {
        try {
          regions = await scanCanvas(canvas, slides.length, queue.length)
        } catch {
          failed = true
        }
      }
      const page = makePage(canvas, name, regions)
      prepareSelection(page, single)
      if (exampleKind) {
        page.sample = true
        page.exampleKind = exampleKind
      }
      page.manualImport = manualImport
      slides.push(page)
    }
    if (!import.meta.env.SLIDEPEEL_PORTABLE) $('single').checked = single
    show(slides, source)
    if (failed) notice('fail')
  } catch (err) {
    notice(err.name === 'PasswordException' ? 'lockedPdf' : error)
  } finally {
    busy.close()
    await pdf?.close().catch(() => {})
  }
}

$('file').onchange = (e) => {
  const files = Array.from(e.target.files)
  e.target.value = ''
  openFiles(files)
}
$('open').onclick = () => $('file').click()
window.addEventListener('paste', (e) => {
  if (!e.clipboardData?.files.length) return
  e.preventDefault()
  openFiles(Array.from(e.clipboardData.files))
})
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer.types.includes('Files')) {
    e.preventDefault()
    $('drop').hidden = false
  }
})
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('drop').hidden = true
})
window.addEventListener('drop', (e) => {
  e.preventDefault()
  $('drop').hidden = true
  openFiles(Array.from(e.dataTransfer.files))
})

$('png').onclick = async () => {
  try {
    await downloadPng(current(), index)
  } catch {
    notice('saveFailed')
  }
}
$('copy-png').onclick = async () => {
  try {
    await copyPng(current())
    notice('copiedPng')
  } catch {
    notice('copyFailed')
  }
}

$('keep-others').onchange = () => {
  lastExport = null
  $('toast').hidden = true
  updateResult()
}

$('export').onclick = async () => {
  if (!pages.some((p) => active(p).some((b) => b.text.trim())) && !confirm(t('empty'))) return
  start('saving')
  try {
    let slides = []
    const include = sourceDeck && $('keep-others').checked
    const total = include ? sourceDeck.deck.count : pages.length
    for (const page of pages) {
      await new Promise((r) => requestAnimationFrame(r))
      slides.push(exportPage(page))
      $('percent').value = slides.length / (total + 1)
    }
    if (include) {
      try {
        slides = await sourceDeck.deck.includeOtherSlides(sourceDeck.ids, slides, (done) => {
          $('percent').value = (pages.length + done) / (total + 1)
        })
      } catch {
        notice('cannotInclude')
        return
      }
    }
    const blob = await buildDeck(slides, include ? sourceDeck.deck.layout : undefined)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'SlidePeel.pptx'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    dirty = false
    lastExport = {
      pages: slides.length,
      count: slides.reduce((n, s) => n + s.boxes.filter((b) => b.text.trim()).length, 0),
    }
  } catch {
    notice('outputError')
  } finally {
    busy.close()
  }
  updateResult()
  if (lastExport) $('result').scrollIntoView({ block: 'nearest' })
}
function demo(dateOnly = false) {
  if (dirty && !confirm(t('confirm'))) return
  const { canvas, boxes } = example()
  const page = makePage(canvas, 'future-forms.png', boxes, true)
  if (dateOnly) {
    page.dateExample = true
    page.boxes.forEach((box, i) => {
      box.enabled = i === page.selected
    })
    page.boxes[page.selected].text = 'June 9, 2027'
  }
  show([page])
}
$('locale').onclick = () => {
  translate(true)
  switchPage(index)
  updateResult()
}
$('demo').onclick = () => demo()
$('try-date').onclick = () => demo(true)
$('try-own').onclick = () => {
  // A dedicated chooser keeps cancel (including the page picker) from
  // changing how a later ordinary file selection, drop or paste is handled.
  const file = $('file').cloneNode()
  file.removeAttribute('id')
  file.onchange = () => openFiles(Array.from(file.files), null, true)
  file.click()
}
$('single').onchange = updateSubtitle
$('manual').onchange = () => {
  $('single').disabled = $('manual').checked
  updateSubtitle()
}
$('copy').onclick = async () => {
  const lang = document.documentElement.lang === 'zh-CN' ? 'zh' : 'en'
  const demoParam = current().exampleKind
    ? 'demo=' + current().exampleKind
    : $('single').checked ? 'mode=single' : 'demo=date'
  const link = 'https://zuythu3-sudo.github.io/slidepeel/?' + demoParam + '&lang=' + lang
  try {
    await navigator.clipboard.writeText(link)
    notice('copied')
  } catch {
    prompt(t('manualCopy'), link)
  }
}
if (import.meta.env.SLIDEPEEL_PORTABLE) {
  $('scan').hidden = true
  $('language').hidden = true
  $('single').closest('label').hidden = true
  $('manual').closest('label').hidden = true
  $('manual-pages').closest('label').hidden = true
} else if (import.meta.env.PROD && !import.meta.env.SLIDEPEEL_BUNDLED) {
  $('portable').hidden = false
}
async function exampleFile(name) {
  if (import.meta.env.SLIDEPEEL_BUNDLED) return embedded(name)
  const response = await fetch('./examples/' + name)
  if (!response.ok) throw new Error('Sample unavailable')
  return response.blob()
}
if (!import.meta.env.SLIDEPEEL_PORTABLE) {
  $('file').accept += ',.pdf'
  for (const [kind, name] of [['pdf', 'workshop.pdf'], ['deck', 'picture-deck.pptx']]) {
    const button = $('try-' + kind)
    button.hidden = false
    button.onclick = async () => {
      button.disabled = true
      try {
        const file = new File([await exampleFile(name)], name)
        await openFiles([file], kind, kind === 'deck' || $('single').checked)
      } catch {
        notice(kind === 'deck' ? 'badDeck' : 'badPdf')
      } finally {
        button.disabled = false
      }
    }
  }
}
iconsInit()
translate()
const requestedDemo = query.get('demo')
$('single').checked =
  !import.meta.env.SLIDEPEEL_PORTABLE &&
  (query.get('mode') === 'single' || (import.meta.env.SLIDEPEEL_BUNDLED && !requestedDemo))
demo(requestedDemo === 'date' || $('single').checked)
if (!import.meta.env.SLIDEPEEL_PORTABLE && ['pdf', 'deck'].includes(requestedDemo))
  $('try-' + requestedDemo).click()
