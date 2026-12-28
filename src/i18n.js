const copy = {
  chartLink: ['Screenshot → editable chart ↗', '截图转可编辑图表 ↗'],
  dateIntro: [
    'May 14 → June 9. Compare with Original, then export and edit the date in PowerPoint.',
    '5 月 14 日 → 6 月 9 日。切换「原图」对比，导出后在 PowerPoint 里再改日期。',
  ],
  tryOwn: ['Fix one line in your own file', '用自己的文件试改一行'],
  single: ['Pick a line after OCR', '识别后点选要改的行'],
  singleIntro: [
    'Open your file or paste a screenshot, then click the line to change. The rest stays in the image.',
    '打开文件或粘贴截图，点一下要改的文字。其余内容保留在底图上。',
  ],
  chooseFirst: [
    'Click a line on the slide or in the list to edit it. Other lines stay in the picture.',
    '在图片或列表里点选要改的一行，其他文字保留原样。',
  ],
  firstHint: [
    'Nothing selected yet. Click a line, or mark an area if OCR missed it.',
    '还没选中文字。点选一行即可编辑，漏识别时可手动框选。',
  ],
  star: ['☆ Star on GitHub', '☆ 在 GitHub 点星'],
  report: ['Give feedback', '反馈问题'],
  verify: ['Open the PPTX and click the text to check it.', '打开 PPTX，点选文字检查排版。'],
  imageOnly: [
    'This file has no editable text. Select a line or mark an area to add one.',
    '此文件没有可编辑文字。勾选一行或框选文字后再导出。',
  ],
  tryDate: ['Try the date change', '试试只改日期'],
  tryPdf: ['Try a two-page PDF', '试用两页 PDF'],
  tryDeck: ['Try a three-slide PPTX', '试用三页 PPTX'],
  pickPages: ['Choose pages', '选择页面'],
  pageRange: ['Page range', '浏览页码'],
  pages: ['pages', '页'],
  pickNote: [
    'Pick up to 10 pages. Only these pages will be exported, in their original order.',
    '最多选 10 页。导出只包含选中的页面，按原顺序排列。',
  ],
  pickDeckNote: [
    'Choose up to 10 slides to edit. If every slide is a single supported picture, you can export the whole deck after editing.',
    '只选要改的页面，最多 10 页。若每页都是一张符合要求的图片，打开后可勾选「导出全部」保留其余页。',
  ],
  picked: ['Selected', '已选'],
  unavailable: ['Unavailable', '无法打开'],
  previewError: [
    'Some pages cannot be read. You can still select the others or paste a screenshot.',
    '部分页面无法读取，仍可选择其他页面，或改用截图。',
  ],
  openPages: ['Open selection', '打开所选页'],
  pdfUnavailable: [
    'Use the full editor for PDF, or paste a screenshot here.',
    '单文件版可粘贴截图。请使用完整版打开 PDF。',
  ],
  onePdf: ['Open one PDF at a time.', '请单独打开一个 PDF 文件。'],
  pageBounds: [
    'Choose 1–10 distinct pages from the document with --pages.',
    '请用 --pages 指定文档内 1 至 10 个不重复的页码。',
  ],
  badPdf: [
    'Cannot open this PDF. Try an unlocked document with 1–200 pages, or paste a screenshot.',
    '无法打开此 PDF。请使用 1 至 200 页的未加密文档，或粘贴截图。',
  ],
  lockedPdf: ['This PDF needs a password. Try a screenshot instead.', '此 PDF 需要密码，请改用截图。'],
  source: ['Example PNG', '示例原图 PNG'],
  output: ['Example PPTX', '示例成品 PPTX'],
  copy: ['Copy public demo link', '复制公开示例链接'],
  guide: ['How to edit a picture slide', '图片型 PPT 改字教程'],
  copied: [
    'Copied the public example link. No slide content is included.',
    '已复制公开示例链接，不含你的文件或文字。',
  ],
  manualCopy: ['Copy this public example link', '复制这个公开示例链接'],
  only: ['Only this line', '仅改此行'],
  feedback: ['Share a result on GitHub ↗', '在 GitHub 上反馈使用效果 ↗'],
  local: ['Processed on your device', '文件在本机处理'],
  headline: ['Edit the text in a slide image.', '把截图文字变成 PPT 文本框'],
  subtitle: [
    'Paste a screenshot, fix a line and export editable PowerPoint text.',
    '粘贴截图，点选要改的文字，导出后可在 PowerPoint 里继续编辑。',
  ],
  open: ['Open files', '打开文件'],
  manual: ['Skip OCR on import and mark by hand', '导入时跳过 OCR，手动框选'],
  manualIntro: [
    'Draw a box around one line, then type the replacement text.',
    '拖动框住一行文字，再输入替换内容。',
  ],
  skipped: [
    'OCR skipped. To detect lines automatically, choose a language above and click Scan text.',
    '已跳过 OCR。如需自动识别，在上方选择语言后点击「识别本页」。',
  ],
  startDrawing: [
    'Choose Mark text area to draw a box around one line.',
    '点「框选文字」，拖动框住一行字。',
  ],
  scanPage: ['Scan text', '识别本页'],
  sample: ['Example', '示例'],
  original: ['Original', '原图'],
  edit: ['Edit', '编辑'],
  draw: ['Mark text area', '框选文字'],
  scan: ['Re-scan', '重新识别'],
  lines: ['Text layers', '文字图层'],
  replace: ['Edit text', '修改文字'],
  reset: ['Reset line', '还原此行'],
  save: ['Export PowerPoint', '导出 PowerPoint'],
  pictureLimit: [
    'Each other slide needs one large picture on white. Notes, animations and masters are omitted.',
    '其余页也须为单张大图，可有白边。新文件不含备注、动画和母版。',
  ],
  cannotInclude: [
    'Cannot keep other slides. Check for mixed content or more than 30 MB of pictures. Uncheck to export selected pages.',
    '无法保留其余页。请检查是否有多对象页面或图片合计超过 30 MB。取消勾选即可只导出所选页。',
  ],
  savePng: ['Save PNG', '保存本页 PNG'],
  copyPng: ['Copy image', '复制本页图片'],
  copiedPng: ['Current page copied as an image.', '已将本页复制为图片。'],
  copyFailed: [
    'Cannot copy here. Choose Save PNG to get the image.',
    '无法写入剪贴板，请保存本页 PNG。',
  ],
  saveFailed: ['Could not save this image. Try a smaller page.', '图片保存失败，请改用更小的页面。'],
  moveLine: [
    'Drag to move. Use arrow keys for a precise adjustment.',
    '拖动文字可移动位置，方向键可微调。',
  ],
  restorePosition: ['Reset position', '还原位置'],
  note: [
    'Drop a PDF, image-only PPTX, PNG, JPG or WebP. Paste a screenshot with Ctrl / ⌘ + V.',
    '拖入 PDF、纯图片型 PPTX、PNG、JPG 或 WebP，也可以用 Ctrl / ⌘ + V 粘贴截图。',
  ],
  example: ['Reload example', '载入示例'],
  help: ['File limits, privacy & how it works', '文件限制、隐私与使用说明'],
  downloadFull: ['Download with OCR and PDF', '下载离线完整版（OCR 和 PDF）'],
  downloadEditor: ['Manual editor', '手动版'],
  downloadNote: [
    'Open either HTML file in a desktop browser. The smaller manual edition skips OCR and PDF.',
    '双击 HTML 文件，在电脑浏览器中打开。较小的手动版不含自动识别和 PDF。',
  ],
  limits: [
    'Open one PDF or picture-only PPTX of up to 200 pages to edit 1–10 pages. Limit 30 MB total. PDFs are rendered as images. Each PPTX slide needs one uncropped PNG or JPEG covering at least half its width and height. White margins are supported. Export omits notes, animations and masters. Check fonts and placement.',
    '单独打开 200 页以内的 PDF 或纯图片型 PPTX，可选 1 至 10 页。文件合计不超过 30 MB。PDF 按图片处理。所选 PPTX 页面须为一张未裁剪的 PNG 或 JPEG，宽和高各占页面的一半以上，可有白边。新文件不保留备注、动画和母版。请校对字体与位置。',
  ],
  privacy: [
    'OCR runs in your browser. The browser downloads the engine and language files from this site on first use. No slide data is sent. Edits disappear when you reload or open new files. The example has pre-marked text. Use Re-scan to test OCR.',
    '文字识别在浏览器内进行。首次使用从本站加载引擎和语言包，幻灯片内容不会上传。刷新或打开新文件后当前编辑会消失。示例已预先标注文字，可点重新识别测试效果。',
  ],
  drop: ['Drop to open', '松开打开文件'],
  wait: ['Working locally in this browser…', '正在浏览器内处理…'],
  scanStep: ['Reading text', '正在识别文字'],
  saving: ['Building PowerPoint…', '正在生成 PowerPoint…'],
  loading: ['Opening slides…', '正在打开幻灯片…'],
  selectAll: ['Select all', '全部勾选'],
  selectNone: ['Clear all', '全不选'],
  helpLine: [
    'Click a line to edit it, or drag it to move. Uncheck it to keep the original.',
    '点选文字可修改，拖动可调整位置。取消勾选可保留原图。',
  ],
  switchLine: [
    'To switch lines, click the original text in the image and choose “Only this line”.',
    '想换一行？点选图片中的原文，再点「仅改此行」。',
  ],
  pickLine: ['Select original text without changing the slide.', '选中原文，暂不修改幻灯片。'],
  complex: [
    'Check for traces of old text on this background. Uncheck to keep the original.',
    '此处背景较复杂，请检查文字残影。取消勾选可保留原图。',
  ],
  uncertain: ['Low OCR confidence. Check this line before export.', '识别把握较低，请在导出前校对。'],
  clipped: [
    'Text crosses the page edge. Move it or reduce the font size.',
    '文字超出页面边缘，请移动文字或缩小字号。',
  ],
  overflow: [
    'Text may run past the original area. Try a smaller size.',
    '文字可能超出原区域，建议调小字号。',
  ],
  muted: [
    'Choose “Only this line” to switch. To keep other edits too, check this line’s box.',
    '点「仅改此行」切换。想同时保留其他行的修改，勾选此行即可。',
  ],
  none: [
    'No text found. Mark an area to type a replacement or change OCR language and re-scan.',
    '没有找到文字。可以框选区域手动改字，也可以切换语言后重新识别。',
  ],
  marking: ['Drag a tight rectangle around one line of text.', '拖动鼠标框住一行文字，尽量贴近字边。'],
  blank: ['Erase only', '仅擦除'],
  newLine: ['Replacement text', '替换文字'],
  cancel: ['Cancel', '取消'],
  confirm: ['Replace your edits with new slides?', '打开新文件会覆盖当前修改，继续吗？'],
  rescan: ['Re-scan this page and discard its edits?', '重新识别此页并放弃本页修改？'],
  limit: [
    'Import up to 10 pages, 30 MB total. For page selection, open a single file.',
    '每次处理最多 10 页、合计 30 MB。想挑选页面时，请单独打开一个文件。',
  ],
  badDeck: [
    'Use one large picture per slide. White margins are OK. For mixed slides, paste a screenshot.',
    '每页需要一张大图，可有白边。页面包含多个对象时，可改用截图。',
  ],
  badImage: [
    'Could not open that image. Try a smaller PNG or JPG.',
    '无法打开图片，请尝试较小的 PNG 或 JPG。',
  ],
  fail: [
    'OCR failed to load or run. Mark a text area manually or try again.',
    '识别未成功，可手动框选文字或重试。',
  ],
  outputError: [
    'Export failed. Try fewer images or reload after saving your edits.',
    '导出失败，请减少图片数量后重试。',
  ],
  empty: [
    'No editable text selected. Export an image-only file?',
    '没有选中可编辑文字，仍要导出纯图片文件吗？',
  ],
  page: ['Slide', '幻灯片'],
  check: ['Check', '复核'],
  remove: ['Remove area', '移除选区'],
}

