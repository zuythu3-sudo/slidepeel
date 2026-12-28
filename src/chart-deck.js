import PptxGenJS from 'pptxgenjs'
import { unzipSync } from 'fflate'

export const theme = ['5045D5', '097C72', 'D55728', '25599A']
export function palette(color) {
  return [color, color === theme[2] ? theme[3] : theme[2]]
}
export async function exportChart({ title, rows, kind, color, series }) {
  if (
    !rows ||
    rows.length < 2 ||
    rows.length > 40 ||
    (series &&
      (series.length !== 2 ||
        rows.length % 2 ||
        rows.length < 4 ||
        series.some((s) => !s.trim()))) ||
    !['bar', 'line'].includes(kind) ||
    !theme.includes(color) ||
    rows.some((x) => !Number.isFinite(x.value) || x.value < 0 || x.value > 1e12 || !x.label.trim())
  )
    throw Error('Check the data')
  const clean = (t) =>
    t
      .replace(/[\x00-\x1f\ufffe\uffff]/g, ' ')
      .trim()
      .slice(0, 90)
  const deck = new PptxGenJS()
  deck.author = 'SlidePeel'
  deck.layout = 'LAYOUT_WIDE'
  deck.title = clean(title)
  const slide = deck.addSlide()
  if (deck.title)
    slide.addText(deck.title, {
      x: 0.65,
      y: 0.34,
      w: 12,
      h: 0.8,
      fontFace: 'Arial',
      fontSize: 26,
      bold: true,
      color: '192238',
      margin: 0,
      fit: 'shrink',
    })
  slide.addChart(
    deck.ChartType[kind],
    (series || ['Value']).map((name, i) => {
      const data = series ? rows.filter((_, j) => j % 2 === i) : rows
      return {
        name: clean(name),
        labels: data.map((x) => clean(x.label)),
        values: data.map((x) => x.value),
      }
    }),
    {
      x: 0.5,
      y: deck.title ? 1.34 : 0.6,
      w: 12.25,
      h: deck.title ? 5.65 : 6.35,
      barDir: 'col',
      barGrouping: 'clustered',
      showLegend: !!series,
      legendPos: 'b',
      showTitle: false,
      showValue: rows.length <= 16,
      showLabel: false,
      dataLabelPosition: kind === 'bar' ? 'outEnd' : 't',
      dataLabelFormatCode: 'General',
      dataLabelColor: '26314D',
      dataLabelFormatBold: true,
      chartColors: series ? palette(color) : [color],
      catAxisLabelColor: '36435A',
      catAxisLabelFontSize: rows.length <= 10 ? 14 : 10,
      valGridLine: { color: 'E6E8EF', size: 0.7 },
      valAxisMinVal: 0,
      valAxisLabelColor: '60718A',

      valAxisLabelFormatCode: 'General',
      lineDataSymbol: 'circle',
      lineDataSymbolSize: 9,
      lineSize: 3,
      objectName: 'SlidePeel chart',
    },
  )
  // Keep the axis max automatic so values edited later in PowerPoint can grow.
  return new Uint8Array(await deck.write({ outputType: 'arraybuffer' }))
}
export function workbook(bytes) {
  const files = unzipSync(bytes)
  const name = Object.keys(files).find((n) => /^ppt\/embeddings\/[^/]+\.xlsx$/.test(n))
  if (!name) throw Error('Missing workbook')
  return files[name]
}
