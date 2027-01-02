# SlidePeel

[看 13 秒演示](https://zuythu3-sudo.github.io/slidepeel/watch.html?lang=zh) · 订单和客服工单都是 3,840，怎样只改订单？

每月都要更新？打开[月报编辑器](https://zuythu3-sudo.github.io/slidepeel/monthly/?lang=zh)，从支持安装的浏览器菜单添加到桌面。启动时需要联网。要完全离线使用，请另存[单文件版](https://zuythu3-sudo.github.io/slidepeel/relay.html)。

**六月订单达标了吗？** [核对修订后的月报](https://zuythu3-sudo.github.io/slidepeel/relay.html?demo=targets&lang=zh)。原来比目标少 260，修订后多 460。如果漏改六月目标，就会显示多 1,160。

当数值在低于目标、持平和高于目标之间变化时，Relay 会提示复核。适用于共用类别单元格且其中一个系列名为「目标」的双系列图表，以及勾选同步且具有「实际」「目标」列的表格。摘要、状态、差额和百分比仍需人工核对。

**总额都是 10 万美元，哪家店才是第一？** [亲自核对三店月报](https://zuythu3-sudo.github.io/slidepeel/relay.html?demo=stores&lang=zh) · [14 秒演示](https://zuythu3-sudo.github.io/slidepeel/stores-zh.mp4) · [原始月报](examples/stores.pptx) · [销售修订表](examples/stores.xlsx)

点「对比修订表」观察排名变化。试着取消一项修改，或者让表格漏同步一行，看看两种情况各有什么提示。这个虚构的三店案例借鉴了[总额不变的报表验收练习](https://github.com/harvic/mianmi-ai-tutorials/issues/26)。

**Relay · 一次更新旧月报里的多个指标。** 试用修订表，五月订单变为 3,180，六月订单变为 5,260，六月目标变为 4,800，第四页同样写着 3,840 的客服工单保留原值。

[打开中文版](https://zuythu3-sudo.github.io/slidepeel/relay.html?lang=zh) · [原始 PPTX](examples/monthly.pptx) · [新 Excel](examples/revisions.xlsx) · [English](README.md)

[![一次更新两个指标、三页月报](examples/batch-zh.gif)](https://zuythu3-sudo.github.io/slidepeel/relay.html?lang=zh)

[看批量更新实测](https://zuythu3-sudo.github.io/slidepeel/batch-zh.mp4) · [直接下载更新后的月报](https://zuythu3-sudo.github.io/slidepeel/batch-updated.pptx) · [反馈实测结果，无需传文件](https://github.com/zuythu3-sudo/slidepeel/issues/1)

打开含原生图表、来源可信的 PPTX。手里只剩旧报告时，可以直接取出内嵌工作簿，用 Excel 改数，再导回比较。工具会核对工作表名、位置、系列和分类。也可用下拉菜单逐项改数。点击各项改动，勾选要同步的文字和表格，再下载一份副本。自己的文件默认不勾选文字和表格。同一个位置只能分配给一个指标。重新对比会替换当前改动。

页面显示数据摘录，导出时直接修改原文件里的对应内容，包括图表和内嵌工作簿。请在 PowerPoint 里复核排版。支持纵向范围中的直接数值，文件上限 32 MB。暂不处理外部链接、共用工作簿和公式单元格。不会建立永久链接。可保存[单文件网页](https://zuythu3-sudo.github.io/slidepeel/relay.html)离线使用。

## 修改截图

**一张柱状图截图，变成带 Excel 数据表的 PowerPoint 图表。** 也可以[只改截图中的一行字](https://zuythu3-sudo.github.io/slidepeel/?mode=single&lang=zh)。两种操作都在本地浏览器完成。

[试着拖动柱子](https://zuythu3-sudo.github.io/slidepeel/chart.html?lang=zh) · [双组练习，只改销售额](https://zuythu3-sudo.github.io/slidepeel/chart.html?demo=pairs&lang=zh) · [直接下载改好的 PPTX](https://zuythu3-sudo.github.io/slidepeel/chart-example.pptx) · [English](README.md)

[![六月数据从 80 改到 45，切换成折线图，再换配色](examples/chart-edit.gif)](https://zuythu3-sudo.github.io/slidepeel/chart.html?lang=zh)

**先试一次。** 把六月从 80 拖到 45，切换到折线图。导出 PowerPoint，右键点图表，选择「编辑数据」。同一份数值也能单独下载成 Excel 或 CSV。

**再试自己的图。** 截取一张实色柱形图或条形图，粘贴或拖入 PNG、JPEG 或 WebP。核对边框，点一根已知数值的柱子，或点柱子外的刻度线，填入对应数值和基线值后点击「应用标尺」。手动改分类名，也可以在第一个分类名上粘贴表格的两列数据。示例预先提供了分类名和标尺，自带图片需要手动校准和命名。

**对比两年数据。** 如果每个分类下都有并排的 A、B 两根柱子，先核对柱数、顺序，再勾选「每两根相邻柱为一组」。填入两个系列名，首格可粘贴一列分类名或三列数据（分类、A、B）。导出后，Excel 和 PPT 中会保留两个系列。也可导出重新排版的 SVG，文字仍可编辑，坐标轴与配色会重绘。 [下载双系列原图，对照 PPT 和 CSV 检查两组数据](examples/paired/README.md)。

[看 18 秒演示](https://zuythu3-sudo.github.io/slidepeel/paired-zh.mp4) · [下载修改后的图表](https://zuythu3-sudo.github.io/slidepeel/paired-zh.pptx)。二月销售额从 4 调到 7，成本仍为 3。

读数按像素长度估算，输出图表重新排版。适用于线性刻度、2 至 40 根正值柱的单系列或两两并排的柱形图或条形图。请核对短柱、零值和漏检。暂不支持堆叠、负数和三个以上系列。[图表工具](https://zuythu3-sudo.github.io/slidepeel/chart.html?lang=zh)是一个独立 HTML 文件，可保存后断网打开。

## 修改课件里的一行字

**把截图、PDF 或图片型 PPT 里的一行字变成可以继续编辑的 PowerPoint 文本框。**

[在线试改日期](https://zuythu3-sudo.github.io/slidepeel/?demo=date&lang=zh) · [试用两页 PDF](https://zuythu3-sudo.github.io/slidepeel/?demo=pdf&mode=single&lang=zh) · [下载可编辑的 PPTX](https://zuythu3-sudo.github.io/slidepeel/examples/workshop-zh.pptx) · [离线版](https://github.com/zuythu3-sudo/slidepeel/releases/latest) · [English](README.md)

活动临时改期，手里只剩一张海报截图。[用自己的文件试改一行](https://zuythu3-sudo.github.io/slidepeel/?mode=single&lang=zh)，识别完成后点日期，输入新日期再导出。同事还能在 PowerPoint 里继续改，其他文字和图形留在底图上。

[![在浏览器里只修改日期，其他四行保留原图](examples/editor-zh.png)](https://zuythu3-sudo.github.io/slidepeel/?demo=date&lang=zh)

[查看示例原图](examples/future-forms.png) · [操作动图](examples/one-line.gif) · [试试自己的截图](https://zuythu3-sudo.github.io/slidepeel/?mode=single&lang=zh) · [对比原图、PPT 底图和改字后的结果](https://zuythu3-sudo.github.io/slidepeel/zh.html)

**只改一页，整份发回。** [试用三页图片型 PPTX](https://zuythu3-sudo.github.io/slidepeel/?demo=deck&lang=zh)，只选第 2 页，点「打开所选页」。点选 May 14, 2027，输入「6 月 9 日」，勾选「导出全部 3 页，保留其余页图片」后导出。在 PowerPoint 里试着把 9 改成 12。[下载原始 PPTX](examples/picture-deck.pptx)

**课堂练习**　打开[改日期练习](https://zuythu3-sudo.github.io/slidepeel/date-lab.html?lang=zh)，对比原图和修补后的底图，选一个新日期，分别保存 PNG 和 PPTX。在 PowerPoint 里试试哪份还能改字。练习使用预制样例，网页保存为单个 HTML 后也能离线使用。另有[从 PDF 提取一页的图文教程](https://telegra.ph/PPT-一点就选中整张图从-PDF-里挑一页把日期改成可编辑的文本框-12-26)。

**教室没网也能改。** 下载[单文件完整版](https://github.com/zuythu3-sudo/slidepeel/releases/latest/download/SlidePeel-Full.html)（约 20 MB），在电脑上用 Edge 或 Chrome 打开。文件内置 PDF 阅读器、中英文识别模型和两页练习，不需要 Python 或本地服务器。断网后点「试用两页 PDF」，选第 2 页即可试改日期。印刷用 PDF 可能有色差，尤其是 CMYK 文件，请对照原稿检查。

只改图片或纯图片型 PPTX，也可下载[手动版](https://github.com/zuythu3-sudo/slidepeel/releases/latest/download/SlidePeel.html)（约 2 MB），框住一行就能改。手动版不含 PDF 和自动识别。

## 点击文字却选中整张幻灯片怎么办

单独打开一份 PDF 或纯图片型 PPTX，挑出要改的页面。**默认只导出所选页。** 在浏览器中打开一份图片型 PPTX 时，还可以按原顺序导出整份。编辑页保留白边，其余页保留原图及其位置。这些原图合计不能超过 30 MB，可能带有拍摄时间、位置等元数据。若有不支持的页面，取消勾选即可导出所选页。PDF 和命令行仍只导出所选页。

[45 页实测截图](examples/lecture45-zh.png)中只改了第 23 页。导出后比对其余 44 张图片，顺序和每个字节都与原图一致。在 Windows 版 PowerPoint 再改一次日期、保存、重新打开，仍有 45 页。原稿请另存，以便保留备注和原版式。

| [练习 PDF](https://zuythu3-sudo.github.io/slidepeel/examples/workshop.pdf) 第 2 页原图 | 在 PowerPoint 里再次修改后 |
| --- | --- |
| <img src="examples/future-forms.png" alt="海报原日期为 May 14, 2027" width="440"> | <img src="examples/workshop-office-zh.png" alt="在 PowerPoint 中将日期改为 6 月 12 日" width="440"> |

[在线试改 PDF](https://zuythu3-sudo.github.io/slidepeel/?demo=pdf&mode=single&lang=zh)，勾选第 2 页，点「打开所选页」。识别完成后点选 May 14, 2027，输入「6 月 9 日」。导出或直接[下载单页 PPTX](https://zuythu3-sudo.github.io/slidepeel/examples/workshop-zh.pptx)，日期是唯一的文本框。右图是在 PowerPoint 里把 9 改成 12、保存再打开后的效果。

## 1 分钟试用

1. 勾选「识别后点选要改的行」，再粘贴截图或拖入文件。识别完成后点选一行，其他文字留在底图上。想把所有识别结果转成文本框，取消这个选项即可。也可以跳过 OCR，手动框选。
2. 核对数字和人名。想改另一行时，点选原图中的文字，再点「仅改此行」。这个操作只影响当前页。想同时改两行，可在列表中勾选两行。漏识别时点「框选文字」手动补上。
3. 拖动替换后的文字调整位置。焦点在画面里的文字框上时，按方向键移动 1 像素，按住 **Shift** 加方向键移动 10 像素。点「还原位置」会保留改好的文字和样式。
4. 在「原图」和「编辑」之间切换检查效果。点「导出 PowerPoint」可保留所选页上的可编辑文本框。「保存本页 PNG」和「复制本页图片」只输出当前页，修改后的文字会合并到图片里。

日期示例已预先标注，可以点「重新识别」测试 OCR。手动导入无需下载识别引擎和语言包。「识别本页」会替换本页的手动标注，请先导出需要保留的改动。

识别、修补和导出都在浏览器里完成。首次自动识别时会从本站下载识别引擎和语言包。无需账户或 API 密钥，没有统计脚本。刷新或载入其他文件会清空当前编辑。

## 适合哪些材料

- 支持 PNG、JPEG、WebP、PDF 和图片型 PPTX。一次最多编辑 10 页，输入文件合计不超过 30 MB。单独打开 PDF 或 PPTX 时，源文件可有最多 200 页。需要密码的 PDF 无法直接打开。
- PDF 页面会先转成图片，原来的文字层和链接不会保留。
- 所选 PPTX 每页只能有一张 PNG 或 JPEG，可以铺满页面，也可以留白边。图片须在页面内，宽度至少为页宽的一半，高度至少为页高的一半，且无明显变形。若图片经过裁剪或旋转，或页面有叠加文字等其他对象，请先另存为 PDF 或截图。
- 只把勾选的文字转换成文本框，图表和照片留在底图上。素色和简单渐变背景效果较好，复杂纹理可能留下残影。短标题或特殊字体容易识别错，字号和位置也可能需要微调。
- 所选图片会铺白底，最长边限制为 2560 像素，每页最多 400 万像素。超大图片和极端长宽比会被拒绝。整份导出沿用原稿比例，其他情况沿用所选首页比例。新文件不保留母版、动画和备注。

## 本地运行、批量处理和 Codex

建议使用 Node 24。

```sh
git clone https://github.com/zuythu3-sudo/slidepeel.git
cd slidepeel
npm ci
npm run build
npm run preview
```

打开终端显示的本地网址。构建完成后，识别引擎和中英文语言包均可离线使用。命令行默认使用 Windows 自带的 Edge，其他环境可先执行 `npx playwright install chromium` 并安装中文字体。

运行 `npm run build:portable` 可单独生成两个 HTML 离线版。运行 `npm run test:portable` 可在断网环境验证手动框选、内置样例、PDF 选页、中英文识别和 PPTX 导出。

```sh
node scripts/peel.js --lang zh --out draft.pptx --review review.json examples/future-forms.png
node scripts/peel.js --lang zh --out final.pptx --fix review.json examples/future-forms.png
```

处理单份 PDF 或 PPTX 时，可用 `--pages 2` 指定第 2 页。例子如下。

```sh
node scripts/peel.js --lang zh --pages 2 --out page-two.pptx --review page-two.json examples/workshop.pdf
```

第一次运行后，可修改校对文件中各行的 `text` 和 `enabled`。将 `enabled` 设为 `false` 可保留原图。第二次运行需使用相同素材、选页、顺序和识别语言。命令行拒绝覆盖已有文件。校对文件含原文和文件名，请保存在本地。

用 Codex 打开仓库可试用[配套技能](.agents/skills/slidepeel/SKILL.md)。

> 用 $slidepeel 处理 examples/future-forms.png，把日期改为 6 月 9 日，只让日期可编辑，其他部分保持原样。

欢迎[反馈一次真实使用结果](https://github.com/zuythu3-sudo/slidepeel/issues/new?template=feedback.md)。说说哪一步需要手动修正，导出后能否继续编辑。请勿上传包含隐私的截图或校对文件。

[MIT 许可证](LICENSE) · [技术说明与依赖](README.md#test-and-contribute)
