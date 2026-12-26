import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    license: { fileName: 'licenses.txt' },
    rolldownOptions: {
      output: {
        // Python's simple server on Windows may send .mjs as text/plain.
        // The browser needs a JavaScript MIME type for the module worker.
        assetFileNames: ({ names }) =>
          names.some((name) => name.endsWith('.mjs'))
            ? 'assets/[name]-[hash].js'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
})
