import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { applyFix, localAssetType, parseArgs } from '../scripts/peel.js'

const args = ['--lang', 'en', '--out', 'result.pptx']

test('fixed CLI options preserve file names and input order', () => {
  assert.deepEqual(
    parseArgs([
      ...args,
      '--review',
      'new.json',
      '--fix',
      'edits.json',
      '第二张.PNG',
      'one page.jpg',
      'source.pptx',
    ]),
    {
      lang: 'en',
      out: 'result.pptx',
      review: 'new.json',
      fix: 'edits.json',
      inputs: ['第二张.PNG', 'one page.jpg', 'source.pptx'],
    },
  )
  assert.equal(parseArgs(['--lang', 'zh', '--out', 'reviewed.PPTX', 'in.webp']).lang, 'zh')
})

test('one PDF or PPTX accepts up to ten one-based pages in the requested order', () => {
  assert.deepEqual(parseArgs([...args, 'workshop.PDF']), {
    lang: 'en',
    out: 'result.pptx',
    inputs: ['workshop.PDF'],
  })
  for (const file of ['slides.pdf', '旧课件.PPTX']) {
    assert.deepEqual(parseArgs([...args, '--pages', '2,4-6', file]).pages, [2, 4, 5, 6])
    assert.deepEqual(parseArgs([...args, file, '--pages', '200, 2-3, 1']).pages, [200, 2, 3, 1])
    assert.deepEqual(
      parseArgs([...args, file, '--pages', '191-200']).pages,
      [191, 192, 193, 194, 195, 196, 197, 198, 199, 200],
    )
  }
})

test('rejects mixed PDF inputs, ambiguous page targets and invalid page ranges', () => {
  for (const bad of [
    ['workshop.pdf', 'other.pdf'],
    ['slides.pptx', 'workshop.pdf'],
    ['workshop.pdf', 'input.png'],
    ['--pages', '2', 'img.png'],
    ['--pages', '2', 'input.pptx', 'img.jpg'],
    ['--pages', '2', 'input.pptx', 'other.pptx'],
    ['--pages', '2', '--pages', '1', 'input.pdf'],
  ])
    assert.throws(() => parseArgs([...args, ...bad]))
  for (const pages of [
    '',
    '0',
    '-1',
    '1.5',
    '2,,4',
    '2,',
    '-2',
    '2-',
    '4-2',
    '1,1',
    '1-3,3',
    '1-11',
    '2,5-14',
    '200-201',
    '201',
    '5foo',
    '2 4',
    '1e2',
    '1-999999999',
  ])
    assert.throws(() => parseArgs([...args, 'doc.pdf', '--pages', pages]))
})

test('offline renderer allows only local build resources and the PDF decoder assets', () => {
  const root = 'https://slidepeel.invalid/'
  for (const [file, type] of [
    ['index.html', 'text/html'],
    ['assets/pdf.worker.min-123.mjs', 'text/javascript'],
    ['ocr/eng.traineddata.gz', 'application/gzip'],
    ['pdf/cmaps/78-EUC-H.bcmap', 'application/octet-stream'],
    ['pdf/standard_fonts/FoxitDingbats.pfb', 'application/octet-stream'],
    ['pdf/standard_fonts/LiberationSans-Bold.ttf', 'font/ttf'],
    ['pdf/iccs/CGATS001Compat-v2-micro.icc', 'application/octet-stream'],
    ['pdf/wasm/jbig2.wasm', 'application/wasm'],
    ['pdf/wasm/jbig2_nowasm_fallback.js', 'text/javascript'],
  ])
    assert.equal(localAssetType(root + file), type)
  for (const url of [
    'https://example.com/assets/main.js',
    'http://slidepeel.invalid/assets/main.js',
    'file:///assets/main.js',
    root + 'pdf/unknown/extra.js',
    root + 'pdf/cmaps/extra.js',
    root + 'pdf/standard_fonts/more/font.ttf',
    root + 'pdf/wasm/%2Fexample.js',
    root + 'assets/document.pdf',
    root + 'examples/workshop.pdf',
  ])
    assert.equal(localAssetType(url), undefined)
})

