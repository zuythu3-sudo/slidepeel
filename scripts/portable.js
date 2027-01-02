// A second, in-memory Vite build. Never empty dist or embed files supplied by users.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = new URL('../', import.meta.url)
const full = process.argv.includes('--full')
const chart = process.argv.includes('--chart')
const relay = process.argv.includes('--relay')
const page = relay ? 'relay.html' : chart ? 'chart.html' : 'index.html'
const { output } = await build({
  root: fileURLToPath(root),
  configFile: false,
  base: './',
  logLevel: 'warn',
  define: {
    'import.meta.env.SLIDEPEEL_PORTABLE': String(!full),
    'import.meta.env.SLIDEPEEL_BUNDLED': String(full),
  },
  build: {
    write: false,
    copyPublicDir: false,
    target: 'es2022',
    cssCodeSplit: false,
    modulePreload: false,
    license: { fileName: 'licenses.txt' },
    rolldownOptions: {
      ...(chart || relay ? { input: fileURLToPath(new URL(page, root)) } : {}),
      output: { codeSplitting: false },
    },
  },
})

function single(suffix) {
  const files = output.filter((file) => file.fileName.endsWith(suffix))
  assert.equal(files.length, 1, 'Expected a single ' + suffix + ' output')
  return files[0]
}

const chunk = single('.js')
assert(
  full ||
    !Object.keys(chunk.modules).some((name) =>
      /tesseract|pdfjs-dist|[/\\]src[/\\](ocr|pdf)\.js$/.test(name),
    ),
  'Unexpected OCR or PDF module',
)
const extraLicenses = []
async function offlineData() {
  const data = {}
  async function include(name, file) {
    const bytes = await readFile(new URL(file, root))
    if (/LICENSE/.test(name)) extraLicenses.push(file, bytes.toString())
    else data[name] = bytes.toString('base64')
  }
  for (const name of [
    'eng.traineddata.gz',
    'chi_sim.traineddata.gz',
    'tesseract-core-lstm.wasm.js',
    'worker.min.js',
    'worker.min.js.LICENSE.txt',
    'LICENSE',
    'LICENSE.md',
  ])
    await include(name, 'public/ocr/' + name)
  await include('workshop.pdf', 'examples/workshop.pdf')
  await include('picture-deck.pptx', 'examples/picture-deck.pptx')
  const pdf = 'node_modules/pdfjs-dist/'
  // Chromium does not start module workers from a file: document with an
  // opaque blob origin. Bundle the same PDF.js worker as a classic script.
  const [
    {
      output: [worker],
    },
  ] = await build({
    configFile: false,
    logLevel: 'warn',
    define: { 'import.meta.url': 'self.location.href' },
    build: {
      write: false,
      copyPublicDir: false,
      target: 'es2022',
      lib: { entry: pdf + 'build/pdf.worker.min.mjs', name: 'pdfjsWorker', formats: ['iife'] },
    },
  })
  data['pdf.worker.js'] = Buffer.from(worker.code).toString('base64')
  await include('LICENSE', pdf + 'LICENSE')
  for (const dir of ['cmaps/', 'standard_fonts/', 'wasm/', 'iccs/']) {
    const folder = pdf + dir
    for (const name of (await readdir(new URL(folder, root))).sort()) {
      if (/^LICENSE|\.(bcmap|ttf|pfb|wasm|icc)$/.test(name))
        await include(dir + name, folder + name)
    }
  }
  return 'const __SLIDEPEEL_DATA__ = ' + JSON.stringify(data) + ';\n'
}
const js = ((full ? await offlineData() : '') + chunk.code)
  .replace(/\r\n?/g, '\n')
  .replace(/<\/script/gi, '<\\/script')
const hash = createHash('sha256').update(js).digest('base64')
const workers = full
  ? " 'wasm-unsafe-eval'; worker-src blob:; connect-src blob: data:; font-src data: blob:"
  : ''
const csp = `default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash}'${workers}; img-src data: blob:; style-src 'unsafe-inline'`
const css = single('.css').source
const license = await readFile(new URL('LICENSE', root), 'utf8')
const notices = [license, single('licenses.txt').source, ...extraLicenses]
  .join('\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')

// Callbacks preserve dollar signs in bundled JavaScript and CSS. A hash allows
// only this build's inline module. The full build can also load local blobs.
let html = single(page)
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
const name = relay ? page : chart ? 'chart.html' : full ? 'SlidePeel-Full.html' : 'SlidePeel.html'
await writeFile(new URL(name, folder), html)
// Keep the downloadable file self-contained. Only the hosted edition
// requests installation metadata, scoped to the monthly editor.
if (relay) {
  const app = new URL('monthly/', folder)
  await mkdir(app, { recursive: true })
  const hosted = html
    .replace(csp, csp.replace('img-src', "manifest-src 'self'; img-src 'self'"))
    .replace(
      '</head>',
      `  <meta name="theme-color" content="#115b4b">
    <link rel="manifest" href="./app.webmanifest">
    <link rel="icon" href="./icon-192.png">
    <link rel="apple-touch-icon" href="./icon-192.png">
  </head>`,
    )
  await writeFile(new URL('index.html', app), hosted)
}
console.log('Built dist/%s (%d bytes)', name, Buffer.byteLength(html))