if (import.meta.env.SLIDEPEEL_BUNDLED) {
  copy.local = ['Offline · OCR and PDF', '离线版 · 识别与 PDF']
  copy.privacy = [
    'This HTML includes the PDF reader and English and Simplified Chinese OCR. Files stay on this device. Export before closing or reloading. The guide and GitHub links need internet access.',
    '此文件内置 PDF 阅读器和中英文识别模型。课件在本机处理，关闭或刷新前请先导出。在线教程和 GitHub 链接需要联网。',
  ]
}

if (import.meta.env.SLIDEPEEL_PORTABLE) {
  copy.note = [
    'Drop an image or picture-only PPTX, or paste a screenshot. Use the full editor for PDF.',
    '拖入图片、纯图片型 PPTX 或粘贴截图。需要导入 PDF 时，请使用完整版。',
  ]
  copy.local = ['Offline · Manual editing', '离线版 · 手动框选']
  copy.subtitle = [
    'Paste a screenshot, draw a box around one line and type its replacement.',
    '粘贴截图，框住要改的一行，输入新文字。',
  ]
  copy.skipped = copy.manualIntro
  copy.limits = [
    'Edit up to 10 slides, 30 MB total input. Each PPTX page needs a single uncropped PNG or JPEG covering at least half its width and height. White margins are supported. Edited pages are scaled to 2560 px and 4 MP. The new deck omits notes, animations and masters.',
    '一次最多编辑 10 页，输入合计不超过 30 MB。PPTX 每页须为一张未裁剪的 PNG 或 JPEG，宽和高各占页面的一半以上，可有白边。编辑页长边最多 2560 像素，每页最多 400 万像素。新文件不保留备注、动画或母版。',
  ]
  copy.privacy = [
    'This file works offline. The example is pre-marked. Draw your own boxes on new images. For automatic recognition use the full edition. Export before closing this page or opening another file.',
    '本文件可离线运行。示例已预先标注，导入新图片后请手动框选。需要自动识别时请用完整版。关闭页面或打开新文件前请先导出。',
  ]
}

