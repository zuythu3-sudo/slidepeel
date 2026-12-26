// A second, in-memory Vite build. Never empty dist or embed files supplied by users.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = new URL('../', import.meta.url)
const { output } = await build({
  root: fileURLToPath(root),
  configFile: false,
  base: './',
  logLevel: 'warn',
  define: { 'import.meta.env.SLIDEPEEL_PORTABLE': 'true' },
  build: {
    write: false,
    copyPublicDir: false,
    target: 'es2022',
    cssCodeSplit: false,
    modulePreload: false,
    license: { fileName: 'licenses.txt' },
    rolldownOptions: { output: { codeSplitting: false } },
  },
})

function single(suffix) {
  const files = output.filter((file) => file.fileName.endsWith(suffix))
  assert.equal(files.length, 1, 'Expected a single ' + suffix + ' output')
  return files[0]
}

const chunk = single('.js')
assert(
  !Object.keys(chunk.modules).some((name) =>
    /tesseract|pdfjs-dist|[/\\]src[/\\](ocr|pdf)\.js$/.test(name),
  ),
  'Unexpected OCR or PDF module',
)
const js = chunk.code.replace(/\r\n?/g, '\n').replace(/<\/script/gi, '<\\/script')
const hash = createHash('sha256').update(js).digest('base64')
const csp = `default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash}'; img-src data: blob:; style-src 'unsafe-inline'`
const css = single('.css').source
const license = await readFile(new URL('LICENSE', root), 'utf8')
const notices = (license + '\n' + single('licenses.txt').source)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')

// Callbacks preserve dollar signs in bundled JavaScript and CSS. A hash allows
// only this build's inline module, and the document cannot make fetch requests.
let html = single('index.html')
  .source.replace(/<p id="portable"[^>]*>[\s\S]*?<\/p>/, '')
  .replace(
    /<meta\s+http-equiv="Content-Security-Policy"[^>]*>/i,
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
  )
  .replace(
    /<script type="module"[^>]* src="[^"]+"><\/script>/,
    () => `<script type="module">${js}</script>`,
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(
    '</main>',
    () =>
      `<details><summary>Licenses · 许可证</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${notices}</pre></details></main>`,
  )

async function embed(href, source, mime) {
  const bytes = await readFile(new URL(source, root))
  html = html.replaceAll('"' + href + '"', `"data:${mime};base64,${bytes.toString('base64')}"`)
}

await embed('./mark.svg', 'public/mark.svg', 'image/svg+xml')
for (const [file, mime] of [
  ['future-forms.png', 'image/png'],
  ['date-only.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
]) {
  const href = './examples/' + file
  html = html.replaceAll(`href="${href}" download`, `href="${href}" download="${file}"`)
  await embed(href, 'examples/' + file, mime)
}
assert(html.includes(csp), 'Missing portable CSP')
assert(!/(?:href|src)="\.\//.test(html), 'Unexpected relative resource in portable document')
const folder = new URL('dist/', root)
await mkdir(folder, { recursive: true })
await writeFile(new URL('SlidePeel.html', folder), html)
console.log('Built dist/SlidePeel.html (%d bytes)', Buffer.byteLength(html))
