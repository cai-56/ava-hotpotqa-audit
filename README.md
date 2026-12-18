# 高 0.6 分，能写成多答对 3 道题吗？

[技术文章](01-ava-hotpotqa.md) · [原始投稿](https://github.com/antvis/AVA/issues/1133#issuecomment-7687808167) · [对应的 Gist 版本](https://gist.github.com/cai-56/93c291f480bdc1383cd404dd0d41318d/e741425b9be954af4e72417c3c61066edad6c062)

这是 AntV AVA #1133 技术文章的复现实验。把同一条 33.2 分的结果与两个基线配对，能分别得到 +0.6 和 −0.6。要把前者换算成答对题数，还缺少两组实验使用同一批题的依据，而且 32.6 来自图上估读。程序核对论文报告的分数，不重跑模型评测。

## 复现

在仓库根目录使用 Node.js 22.13 或更新版本和 Python 3.9 或更新版本。安装依赖后可断网复算，无需模型密钥。PowerShell 若限制 `npm.ps1`，可使用 `npm.cmd`。

```sh
npm ci
npm test
```

预期 6 项测试通过。测试会读取文章表格，用十分之一分为单位独立复算，再同 AVA 查询逐项比较。还会在临时副本里误抄分数、重复基线和打乱顺序，保留原 CSV。若 Python 命令名不同，可设置环境变量 `PYTHON` 指向本机的 Python 3 可执行文件。

| 单独运行 | 应观察到的结果 |
| --- | --- |
| `node check.mjs` | 补全模型名前命中 0 行。与 PaLM-62B 对比为 +0.6 分 |
| `node check.mjs --single` | 补全前命中 1 行。同一基线下为 −1.6 分 |
| `npm run profile` | 四组参数依次得到 `undefined`、`undefined`、3 项、4 项 |
| `python -X utf8 trace.py fixtures/table2.html` | 7/7 行与原表摘录一致，打印样本指纹 |

## 怎样独立核对来源

[表 2 摘录](fixtures/table2.html)保留了原单元格编号、跨行范围和本次使用的七行成绩。灰色行省略无关的方法和分数。摘录可以用于离线回归测试。若要检查摘录本身，请将[论文 v3 网页](https://arxiv.org/html/2310.01444v3)保存成 `wang-v3.html`，在仓库根目录执行以下命令。部分系统需把 `python` 改为 `python3`。

```sh
python -X utf8 source_table.py wang-v3.html
python -X utf8 trace.py wang-v3.html
```

第一条从论文网页重新提取表格并比对摘录，第二条将 CSV 的模型、方法、分数和出处直接逐格对回论文。原始 CSV 特意保留 33.2 所在行的空模型格。它属于哪个模型，需要结合[表 2](https://arxiv.org/html/2310.01444v3#S4.T2.fig1)和[结果段与脚注](https://arxiv.org/html/2310.01444v3#S4.SS3.SSS0.Px2.p1.1)判断。

## 版本、来源与 AI 使用

- `01-ava-hotpotqa.md`、`check.mjs`、`table2.csv`、`trace.py` 均来自上方固定版本的公开稿。本仓库新增依赖锁、四组频次实验、论文表格摘录与自动测试。
- Kuan Wang、Yadong Lu、Michael Santacroce、Yeyun Gong、Chao Zhang、Yelong Shen，[Adapting LLM Agents with Universal Feedback in Communication](https://arxiv.org/html/2310.01444v3)，表 2。CSV 与 HTML 摘录按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用原表，选行、简化标记并增加来源链接。
- 估读依据见 Shunyu Yao 等人的 [ReAct 图 3](https://arxiv.org/html/2210.03629v3#S3.F3)。高频值筛选规则可对照 [AVA 4.0.7 源码](https://github.com/antvis/AVA/blob/edfe09362c905dace40ed54db7fc07acb690d7c4/src/duckdb/profile.ts#L54-L64)。
- Codex 参与文章写作、取数、脚本及测试编写和运行。样本与论文原表逐格核对，分差另做整数运算校验。误抄和重复行均为人为设置的测试。
