// Fictional retail example. Run from the repository root.
import PptxGenJS from 'pptxgenjs'
import { writeFile } from 'node:fs/promises'
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate'
const ppt = new PptxGenJS()
ppt.layout = 'LAYOUT_WIDE'
ppt.author = 'SlidePeel'
ppt.title = 'June • Store review'
const labels = ['North', 'East', 'West'],
  values = [48000, 32000, 20000],
  revised = [29000, 45000, 26000]
const ink = '12302D',
  paper = 'F4F5EF',
  teal = '227364',
  lime = 'C8FC89'
const s = ppt.addSlide()
s.background = { color: paper }
function txt(str, x, y, w, h, size, opts = {}) {
  s.addText(str, {
    x,
    y,
    w,
    h,
    fontSize: size,
    fontFace: 'Arial',
    margin: 0,
    color: ink,
    bold: true,
    ...opts,
  })
}
txt('RETAIL    /    06     •     DEMO DATA', 0.65, 0.44, 6, 0.35, 12, { color: teal })
txt('STORE REVIEW     /     JUNE', 7.1, 0.44, 5.5, 0.35, 12, { color: teal, align: 'right' })
s.addShape(ppt.ShapeType.line, { x: 0.65, y: 1, w: 12, h: 0, line: { color: teal, width: 1 } })
txt('Sales by store', 0.6, 1.32, 11.2, 0.8, 38)
txt('Monthly revenue in USD', 0.65, 2.24, 9, 0.36, 17, { color: teal, bold: false })
s.addChart(ppt.ChartType.bar, [{ name: 'Sales', labels, values }], {
  x: 0.44,
  y: 2.95,
  w: 6.88,
  h: 3.69,
  barDir: 'col',
  barGrouping: 'clustered',
  chartColors: [teal],
  showLegend: false,
  showValue: true,
  dataLabelFormatCode: '#,##0',
  dataLabelColor: ink,
  dataLabelFormatBold: true,
  dataLabelFormatFontSize: 16,
  dataLabelPosition: 'outEnd',
  showTitle: false,
  valAxisMinVal: 0,
  valAxisMaxVal: 60000,
  catAxisLabelFontSize: 15,
  catAxisLabelColor: ink,
  valGridLine: { color: 'DAE3DC' },
  valAxisLabelColor: teal,
})
const rows = [
  ['Store', 'Sales', 'Target'],
  ...labels.map((x, i) => [
    x,
    values[i].toLocaleString('en-US'),
    ['40,000', '35,000', '25,000'][i],
  ]),
]
s.addTable(
  rows.map((row, i) =>
    row.map((text, j) => ({
      text,
      options: {
        bold: !i || j === 1,
        color: i ? ink : 'FFFFFF',
        fill: i ? (j === 1 ? lime : 'FFFFFF') : ink,
      },
    })),
  ),
  {
    x: 7.65,
    y: 3.05,
    w: 5,
    h: 3.32,
    rowH: 0.83,
    margin: 0.06,
    fontSize: 15,
    fontFace: 'Arial',
    align: 'center',
    border: { type: 'solid', color: paper, pt: 2 },
    autoPage: false,
  },
)
txt('Check the leading store before signing off.', 0.66, 6.88, 11, 0.25, 12, { color: teal })
const data = new Uint8Array(await ppt.write({ outputType: 'arraybuffer', compression: true }))
await writeFile('examples/stores.pptx', data)
const parts = unzipSync(data)
const book = unzipSync(parts[Object.keys(parts).find((k) => k.endsWith('.xlsx'))])
const k = 'xl/worksheets/sheet1.xml'
let xml = strFromU8(book[k])
values.forEach((v, i) => {
  xml = xml.replace('<v>' + v + '</v>', '<v>' + revised[i] + '</v>')
})
book[k] = strToU8(xml)
await writeFile('examples/stores.xlsx', zipSync(book))
