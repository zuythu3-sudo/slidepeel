import pptxgen from 'pptxgenjs'
import { zipSync, unzipSync, strFromU8, strToU8 } from 'fflate'
import { writeFile } from 'node:fs/promises'
const d = new pptxgen()
d.layout = 'LAYOUT_WIDE'
d.author = 'SlidePeel'
d.title = 'Relay / June operations'
const ink = '122D29',
  mint = 'C2FA79',
  deep = '24655B',
  paper = 'F4F5EF',
  gray = '65817D'
const txt = (s, text, x, y, w, h, size, opts = {}) =>
  s.addText(text, {
    x,
    y,
    w,
    h,
    color: ink,
    fontSize: size,
    fontFace: 'Arial',
    margin: 0,
    align: 'left',
    bold: true,
    ...opts,
  })
const box = (s, x, y, w, h, color) =>
  s.addShape(d.ShapeType.rect, { x, y, w, h, fill: { color }, line: { transparency: 100 } })
function slide(n, name, dark = false) {
  const s = d.addSlide()
  s.background = { color: dark ? ink : paper }
  const c = dark ? mint : deep
  for (let i = 0; i < 3; i++) box(s, 0.65 + i * 0.09, 0.64 - 0.06 * i, 0.065, 0.13 + 0.06 * i, c)
  txt(s, 'RELAY    /    OPERATIONS', 1, 0.47, 5, 0.34, 13, { color: c })
  txt(s, name, 7, 0.47, 5.55, 0.34, 13, { align: 'right', color: c })
  box(s, 0.65, 1.03, 11.92, 0.015, c)
  txt(s, 'NORTH DIVISION     /     H1     •     DEMO DATA', 0.67, 6.77, 8, 0.32, 11, { color: c })
  txt(s, '0' + n + '    /    04', 10, 6.77, 2.55, 0.32, 11, { color: c, align: 'right' })
  return s
}
const a = slide(1, 'JUNE   /   BRIEF', true)
txt(a, 'June orders', 0.63, 1.58, 10, 0.65, 34, { color: 'FFFFFF' })
txt(a, '3,840', 0.55, 2.25, 9.1, 2.15, 130, { color: mint })
txt(a, 'Orders shipped this month', 0.72, 4.75, 8, 0.55, 22, { color: 'DDF2E4', bold: false })
for (let i = 0; i < 6; i++)
  a.addShape(d.ShapeType.ellipse, {
    x: 8.3 + i * 0.43,
    y: 2.06,
    w: 2.3,
    h: 3.38,
    fill: { color: ink, transparency: 100 },
    line: { color: i === 5 ? mint : '539182', width: 2.5 },
  })
const b = slide(2, 'SHIPPED ORDERS')
txt(b, 'Orders by month', 0.62, 1.32, 12, 0.75, 34)
const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
  values = [1260, 1720, 1550, 2620, 2450, 3840]
b.addChart(d.ChartType.bar, [{ name: 'Orders', labels, values }], {
  x: 0.56,
  y: 2.28,
  w: 12.02,
  h: 4.14,
  barDir: 'col',
  barGrouping: 'clustered',
  chartColors: [deep],
  showLegend: false,
  showValue: true,
  dataLabelFormatCode: '#,##0',
  dataLabelColor: ink,
  dataLabelFormatBold: true,
  dataLabelFormatFontSize: 14,
  dataLabelPosition: 'outEnd',
  showTitle: false,
  valAxisMinVal: 0,
  catAxisLabelFontSize: 13,
  catAxisLabelColor: ink,
  valGridLine: { color: 'DAE3DC' },
  valAxisLabelColor: gray,
})
const c = slide(3, 'SERVICE LEVELS')
txt(c, 'Dispatch ledger', 0.62, 1.32, 12, 0.75, 34)
const table = [
  ['Month', 'Orders', 'Returns', 'On time'],
  ['Apr', '2,620', '115', '98%'],
  ['May', '2,450', '103', '97%'],
  ['Jun', '3,840', '126', '99%'],
]
c.addTable(
  table.map((r, i) =>
    r.map((text, j) => ({
      text,
      options: {
        bold: i === 0 || j === 1,
        color: i === 0 ? 'FFFFFF' : ink,
        fill: i === 0 ? deep : i === 3 ? mint : 'FFFFFF',
      },
    })),
  ),
  {
    x: 0.68,
    y: 2.38,
    w: 11.96,
    h: 3.46,
    rowH: 0.85,
    fontFace: 'Arial',
    fontSize: 19,
    margin: 0.13,
    align: 'center',
    border: { type: 'solid', color: paper, pt: 2 },
    autoPage: false,
  },
)
const e = slide(4, 'CUSTOMER CARE')
txt(e, 'Customer care', 0.62, 1.32, 12, 0.75, 34)
box(e, 0.65, 2.44, 11.9, 3.2, 'F8DECA')
txt(e, '3,840', 1.04, 2.94, 5.7, 1.45, 76)
txt(e, 'Support tickets', 7, 3.04, 5, 1, 26)
txt(e, 'Separate team, separate measure.', 7, 4.05, 5.22, 0.64, 16, { bold: false })
const deck = new Uint8Array(await d.write({ outputType: 'arraybuffer', compression: true }))
await writeFile('examples/relay.pptx', deck)
const files = unzipSync(deck)
const book = unzipSync(files[Object.keys(files).find((k) => k.endsWith('.xlsx'))])
const key = 'xl/worksheets/sheet1.xml'
const xml = strFromU8(book[key])
if (!xml.includes('<v>3840</v>')) throw Error('Unexpected workbook')
book[key] = strToU8(xml.replace('<v>3840</v>', '<v>5260</v>'))
await writeFile('examples/june.xlsx', zipSync(book))
