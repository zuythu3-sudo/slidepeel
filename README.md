# SlidePeel

[Watch the 13-second demo](https://zuythu3-sudo.github.io/slidepeel/watch.html?lang=en) · Change 3,840 orders without touching 3,840 support tickets.

For recurring reports, open the [monthly editor](https://zuythu3-sudo.github.io/slidepeel/monthly/) and install from the browser menu where supported. Launching it requires a connection. For offline use, save the [single file](https://zuythu3-sudo.github.io/slidepeel/relay.html).

**Did June beat its target?** [Review the revised monthly slides](https://zuythu3-sudo.github.io/slidepeel/relay.html?demo=targets&lang=en). Orders move from 260 below target to 460 above. Uncheck the June target change and the gap jumps to 1,160.

Relay flags a change from below, on or above target in two-series charts with a shared category cell and a Target or Goal series. It also checks selected table rows with Actual and Target columns. Review the summary, status and percentages yourself before sending the deck.

**Both reports show $100,000. Which store actually leads?** [Check three stores](https://zuythu3-sudo.github.io/slidepeel/relay.html?demo=stores&lang=en) · [14-second walkthrough](https://zuythu3-sudo.github.io/slidepeel/stores-en.mp4) · [Original report](examples/stores.pptx) · [Revised sales](examples/stores.xlsx)

Compare the two versions. The total stays the same while the leading store changes. Deselect a single correction or leave a table row unsynced to see what a reviewer should catch. This fictional example adapts the [unchanged-total exercise idea](https://github.com/harvic/mianmi-ai-tutorials/issues/26) to a three-store monthly review.

**Relay · Update multiple metrics in an existing PowerPoint report.** Try three changes at once. May orders rise to 3,180, June orders to 5,260 and the June target to 4,800. Slide 4 has the same number for a different metric. It stays at 3,840.

[Open Relay](https://zuythu3-sudo.github.io/slidepeel/relay.html?lang=en) · [Original PPTX](examples/monthly.pptx) · [New Excel file](examples/revisions.xlsx) · [简体中文](README.zh-CN.md)

[![Three edits update three slides, leaving support tickets alone](examples/batch-en.gif)](https://zuythu3-sudo.github.io/slidepeel/relay.html?lang=en)

[Watch the demo](https://zuythu3-sudo.github.io/slidepeel/batch-en.mp4) · [Check the exported deck in PowerPoint](https://zuythu3-sudo.github.io/slidepeel/batch-updated.pptx) · [Share a result without sharing your deck](https://github.com/zuythu3-sudo/slidepeel/issues/1)

Open a trusted PPTX with a native chart. You can extract its embedded workbook, edit it in Excel and compare it locally. Relay checks the sheet, address, series and category. Compare a workbook or edit several values from the dropdown. Review each change, uncheck any you want to exclude, then save one PPTX. A new comparison replaces the list. On your files, text and table matches start unchecked. If two metrics claim the same occurrence, clear one match to continue.

The browser shows data excerpts. The export patches the existing file, including chart data and its embedded workbook. Review the layout in PowerPoint. Vertical ranges with literal numbers, 32 MB per input. External links, shared workbooks and formula cells are outside this workflow. No permanent links are added. Save the [standalone HTML](https://zuythu3-sudo.github.io/slidepeel/relay.html) for offline use.

## Edit a screenshot

**Turn a bar chart screenshot into a PowerPoint chart with its own Excel workbook.** Or [edit just one line of text](https://zuythu3-sudo.github.io/slidepeel/?mode=single&lang=en). Both run in your browser.

[Try the live chart](https://zuythu3-sudo.github.io/slidepeel/chart.html?lang=en) · [Edit Sales without changing Costs](https://zuythu3-sudo.github.io/slidepeel/chart.html?demo=pairs&lang=en) · [Download the edited PowerPoint](https://zuythu3-sudo.github.io/slidepeel/chart-example.pptx) · [简体中文](README.zh-CN.md)

[![Drag June down from 80 to 45, switch to a line chart and change the color](examples/chart-edit.gif)](https://zuythu3-sudo.github.io/slidepeel/chart.html?lang=en)

**Try it in 20 seconds.** Drag June down from 80 to 45, then switch to a line chart. Export PowerPoint and right-click the chart → **Edit Data**. The same numbers are available as Excel or CSV.

**Bring a real screenshot.** Paste a cropped PNG, JPEG or WebP of solid bars or columns. Check the outlines. Select a known bar or click a gridline outside a bar, enter its value and the baseline, then click **Set scale**. Type category names or paste two columns from a spreadsheet into the first label. The demo supplies names and a reference value. Your screenshots need manual calibration and labels.

**Comparing two series?** If the bars alternate A, B, A, B, select **Pair adjacent bars** after opening your image. Check the order and count first. Name both series and paste one category per line into the first label, or paste three columns (category, A, B). Export a two-series chart, or choose SVG for a redrawn chart with editable text. The SVG uses new axes, colors and layout. [Try a two-series PNG and check the resulting PowerPoint and CSV](examples/paired/README.md).

[Watch the 18-second demo](https://zuythu3-sudo.github.io/slidepeel/paired-en.mp4) · [Download the edited chart](https://zuythu3-sudo.github.io/slidepeel/paired-en.pptx). February Sales changes from 4 to 7. Costs stays at 3.

Values are estimates from pixel lengths. Check the count and numbers against the original, especially for small, zero or missing bars. Use a linear axis and 2–40 positive bars. Stacks, negative bars and groups larger than two are unsupported. Output uses a fresh layout. The chart tool runs locally in a [standalone HTML file](https://zuythu3-sudo.github.io/slidepeel/chart.html) you can save for offline use.

## Edit a line on a slide

**Change one line in a screenshot, PDF or image-only deck. Keep editing it in PowerPoint.**

[Try the date change](https://zuythu3-sudo.github.io/slidepeel/?demo=date&lang=en) · [Try a two-page PDF](https://zuythu3-sudo.github.io/slidepeel/?demo=pdf&mode=single&lang=en) · [Edited PPTX](https://zuythu3-sudo.github.io/slidepeel/examples/date-only.pptx) · [Offline editor](https://github.com/zuythu3-sudo/slidepeel/releases/latest) · [中文说明](README.zh-CN.md)

The event moved from May 14 to June 9. All you have is a flat image. [Open your file in single-line mode](https://zuythu3-sudo.github.io/slidepeel/?mode=single&lang=en), click the date, type the replacement and export. The recipient can change the date again in PowerPoint. Everything else stays in the background.

[![Selecting the date on an event poster, changing it to June 9 and exporting one PowerPoint text box](examples/one-line.gif)](https://zuythu3-sudo.github.io/slidepeel/?demo=date&lang=en)

[Original PNG](examples/future-forms.png) · [Still preview](examples/editor-en.png) · [Open your own screenshot](https://zuythu3-sudo.github.io/slidepeel/?mode=single&lang=en) · [Compare the original, the background and the reopened slide](https://zuythu3-sudo.github.io/slidepeel/fix-slide-text.html)

**Need to send the whole deck back?** [Try editing slide 2 in a three-slide PPTX](https://zuythu3-sudo.github.io/slidepeel/?demo=deck&lang=en). Select just slide 2, open it, click “May 14, 2027” and type “June 9, 2027”. Check **Export all 3 slides with the other pictures intact** and export. Open the result in PowerPoint and try changing 9 to 12. [Original picture deck](examples/picture-deck.pptx)

**Teaching the difference between a picture and a text box?** [Open the date exercise](https://zuythu3-sudo.github.io/slidepeel/date-lab.html?lang=en). Compare the original poster with its cleaned background, pick any date and save both formats. Try changing the date again in PowerPoint. This one-file exercise uses a prepared sample and works offline.

**No internet in the classroom?** Download [SlidePeel-Full.html](https://github.com/zuythu3-sudo/slidepeel/releases/latest/download/SlidePeel-Full.html) (20 MB) and open it in desktop Edge or Chrome. The PDF reader, English and Simplified Chinese OCR, and a two-page exercise are built in. No server or Python needed. Try page 2 with Wi-Fi off. Check the colors on print PDFs, especially CMYK.

For manual edits on images or picture-only PPTX slides, the [smaller HTML](https://github.com/zuythu3-sudo/slidepeel/releases/latest/download/SlidePeel.html) (2 MB) skips PDF and OCR.

## When the whole slide is one picture

Choose the pages to edit. **By default the new deck contains only your selection.** In the browser, a single picture-only PPTX can also export all slides in their original order. Edited slides keep their white margins. The other slides retain the original picture positions and image bytes, including any embedded metadata. Those pictures can total up to 30 MB. If any slide is incompatible, uncheck the option and export your selection. PDF and command-line exports always use the selected pages.

In a [45-slide test](examples/lecture45-zh.png), we edited slide 23. The 44 other pictures matched their original bytes in order. We changed the date again in PowerPoint for Windows, saved and reopened all 45 slides. Always keep your source file for the notes and original layout.

| Original poster on page 2 of the [PDF](https://zuythu3-sudo.github.io/slidepeel/examples/workshop.pdf) | After a second edit in PowerPoint |
| --- | --- |
| <img src="examples/future-forms.png" alt="Original date on the poster, May 14, 2027" width="440"> | <img src="examples/workshop-office-zh.png" alt="PowerPoint slide showing June 12 in Chinese" width="440"> |

[Try the PDF](https://zuythu3-sudo.github.io/slidepeel/?demo=pdf&mode=single&lang=en). Pick page 2 and click **Open selection**. After OCR, click “May 14, 2027” and type “6 月 9 日” (June 9). Export or [download the one-slide PPTX](https://zuythu3-sudo.github.io/slidepeel/examples/workshop-zh.pptx). The date is its only text box. The image on the right shows the slide after changing 9 to 12 in PowerPoint, saving and reopening it.

## Try it with your own slide

1. Choose **Pick a line after OCR** before opening your file. When recognition finishes, click the line you want to edit. Other text stays in the image. Leave this option off to turn all detected lines into text boxes, or choose **Skip OCR on import and mark by hand** to draw your own area.
2. Check dates, prices and names. Click another line in the picture and choose **Only this line** to switch the editable line on that page. To keep both lines, check both boxes in the list. If OCR misses a line, use **Mark text area**.
3. Drag a replacement line to move it. With its box focused on the slide, use the arrow keys to move 1 px or hold **Shift** to move 10 px. **Reset position** keeps your text and formatting.
4. Compare **Original** and **Edit**. Choose **Export PowerPoint** for editable text on the selected pages. **Save PNG** and **Copy image** give you a flat image of just the current page, with your edits applied.

The date demo uses pre-marked lines. Click **Re-scan** to try OCR. A manual import skips the engine and language downloads. **Scan text** replaces the marks on the current page, so export your work first.

OCR runs in the browser and downloads the engine and language files from this site on first use. SlidePeel sends no document data, uses no analytics and requires no account or API key. Reloading or opening a new batch clears your work.

### What changes in the file?

- Each enabled line becomes a native PowerPoint text box over a repaired background. The repair estimates local colors and gradients. A second OCR pass can suppress large graphics on flat backgrounds.
- Fonts, position and line detection are approximate. Decorative lettering, short labels and textured backgrounds can cause misreads or leave traces. Use the original view to check. Charts, logos and photos remain pixels.
- Edit up to **10 slides, 30 MB total input**. Edited images are composited on white and scaled to at most 2560 px on the long edge and 4 MP. Very large images and extreme aspect ratios are rejected.
- Open one PDF or PPTX of up to 200 pages to choose up to 10 pages. Protected PDFs that require a password cannot be opened.
- Each selected PPTX slide needs a single PNG or JPEG. It can fill the slide or leave white margins. The picture must fit within the slide, span at least half its width and half its height, and keep its proportions. For cropped or rotated pictures, overlays or multiple objects, use a PDF export or screenshot.
- PDF pages are rendered as pictures before editing. Original links, text layers, notes, animations and masters do not carry over to the new deck. The first selected page sets the aspect ratio unless you opt to keep the rest of a picture deck.

## Run locally

Use Node 24 and a recent browser.

```sh
git clone https://github.com/zuythu3-sudo/slidepeel.git
cd slidepeel
npm ci
npm run build
npm run preview
```

Open the loopback URL printed by Vite. With dependencies installed, the local build includes both OCR models. To work on the source, run `npm run dev`.

`npm run build:portable` builds both single-file editors in `dist/`. Run `npm run test:portable` to check manual editing, the bundled examples, PDF page selection, bilingual OCR and editable PowerPoint output with the browser offline.

## CLI and Codex

To work with one page of a PDF or image-only PPTX, use its original page number. Keep the same `--pages` selection when applying a corrected review.

```sh
node scripts/peel.js --lang en --pages 2 --out page-two.pptx --review page-two.json examples/workshop.pdf
```

The CLI drives the same editor offline. It uses Edge on Windows if available. Otherwise run `npx playwright install chromium` once. On Linux, install browser dependencies and CJK fonts if needed.

```sh
node scripts/peel.js --lang en --out draft.pptx --review review.json examples/future-forms.png
# Edit the text and enabled fields in review.json, then run
node scripts/peel.js --lang en --out final.pptx --fix review.json examples/future-forms.png
```

Pass more images in slide order, or use a supported PPTX. Use `--lang zh` for Simplified Chinese with English. Set `enabled` to false on lines that should stay in the image. Keep the inputs, OCR language, original text and order unchanged. Replays check the sources and OCR output. Existing output files are never overwritten. Review JSON contains slide text and file names. Keep it private.

Open this checkout in Codex to use the [repository skill](.agents/skills/slidepeel/SKILL.md). Try this request with the included example.

> Use $slidepeel on examples/future-forms.png. Change the date to June 9, 2027. Keep only the date editable and leave the rest of the image intact.

## Test and contribute

`npm test` runs the unit suite. After a build, `npm run test:e2e` uses Playwright to check OCR, import, local asset requests and the text inside exported PPTX files.

[Share a result](https://github.com/zuythu3-sudo/slidepeel/issues/new?template=feedback.md) if you tried your own material. A brief description of what needed correction and whether it stayed editable is enough. Please keep private slides out of issues.

[MIT](LICENSE) · Built with [PDF.js](https://mozilla.github.io/pdf.js/), [Tesseract.js](https://github.com/naptha/tesseract.js), [tessdata](https://github.com/naptha/tessdata), [fflate](https://github.com/101arrowz/fflate) and [PptxGenJS](https://github.com/gitbrent/PptxGenJS). The site includes [dependency notices](https://zuythu3-sudo.github.io/slidepeel/licenses.txt).
