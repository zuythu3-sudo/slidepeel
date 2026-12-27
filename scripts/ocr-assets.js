import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename } from 'node:path'
import { unzipSync } from 'fflate'

const require = createRequire(import.meta.url)
const fromTesseract = createRequire(require.resolve('tesseract.js'))
const output = new URL('../public/ocr/', import.meta.url)

// Tesseract v7 selects exactly one of these cores at runtime. Each JS file
// includes its WASM binary, so the separate .wasm files aren't needed.
const assets = [
  require.resolve('tesseract.js/dist/worker.min.js'),
  require.resolve('tesseract.js/dist/worker.min.js.LICENSE.txt'),
  require.resolve('tesseract.js/LICENSE.md'),
  fromTesseract.resolve('tesseract.js-core/LICENSE'),
  ...['', '-simd', '-relaxedsimd'].map((variant) =>
    fromTesseract.resolve(`tesseract.js-core/tesseract-core${variant}-lstm.wasm.js`),
  ),
  ...['eng', 'chi_sim'].map((lang) =>
    require.resolve(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`),
  ),
]

await mkdir(output, { recursive: true })
await Promise.all(assets.map((file) => copyFile(file, new URL(basename(file), output))))

// The PDF renderer requests fonts and decoder assets only when a page needs them.
// Keep the original license files alongside those assets in offline builds.
const pdf = new URL('../public/pdf/', import.meta.url)
await mkdir(pdf, { recursive: true })
for (const name of ['cmaps', 'standard_fonts', 'wasm', 'iccs', 'LICENSE']) {
  await cp(new URL('../node_modules/pdfjs-dist/' + name, import.meta.url), new URL(name, pdf), {
    recursive: true,
  })
}

// Only ship the public fixtures, never a user's local inputs or review file.
const examples = new URL('../public/examples/', import.meta.url)
await mkdir(examples, { recursive: true })
for (const file of [
  'editor-en.png',
  'future-forms.png',
  'date-only.pptx',
  'workshop.pdf',
  'picture-deck.pptx',
  'pick-zh.png',
  'workshop-editor-zh.png',
  'workshop-office-en.png',
  'workshop-office-zh.png',
  'workshop-zh.pptx',
]) {
  await copyFile(new URL('../examples/' + file, import.meta.url), new URL(file, examples))
}

// The middle view in each guide is the picture inside that guide's actual PPTX.
for (const [lang, file] of [['en', 'date-only.pptx'], ['zh', 'workshop-zh.pptx']]) {
  const parts = unzipSync(await readFile(new URL(file, examples)))
  await writeFile(new URL('background-' + lang + '.png', examples), parts['ppt/media/image-1-1.png'])
}
