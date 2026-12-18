"""Project the seven cited results onto the original HTML row and cell structure."""
from html import escape
from pathlib import Path
import sys
from trace import Table2, METHODS, URL, extract


def project(source):
    extract(source)  # Validate the paper version, table layout and seven unique cells.
    table = Table2()
    table.feed(source)
    table.close()
    lines = [
        '<!doctype html><html lang="zh-CN"><meta charset="utf-8">',
        '<title>HotpotQA 表 2 摘录</title>',
        f'<p><a href="{URL}#S4.T2.fig1">Wang 等，arXiv:2310.01444v3，表 2</a> · '
        '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>',
        '<p>保留原单元格编号和跨行范围。灰色行省略了与本文无关的方法和分数。</p>',
        '<table id="S4.T2.fig1.2.1">',
    ]
    for i, row in enumerate(table.rows):
        keep = i == 0 or row[-2][2].strip() in METHODS
        lines.append('<tr>' if keep else '<tr style="color:gray">')
        for j, (cell_id, span, value) in enumerate(row):
            # Preserve the model column even on a row whose score is not used.
            text = value.strip() if keep or (len(row) == 3 and j == 0) else '…'
            attr = f' rowspan="{span}"' if span > 1 else ''
            lines.append(f'<td id="{escape(cell_id)}"{attr}>{escape(text)}</td>')
        lines.append('</tr>')
    lines.append('</table></html>')
    return '\n'.join(lines) + '\n'


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('用法为 python -X utf8 source_table.py wang-v3.html')
    result = project(Path(sys.argv[1]).read_text(encoding='utf-8'))
    snapshot = Path(__file__).parent / 'fixtures' / 'table2.html'
    if result != snapshot.read_text(encoding='utf-8'):
        sys.exit('表格摘录与所给论文页面不同。请核查版本、跨行和数值。')
    print('表 2 的单元格编号、跨行范围和七条记录与摘录一致。')
