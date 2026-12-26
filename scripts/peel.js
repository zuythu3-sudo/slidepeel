#!/usr/bin/env node
import { createHash } from 'node:crypto'
import {
  constants,
  copyFileSync,
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { chromium } from '@playwright/test'

const usage =
  'node scripts/peel.js --lang en|zh --out new.pptx [--review new.json] [--fix edits.json] input.png [more.jpg ... | slides.pptx]'
const origin = 'https://slidepeel.invalid'
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

function check(condition, message) {
  if (!condition) throw new Error(message)
}

export function parseArgs(args) {
  const options = { inputs: [] }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('-')) {
      check(/\.(png|jpe?g|webp|pptx)$/i.test(arg), 'Unsupported input: ' + arg)
      options.inputs.push(arg)
      continue
    }
    check(/^--(lang|out|review|fix)$/.test(arg), 'Unknown option: ' + arg)
    const key = arg.slice(2)
    check(!options[key], 'Duplicate option: ' + arg)
    const value = args[++i]
    check(value && !value.startsWith('-'), 'Missing value for ' + arg)
    options[key] = value
  }
  check(['en', 'zh'].includes(options.lang) && options.out && options.inputs.length, usage)
  check(options.inputs.length <= 10, 'Use up to 10 slides.')
  check(/\.pptx$/i.test(options.out), '--out must be a .pptx file.')
  for (const key of ['fix', 'review']) {
    if (options[key]) check(/\.json$/i.test(options[key]), '--' + key + ' must be a .json file.')
  }
  return options
}

// Copy only the two editable fields. Everything else must still match the
// fresh OCR result, including positions in the array and source file hashes.
export function applyFix(fresh, edits) {
  const next = structuredClone(fresh)
  for (const page of next.pages) {
    for (const line of page.lines) {
      const edit = edits?.pages?.[page.page - 1]?.lines?.[line.line - 1]
      const where = 'page ' + page.page + ', line ' + line.line
      check(edit?.original === line.original, 'OCR mismatch at ' + where + '. Generate a fresh review.')
      check(typeof edit.enabled === 'boolean', 'Expected boolean enabled at ' + where)
      check(
        typeof edit.text === 'string' &&
          edit.text.trim() &&
          edit.text.length <= 500 &&
          !/[\x00-\x1f\u007f\u2028\u2029\ufffe\uffff\p{Cs}]/u.test(edit.text),
        'Invalid text at ' + where,
      )
      line.text = edit.text
      line.enabled = edit.enabled
    }
  }
  check(
    isDeepStrictEqual(next, edits),
    'Review mismatch. Use the same inputs, order and language. Edit only text and enabled.',
  )
  return next
}

async function openPage(browser, dist) {
  const page = await browser.newPage({ locale: 'en-US', serviceWorkers: 'block', offline: true })
  await page.route('**/*', async (route) => {
    const { origin: host, pathname } = new URL(route.request().url())
    if (host !== origin || !/^\/(index\.html|mark\.svg|(assets|ocr)\/[\w.-]+)$/.test(pathname))
      return route.abort()
    const contentType = mime[extname(pathname)]
    try {
      const path = realpathSync(join(dist, pathname))
      if (contentType && path.startsWith(dist + sep)) return await route.fulfill({ path, contentType })
    } catch {
      /* Missing build artifacts must never fall back to the network. */
    }
    await route.abort()
  })
  await page.goto(origin + '/index.html')
  await page.locator('#lines .entry').first().waitFor()
  return page
}

async function recognize(page, files, lang) {
  await page.selectOption('#language', lang === 'zh' ? 'chi_sim+eng' : 'eng')
  await page.setInputFiles('#file', files)
  await page.waitForFunction(() => !document.querySelector('#busy').open, null, { timeout: 300000 })
  const error = await page.textContent('#toast')
  check(
    !error && (await page.locator('#sample').evaluate((el) => el.hidden)),
    error || 'Import failed. Refusing to export the demo.',
  )
  const count = (await page.locator('#filmstrip button').count()) || 1
  const pages = []
  for (let i = 0; i < count; i++) {
    if (count > 1) await page.locator('#filmstrip button').nth(i).click()
    const name = await page.textContent('#pageName')
    const lines = await page.locator('#lines .entry').evaluateAll((rows) =>
      rows.map((row, j) => {
        const original = row.querySelector('span').textContent
        return {
          line: j + 1,
          original,
          text: original,
          enabled: row.querySelector('input').checked,
          needsReview: !!row.querySelector('em'),
        }
      }),
    )
    pages.push({ page: i + 1, name, lines })
  }
  return pages
}

