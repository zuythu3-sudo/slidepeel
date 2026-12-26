// Generate a local two-page practice PDF. Both slides are raster images, so
// selecting the date requires OCR or drawing a box, just like a flattened deck.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import config from '../playwright.config.js'

const poster = await readFile(new URL('../examples/future-forms.png', import.meta.url))
const folder = new URL('../examples/', import.meta.url)
const browser = await chromium.launch(config.use.launchOptions)
try {
  const page = await browser.newPage({ offline: true })
  await page.setContent(`
    <title>SlidePeel workshop</title>
    <style>
      @page { size: 1600px 900px; margin: 0 }
      body { margin: 0 }
      img { display: block; width: 1600px; height: 900px }
      img + img { break-before: page }
    </style>
  `)
  await page.evaluate(
    async (posterURL) => {
      const canvas = document.createElement('canvas')
      canvas.width = 1600
      canvas.height = 900
      const ctx = canvas.getContext('2d')
      const ink = '#152039',
        paper = '#fff4dd',
        blue = '#3433cc',
        coral = '#ff5529'
      function label(text, x, y, font, color = ink) {
        ctx.fillStyle = color
        ctx.font = font + 'px Arial, sans-serif'
        ctx.fillText(text, x, y)
      }
      ctx.fillStyle = paper
      ctx.fillRect(0, 0, 1600, 900)
      ctx.fillStyle = ink
      ctx.fillRect(82, 88, 32, 32)
      label('SLIDEPEEL   /   WORKSHOP', 140, 118, 'bold 36')
      label('Change the', 74, 335, 'bold 130')
      label('date.', 74, 466, 'bold 130')
      label('On page 2, replace the date with', 82, 588, '44')
      label('June 9, 2027', 78, 694, 'bold 92', blue)
      label('Keep the title and city in the image.', 82, 796, '44')

      // A stack of tear-off calendar pages echoes the poster's folded ribbon.
      ctx.fillStyle = blue
      ctx.fillRect(920, 0, 680, 900)
      ctx.lineWidth = 3
      ctx.strokeStyle = blue
      for (let i = 13; i >= 0; i--) {
        ctx.fillStyle = i ? '#a598fa' : paper
        ctx.beginPath()
        ctx.roundRect(1010 + 7 * i, 194 + 7 * i, 410, 418, 28)
        ctx.fill()
        ctx.stroke()
      }
      ctx.fillStyle = coral
      ctx.beginPath()
      ctx.roundRect(1012, 196, 406, 106, [26, 26, 0, 0])
      ctx.fill()
      ctx.textAlign = 'center'
      label('JUNE', 1215, 269, 'bold 56')
      label('09', 1215, 548, 'bold 256')

      for (const url of [canvas.toDataURL(), posterURL]) {
        const img = new Image()
        img.src = url
        await img.decode()
        document.body.append(img)
      }
    },
    'data:image/png;base64,' + poster.toString('base64'),
  )
  const pdf = await page.pdf({ preferCSSPageSize: true, tagged: false })
  await mkdir(folder, { recursive: true })
  await writeFile(new URL('workshop.pdf', folder), pdf)
  console.log('Built examples/workshop.pdf (%d bytes)', pdf.length)
} finally {
  await browser.close()
}
