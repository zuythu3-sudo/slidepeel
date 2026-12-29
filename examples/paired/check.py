"""Verify the two sample decks with Python 3.9+ and the standard library."""
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED
import re
import sys

HERE = Path(__file__).resolve().parent
CHART = "ppt/charts/chart1.xml"
CONTROL = HERE / "theme-colors.pptx"


def load(path):
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        parts = {p: archive.read(p) for p in archive.namelist()}
    for name, data in parts.items():
        if name.endswith((".xml", ".rels")):
            ET.fromstring(data)
    return parts


def check(source, expected_fills):
    chart = ET.fromstring(source[CHART])
    series = chart.findall(".//{*}barChart/{*}ser")
    assert len(series) == 2
    colors = []
    for index, item in enumerate(series):
        fill = item.find("./{*}spPr/{*}solidFill/{*}srgbClr")
        colors.append(fill.get("val") if fill is not None else None)
        assert item.find("./{*}dLbls//{*}srgbClr").get("val") == "26314D"
        assert item.find("./{*}tx//{*}v").text == ["Sales", "Costs"][index]
        values = item.find("./{*}val/{*}numRef")
        column = "BC"[index]
        assert values.find("{*}f").text == f"Sheet1!${column}$2:${column}$4"
        assert [int(v.text) for v in values.findall(".//{*}v")] == [[1, 4, 6], [2, 3, 5]][index]
    assert colors == expected_fills
    book = load(BytesIO(next(v for k, v in source.items() if k.endswith(".xlsx"))))
    strings = ET.fromstring(book["xl/sharedStrings.xml"])
    sheet = ET.fromstring(book["xl/worksheets/sheet1.xml"])
    cells = {}
    for cell in sheet.findall(".//{*}c"):
        n = int(cell.find("{*}v").text)
        cells[cell.get("r")] = strings[n].find("{*}t").text if cell.get("t") == "s" else n
    assert cells["B1"] == "Sales" and cells["C1"] == "Costs"
    assert [[cells[c + str(i)] for c in "ABC"] for i in range(2, 5)] == [
        ["Jan", 1, 2], ["Feb", 4, 3], ["Mar", 6, 5]]
    print("Series fills", colors, "first RGB anywhere in series",
          [s.find(".//{*}srgbClr").get("val") for s in series])


original = load(HERE / "sales-costs.pptx")
check(original, ["25599A", "D55728"])
# Only match this sample's two exact series property blocks, leaving label text intact.
modified, edits = re.subn(
    rb'<c:spPr><a:solidFill><a:srgbClr val="(?:25599A|D55728)"/></a:solidFill><a:effectLst/>\s*</c:spPr>',
    b"", original[CHART])
assert edits == 2
expected = {**original, CHART: modified}
if sys.argv[1:] == ["--build"]:
    with ZipFile(CONTROL, "w", compression=ZIP_DEFLATED) as archive:
        for path, data in expected.items():
            archive.writestr(path, data)
control = load(CONTROL)
assert control == expected
check(control, [None, None])
