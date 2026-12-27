// Only the full, single-file build defines this asset table. Return fresh bytes
// because PDF.js can transfer the underlying buffer to its worker.
export function embedded(name) {
  const data = __SLIDEPEEL_DATA__[name]
  if (typeof data !== 'string') throw new Error('Missing offline asset: ' + name)
  return Uint8Array.fromBase64
    ? Uint8Array.fromBase64(data)
    : Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
}

export function scriptURL(...parts) {
  return URL.createObjectURL(new Blob(parts, { type: 'text/javascript' }))
}

// Only the loadLanguage job takes model objects. Initialization needs plain
// codes in Tesseract.js 7. Keep this adapter inside the dedicated OCR worker.
export function ocrWorkerURL(codes) {
  const models = {}
  for (const code of codes.split('+')) models[code] = __SLIDEPEEL_DATA__[code + '.traineddata.gz']
  return scriptURL(
    embedded('tesseract-core-lstm.wasm.js'),
    '\n;const localModels = ' + JSON.stringify(models) + ';\n',
    `self.addEventListener('message', ({ data: job }) => {
      if (job.action !== 'loadLanguage') return
      job.payload.langs = Object.entries(localModels).map(([code, model]) => ({
        code, data: Uint8Array.fromBase64
          ? Uint8Array.fromBase64(model)
          : Uint8Array.from(atob(model), ch => ch.charCodeAt(0))
      }))
    });\n`,
    embedded('worker.min.js'),
  )
}
