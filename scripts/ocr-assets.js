import { copyFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename } from 'node:path'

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

// Only ship the public fixtures, never a user's local inputs or review file.
const examples = new URL('../public/examples/', import.meta.url)
await mkdir(examples, { recursive: true })
for (const file of ['editor-en.png', 'future-forms.png', 'date-only.pptx']) {
  await copyFile(new URL('../examples/' + file, import.meta.url), new URL(file, examples))
}
