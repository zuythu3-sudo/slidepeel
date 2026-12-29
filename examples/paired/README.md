# When a chart imports with two bars of the same color

[Try the live example](https://zuythu3-sudo.github.io/slidepeel/chart.html?demo=pairs&lang=en) · [Original PNG](sales-costs.png) · [Editable PowerPoint](sales-costs.pptx) · [Data](sales-costs.csv) · [SVG](sales-costs.svg)

![Screenshot and two series in the SlidePeel editor](sales-costs-preview.png)

## Make the chart from pixels

Open the [chart editor](https://zuythu3-sudo.github.io/slidepeel/chart.html?lang=en) and drop in the PNG above. Check for six outlines. The tallest bar is the fifth. Set its value to 6 and leave the baseline at 0. Select **Pair adjacent bars**, name the series Sales and Costs and paste the following three lines into the first label cell.

    Jan
    Feb
    Mar

Select blue and export PowerPoint. The chart data should match this table.

| Month | Sales | Costs |
| --- | ---: | ---: |
| Jan | 1 | 2 |
| Feb | 4 | 3 |
| Mar | 6 | 5 |

The numbers are synthetic. The image is drawn on a 60 pixel per unit scale. Each pair touches. The two isolated legend swatches should be ignored.

## Test an importer

1. Open [A, the unmodified SlidePeel export](sales-costs.pptx). Check for blue and orange bars with matching legend swatches. The series fills are 25599A and D55728.
2. Open [B, the theme control](theme-colors.pptx). The two series property blocks were removed from the chart. This is a test file prepared after export. Both data label fonts are still 26314D. An importer that uses the first RGB color anywhere in each series can paint both series with the text color. Check whether the program uses distinct theme colors instead. The theme's first two accents are 4472C4 and ED7D31.
3. Change February Sales from 4 to 7 in Edit Data. Save a copy and reopen. Check both the chart and workbook. February Costs should remain 3.

Run `python examples/paired/check.py` from the repository root to check the series, labels, workbook and the precise difference between the two packages. Add `--build` to regenerate B from A. This compares XML and embedded data. Rendering in a particular application needs a separate test.
