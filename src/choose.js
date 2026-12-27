import { t } from './i18n.js'

const $ = (id) => document.getElementById(id)

// Render one group at a time. Leave the old editor intact until the new
// selection has loaded, even when a page is unsupported or a user cancels.
export async function choosePages(name, count, preview) {
  const groupSize = count <= 10 ? 10 : 6
  const picker = $('picker')
  const range = $('range')
  const chosen = new Set()
  const available = new Map()
  const grid = $('thumbnails')
  let pending = Promise.resolve()
  let generation = 0
  let confirmed = false
  $('document-name').textContent = name + ' · ' + count + ' ' + t('pages')
  $('manual-pages').checked = $('manual').checked
  $('preview-error').hidden = true
  range.replaceChildren()
  range.hidden = count <= groupSize
  range.setAttribute('aria-label', t('pageRange'))
  for (let first = 1; first <= count; first += groupSize) {
    const last = Math.min(count, first + groupSize - 1)
    range.add(new Option(first + ' – ' + last, String(first)))
  }
  function refresh() {
    $('picked').textContent = t('picked') + ' ' + chosen.size + ' / ' + Math.min(count, 10)
    $('open-pages').disabled = !chosen.size
    $('clear-pages').disabled = !chosen.size
    $('all-pages').hidden = count > 10
    $('all-pages').disabled = available.size !== count || [...available.values()].includes(false)
    for (const button of grid.children) {
      const n = +button.value
      const selected = chosen.has(n)
      button.setAttribute('aria-pressed', String(selected))
      button.disabled = !available.get(n) || (!selected && chosen.size >= 10)
    }
  }
  function render() {
    const start = +range.value
    const batch = ++generation
    grid.replaceChildren()
    for (let n = start; n < start + groupSize && n <= count; n++) {
      const button = document.createElement('button')
      button.value = n
      button.setAttribute('aria-label', t('page') + ' ' + n)
      const label = document.createElement('span')
      label.textContent = String(n)
      button.append(label)
      button.onclick = () => {
        if (chosen.has(n)) chosen.delete(n)
        else chosen.add(n)
        refresh()
      }
      grid.append(button)
      pending = pending.then(async () => {
        if (generation !== batch) return
        try {
          const canvas = await preview(n)
          if (generation !== batch) return
          canvas.setAttribute('aria-hidden', 'true')
          button.prepend(canvas)
          available.set(n, true)
        } catch {
          if (generation !== batch) return
          available.set(n, false)
          chosen.delete(n)
          label.textContent = n + ' · ' + t('unavailable')
          $('preview-error').hidden = false
        }
        refresh()
      })
    }
    refresh()
  }
  $('all-pages').onclick = () => {
    for (let n = 1; n <= count; n++) chosen.add(n)
    refresh()
  }
  $('clear-pages').onclick = () => {
    chosen.clear()
    refresh()
  }
  $('cancel-pages').onclick = () => picker.close()
  $('open-pages').onclick = () => {
    confirmed = true
    picker.close()
  }
  range.onchange = render
  const closed = new Promise((resolve) => (picker.onclose = resolve))
  render()
  picker.showModal()
  await closed
  ++generation
  // Do not destroy a document while its last preview is still rendering.
  await pending
  grid.replaceChildren()
  for (const id of ['all-pages', 'clear-pages', 'cancel-pages', 'open-pages']) $(id).onclick = null
  range.onchange = picker.onclose = null
  if (!confirmed) return null
  $('manual').checked = $('manual-pages').checked
  $('single').disabled = $('manual').checked
  return Array.from(chosen).sort((a, b) => a - b)
}
