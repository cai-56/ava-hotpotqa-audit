"""用本地 arXiv v3 HTML 核对 table2.csv 的行名、分数和链接。只需 Python 3 标准库。"""
import csv
import hashlib
import json
import sys
from html.parser import HTMLParser
from pathlib import Path

URL = "https://arxiv.org/html/2310.01444v3"
METHODS = {"ReAct-Tuning", "LTC(single-agent monologue)", "LTC(multi-agent dialogue)"}


class Table2(HTMLParser):
    def __init__(self):
        super().__init__()
        self.inside = False
        self.cell = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if tag == "table" and props.get("id") == "S4.T2.fig1.2.1":
            self.inside = True
        elif self.inside and tag == "tr":
            self.rows.append([])
        elif self.inside and tag in ("td", "th"):
            self.cell = [props.get("id"), int(props.get("rowspan", "1")), ""]
            self.rows[-1].append(self.cell)

    def handle_data(self, text):
        if self.cell is not None:
            self.cell[2] += text

    def handle_endtag(self, tag):
        if tag in ("td", "th"):
            self.cell = None
        elif tag == "table":
            self.inside = False


def extract(html):
    table = Table2()
    table.feed(html)
    table.close()
    if "arXiv:2310.01444v3" not in html or len(table.rows) != 15:
        sys.exit("请检查 HTML 版本和表格结构。只适用于 Wang 等 arXiv:2310.01444v3 表 2。")
    if [c[2].strip() for c in table.rows[0]] != ["Model", "Method", "EM score"]:
        sys.exit("表 2 的列标题已变，请查看原文。")
    cells = {}
    span = 0
    for row in table.rows[1:]:
        if len(row) != (2 if span else 3):
            sys.exit("跨行结构有变化，请查看原文。")
        if not span:
            _, span, model = row[0]
        span -= 1
        method = row[-2][2].strip()
        if method in METHODS:
            anchor, _, em = row[-1]
            if not anchor or URL + "#" + anchor in cells:
                sys.exit("原表分数格缺少唯一的链接。")
            cells[URL + "#" + anchor] = (model.strip(), method, em.strip())
    if len(cells) != 7:
        sys.exit("目标行数有变化，请查看原文。")
    return cells


def main():
    if len(sys.argv) != 2:
        sys.exit("用法为 python trace.py wang-v3.html")
    expected = extract(Path(sys.argv[1]).read_text(encoding="utf-8"))
    seen = set()
    with Path(__file__).with_name("table2.csv").open(encoding="utf-8-sig", newline="") as f:
        for n, row in enumerate(csv.DictReader(f), start=2):
            url = row["source_url"]
            if url not in expected or url in seen:
                sys.exit(f"CSV 第 {n} 行的来源链接重复或不在所选原表内。")
            seen.add(url)
            for field, value in zip(("model", "method", "em"), expected[url]):
                if row[field] != value:
                    sys.exit(f"CSV 第 {n} 行 {field} 为 {row[field]!r}，原表为 {value!r}。请看 {url}")
    if set(expected) != seen:
        sys.exit("缺少原表单元格 " + ", ".join(sorted(set(expected) - seen)))
    # 模拟 DuckDB 读入的空值与数字类型，生成 check.mjs 检查的样本指纹。
    rows = []
    for url, (model, method, em) in sorted(expected.items()):
        value = float(em)
        rows.append([model or None, method, int(value) if value.is_integer() else value, url])
    raw = json.dumps(rows, separators=(",", ":")).encode("utf-8")
    print("7/7  原表行名、EM 和来源链接一致。")
    print("SHA-256", hashlib.sha256(raw).hexdigest())


if __name__ == "__main__":
    main()