test('invalid options fail before launching a browser', () => {
  for (const bad of [
    [],
    args,
    ['--lang', 'fr', '--out', 'out.pptx', 'pic.png'],
    ['--lang', 'zh', '--out', 'out.docx', 'pic.png'],
    [...args, 'bad.svg'],
    [...args, '--review', 'edits.txt', 'pic.png'],
    [...args, '--fix', '--review', 'x.json', 'pic.png'],
    [...args, 'pic.png', '--lang', 'zh'],
    [...args, 'pic.png', '--overwrite'],
    [...args, 'pic.png', '--out'],
    [...args, ...Array(11).fill('img.png')],
  ]) {
    assert.throws(() => parseArgs(bad))
  }
})

const fresh = {
  version: 1,
  lang: 'en',
  inputs: [{ name: 'input.png', sha256: 'abc' }],
  pages: [
    {
      page: 1,
      name: 'input.png',
      lines: [1, 2].map((line) => ({
        line,
        original: 'Repeat',
        text: 'Repeat',
        enabled: true,
        needsReview: false,
      })),
    },
  ],
}

test('corrections replace text or disable individual lines without mutating OCR results', () => {
  const edits = structuredClone(fresh)
  edits.pages[0].lines[0].text = '中文 & English ✨'
  edits.pages[0].lines[1].enabled = false
  assert.deepEqual(applyFix(fresh, edits), edits)
  assert.equal(fresh.pages[0].lines[0].text, 'Repeat')
  assert.equal(fresh.pages[0].lines[1].enabled, true)
})

test('corrections cannot switch the selected source pages even if every line is identical', () => {
  const review = structuredClone(fresh)
  review.inputs[0].name = 'course.pdf'
  review.pages = [4, 2].map((n, i) => ({
    ...structuredClone(fresh.pages[0]),
    name: 'course.pdf · ' + n,
    page: i + 1,
  }))
  const edits = structuredClone(review)
  edits.pages[1].lines[0].text = 'June 9, 2027'
  assert.deepEqual(applyFix(review, edits), edits)
  edits.pages[0].name = 'course.pdf · 2'
  edits.pages[1].name = 'course.pdf · 4'
  assert.throws(() => applyFix(review, edits), /Review mismatch/)
})

test('rejects stale OCR, reordered identical lines, bad edits and unexpected fields', () => {
  for (const mutate of [
    (doc) => {
      doc.lang = 'zh'
    },
    (doc) => {
      doc.inputs[0].sha256 = 'different'
    },
    (doc) => {
      doc.pages.push(doc.pages[0])
    },
    (doc) => {
      doc.pages[0].lines.reverse()
    },
    (doc) => {
      doc.pages[0].lines.pop()
    },
    (doc) => {
      doc.pages[0].lines[0].original = 'Wrong'
    },
    (doc) => {
      doc.pages[0].lines[0].enabled = 'false'
    },
    (doc) => {
      doc.pages[0].lines[0].unknown = true
    },
    ...['', ' ', 'a\nb', 'x'.repeat(501), '\ud800', null].map((value) => (doc) => {
      doc.pages[0].lines[0].text = value
    }),
  ]) {
    const edits = structuredClone(fresh)
    mutate(edits)
    assert.throws(() => applyFix(fresh, edits))
  }
})

test('the executable exposes usage and refuses an existing output before reading inputs', () => {
  const file = fileURLToPath(new URL('../scripts/peel.js', import.meta.url))
  const cli = (...argv) => spawnSync(process.execPath, [file, ...argv], { encoding: 'utf8' })
  const help = cli('--help')
  assert.equal(help.status, 0)
  assert.match(help.stdout, /--lang en\|zh/)
  assert.match(help.stdout, /--pages 2,4-6/)
  assert.match(help.stdout, /PDF/)
  const result = cli(
    '--lang',
    'en',
    '--out',
    file + '.pptx',
    '--review',
    fileURLToPath(new URL('../package.json', import.meta.url)),
    'nonexistent-test-input.png',
  )
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Refusing to overwrite/)
})
