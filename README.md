# SlidePeel

**Change one line on a slide screenshot. Keep editing it in PowerPoint.**

[Try the date change](https://zuythu3-sudo.github.io/slidepeel/?demo=date&lang=en) · [Download the edited PPTX](https://zuythu3-sudo.github.io/slidepeel/examples/date-only.pptx) · [Offline editor](https://github.com/zuythu3-sudo/slidepeel/releases/latest) · [中文说明](README.zh-CN.md)

A client moved the event from May 14 to June 9. All you have is a flat image. Click the date, choose **Only this line**, type the new date and export. The recipient can click that date in PowerPoint and change it again. Everything else stays in the background.

[![Selecting the date on an event poster, changing it to June 9 and exporting one PowerPoint text box](examples/one-line.gif)](https://zuythu3-sudo.github.io/slidepeel/?demo=date&lang=en)

[Original PNG](examples/future-forms.png) · [Still preview](examples/editor-en.png) · [Open your own screenshot](https://zuythu3-sudo.github.io/slidepeel/?lang=en) · [Walkthrough](https://telegra.ph/How-to-change-one-date-in-a-slide-screenshot-and-keep-it-editable-in-PowerPoint-12-26)

**Working offline?** Download [SlidePeel.html](https://github.com/zuythu3-sudo/slidepeel/releases/latest/download/SlidePeel.html), open it in a modern desktop browser and draw a box around the line to replace. The editor and both sample files work without a connection, installation or local server. For automatic text detection, download the ZIP from [Releases](https://github.com/zuythu3-sudo/slidepeel/releases/latest) and follow START.txt.

## Try it with your own slide

1. For a single change, check **Skip OCR on import and mark by hand** before pasting or opening the image. Drag a tight box around the old text and type its replacement. To find several lines automatically, leave the box unchecked and choose **EN** or **中 + EN** before import.
2. Check dates, prices and names. Click another line in the picture and choose **Only this line** to switch the editable line on that page. To keep both lines, check both boxes in the list. If OCR misses a line, use **Mark text area**.
3. Compare **Original** and **Edit**. Export a new PPTX. Check the text in PowerPoint before sharing it.

The example uses pre-marked lines. Click **Re-scan** to try real OCR. A manual import skips the engine and language downloads. You can still choose **Scan text** on a single page, which replaces that page's marks. Export your work first.

OCR runs in the browser and downloads the engine and language files from this site on first use. SlidePeel sends no document data, uses no analytics and requires no account or API key. Reloading or opening a new batch clears your work.

### What changes in the file?

- Each enabled line becomes a native PowerPoint text box over a repaired background. The repair estimates local colors and gradients. A second OCR pass can suppress large graphics on flat backgrounds.
- Fonts, position and line detection are approximate. Decorative lettering, short labels and textured backgrounds can cause misreads or leave traces. Use the original view to check. Charts, logos and photos remain pixels.
- Open up to **10 slides, 30 MB total**. PNG, JPEG and WebP inputs are composited on white and scaled to at most 2560 px on the long edge and 4 MP. Very large images and extreme aspect ratios are rejected.
- PPTX import targets one uncropped full-slide PNG or JPEG per page. Unsupported decks are rejected. Use a screenshot of the page you need. Output is a fresh deck with the first page's aspect ratio. Notes, animations and masters do not carry over. PDF input is unsupported.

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

`npm run build:portable` builds just the manual editor at `dist/SlidePeel.html`. Run `npm run test:portable` to check that the file works with the browser offline, that the bundled examples match the originals and that a drawn area becomes editable PowerPoint text.

## CLI and Codex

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

[MIT](LICENSE) · Built with [Tesseract.js](https://github.com/naptha/tesseract.js), [tessdata](https://github.com/naptha/tessdata), [fflate](https://github.com/101arrowz/fflate) and [PptxGenJS](https://github.com/gitbrent/PptxGenJS). The site includes [dependency notices](https://zuythu3-sudo.github.io/slidepeel/licenses.txt).