let zh =
  new URLSearchParams(location.search).get('lang') === 'zh' ||
  (!location.search.includes('lang=') && navigator.language.startsWith('zh'))
export const t = (key) => copy[key][+zh]
export const keepSlides = (count) =>
  zh ? `导出全部 ${count} 页，保留其余页图片` : `Export all ${count} slides with the other pictures intact`
export const onlyLabel = (slide) => (zh ? `第 ${slide} 页仅改此行` : `Slide ${slide} · only this line`)
export const summary = (pages, boxes) =>
  zh
    ? `已生成 ${pages} 页 PPTX，含 ${boxes} 个文本框`
    : `PPTX ready · ${pages} slide${pages === 1 ? '' : 's'} · ${boxes} text box${boxes === 1 ? '' : 'es'}`
export function translate(toggle = false) {
  if (toggle) zh = !zh
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t)
  document.getElementById('locale').textContent = zh ? 'English' : '中文'
  const base = import.meta.env.SLIDEPEEL_PORTABLE || import.meta.env.SLIDEPEEL_BUNDLED
    ? 'https://zuythu3-sudo.github.io/slidepeel/'
    : './'
  document.getElementById('guide').href = base + (zh ? 'zh.html' : 'fix-slide-text.html')
  document.getElementById('chart-link').href = base + 'chart.html?lang=' + (zh ? 'zh' : 'en')
  document.getElementById('language').value = zh ? 'chi_sim+eng' : 'eng'
}