async function edit(page, review) {
  let active = 0
  for (const slide of review.pages) {
    if (review.pages.length > 1)
      await page
        .locator('#filmstrip button')
        .nth(slide.page - 1)
        .click()
    const enabled = slide.lines.filter((l) => l.enabled).length
    console.error(
      'Slide ' +
        slide.page +
        ': ' +
        enabled +
        '/' +
        slide.lines.length +
        ' editable lines' +
        (enabled ? '.' : ' (image only).'),
    )
    active += enabled
    for (const line of slide.lines) {
      if (line.enabled && line.text === line.original) continue
      const row = page.locator('#lines .entry').nth(line.line - 1)
      if (!line.enabled) {
        // Changing a checkbox recreates the row synchronously.
        await row.locator('input').evaluate((el) => el.click())
        check(!(await row.locator('input').isChecked()), 'Could not disable this line.')
      } else {
        await row.locator('button').click()
        await page.fill('#value', line.text)
        check(
          (await row.locator('span').textContent()) === line.text,
          'Could not apply this correction.',
        )
      }
    }
  }
  check(active, 'No editable lines. Check OCR language, image quality and enabled flags.')
}

async function exportDeck(page) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 90000 }),
    (async () => {
      await page.click('#export')
      await page.waitForFunction(() => !document.querySelector('#busy').open, null, { timeout: 90000 })
      const message = await page.textContent('#toast')
      check(!message.startsWith('Export failed'), message)
    })(),
  ])
  const path = await download.path()
  check(path && statSync(path).size, 'PowerPoint download failed.')
  return path
}

async function run(options) {
  const { inputs, lang, out, review, fix } = options
  for (const file of [out, review].filter(Boolean)) {
    check(!existsSync(file), 'Refusing to overwrite ' + file)
    check(statSync(dirname(file)).isDirectory(), 'Invalid output directory.')
  }
  let total = 0
  const files = inputs.map((path) => {
    const stat = statSync(path)
    total += stat.size
    check(
      stat.isFile() && stat.size && total <= 30 * 1024 * 1024,
      'Use nonempty files up to 30 MB total.',
    )
    return {
      name: basename(path),
      mimeType: mime[extname(path).toLowerCase()],
      buffer: readFileSync(path),
    }
  })
  let edits
  if (fix) {
    check(
      statSync(fix).isFile() && statSync(fix).size <= 8 * 1024 * 1024,
      'Expected a review JSON file up to 8 MB.',
    )
    edits = JSON.parse(readFileSync(fix, 'utf8').replace(/^\uFEFF/, ''))
  }
  const dir = fileURLToPath(new URL('../dist/', import.meta.url))
  check(existsSync(join(dir, 'index.html')), 'Build the local app first with npm run build.')
  const edge =
    process.platform === 'win32'
      ? [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
          .filter(Boolean)
          .map((root) => join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
          .find(existsSync)
      : undefined
  const browser = await chromium.launch({ executablePath: edge })
  try {
    const page = await openPage(browser, realpathSync(dir))
    const fresh = {
      version: 1,
      lang,
      inputs: files.map((f) => ({
        name: f.name,
        sha256: createHash('sha256').update(f.buffer).digest('hex'),
      })),
      pages: await recognize(page, files, lang),
    }
    const result = fix ? applyFix(fresh, edits) : fresh
    await edit(page, result)
    const path = await exportDeck(page)
    if (review) {
      writeFileSync(review, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
      console.log('Wrote ' + review)
    }
    copyFileSync(path, out, constants.COPYFILE_EXCL)
    console.log('Wrote ' + out)
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2)
    if (args.length === 1 && args[0] === '--help') console.log(usage)
    else await run(parseArgs(args))
  } catch (err) {
    console.error('SlidePeel: ' + err.message)
    process.exitCode = 1
  }
}
