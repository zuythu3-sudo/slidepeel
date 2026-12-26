const copy = {
  dateIntro: [
    'May 14 → June 9. Compare with Original, then export and edit the date in PowerPoint.',
    '5 月 14 日 → 6 月 9 日。切换「原图」对比，导出后在 PowerPoint 里再改日期。',
  ],
  tryOwn: ['Try your own screenshot', '试试自己的截图'],
  star: ['☆ Star on GitHub', '☆ 在 GitHub 点星'],
  report: ['Give feedback', '反馈问题'],
  verify: ['Open the PPTX and click the text to check it.', '打开 PPTX，点选文字检查排版。'],
  imageOnly: [
    'This file has no editable text. Select a line or mark an area to add one.',
    '此文件没有可编辑文字。勾选一行或框选文字后再导出。',
  ],
  tryDate: ['Try the date change', '试试只改日期'],
  source: ['Example PNG', '示例原图 PNG'],
  output: ['Example PPTX', '示例成品 PPTX'],
  copy: ['Copy public demo link', '复制公开示例链接'],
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
  note: [
    'Drop PNG, JPG, WebP or image-only PPTX files here. You can also paste with Ctrl / ⌘ + V.',
    '拖入 PNG、JPG、WebP 或纯图片型 PPTX 文件，也可以用 Ctrl / ⌘ + V 粘贴截图。',
  ],
  example: ['Reload example', '载入示例'],
  help: ['File limits, privacy & how it works', '文件限制、隐私与使用说明'],
  downloadEditor: ['Download the offline editor', '下载单文件离线版'],
  downloadNote: [
    'Open the HTML file in your browser and mark text by hand. No installation or OCR download.',
    '双击 HTML 文件即可手动框选，无需安装。这个版本不含自动识别。',
  ],
  limits: [
    'Open up to 10 slides, 30 MB total. PPTX import accepts one uncropped full-slide PNG or JPEG per page. Export creates a new deck, without notes, animations or masters. Large images are scaled to 2560 px and 4 MP per page. Choose English or Chinese + English before opening. Only checked lines are replaced. Charts and photos stay in the background. Fonts and placement are estimates.',
    '一次最多 10 页、合计 30 MB。PPTX 仅支持每页一张未裁剪的全屏 PNG 或 JPEG。导出会新建文件，不保留备注、动画和母版。大图限制为长边 2560 像素、单页 400 万像素。打开前可选择英文或中英混合识别。只替换勾选的文字，图表和照片保留在底图上。字体和位置为估算值。',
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
    'Uncheck a line to keep the original pixels. Click any text box to edit it.',
    '取消勾选可保留原图，点选任意文字框即可修改。',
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
    'Use up to 10 slides, 30 MB total. Choose PNG, JPEG, WebP or an image-only PPTX.',
    '一次最多 10 页、共 30 MB。支持 PNG、JPEG、WebP 和纯图片型 PPTX。',
  ],
  badDeck: [
    'Only simple image decks are supported. Try a screenshot of the slide instead.',
    '只支持每页一张全屏图片的简单 PPTX，可改用幻灯片截图。',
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

if (import.meta.env.SLIDEPEEL_PORTABLE) {
  copy.local = ['Offline · Manual editing', '离线版 · 手动框选']
  copy.subtitle = [
    'Paste a screenshot, draw a box around one line and type its replacement.',
    '粘贴截图，框住要改的一行，输入新文字。',
  ]
  copy.skipped = copy.manualIntro
  copy.limits = [
    'Open up to 10 slides, 30 MB total. Each PPTX page must contain a single uncropped full-slide PNG or JPEG. Large images are scaled to 2560 px and 4 MP per page. A new presentation is created without notes, animations or masters.',
    '一次最多 10 页、合计 30 MB。PPTX 每页须为一张未裁剪的全屏 PNG 或 JPEG。长边最多 2560 像素，每页最多 400 万像素。导出为新文件，不保留备注、动画或母版。',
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
  document.getElementById('language').value = zh ? 'chi_sim+eng' : 'eng'
}
