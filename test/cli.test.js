import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { applyFix, parseArgs } from '../scripts/peel.js'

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
