# 高 0.6 分，能写成多答对 3 道题吗？用 AntV AVA 核对一条论文引用

> 在 HotpotQA 的 500 道题上，LTC 比 ReAct-Tuning 多答对了 3 道。

假设投稿前要核对这句话。Wang 等人在[第 4.1 节](https://arxiv.org/html/2310.01444v3#S4.SS1.SSS0.Px2.p1.1)写明从测试集随机抽取 500 例，又在[结果段](https://arxiv.org/html/2310.01444v3#S4.SS3.SSS0.Px2.p1.1)提到 0.6%。乘一下，`500 × 0.6 ÷ 100 = 3`。我会保留分差，删掉题数。先看两个几乎一样的减法。

## 打开表 2，选哪一行？

HotpotQA 是一项多跳问答评测。Wang 等人用它比较智能体训练方法 LTC 与微调基线 ReAct-Tuning。表里的 EM（Exact Match）是答案完全匹配率，按百分制报告。

固定左边的数，取 [LTC 多智能体对话的 33.2](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.13.3)。右边两行方法都叫 ReAct-Tuning，换个底座模型就会改变结论。

| 对照模型 | 按表 2 的分数手算 | 谁更高 |
| --- | --- | --- |
| PaLM-62B | 33.2 − [32.6](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.7.3) = **+0.6** | LTC |
| Llama2-13B | 33.2 − [33.8](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.14.3) = **−0.6** | ReAct-Tuning |

这还只解决了“和谁比”。[结果段的 † 脚注](https://arxiv.org/html/2310.01444v3#S4.SS3.SSS0.Px2.p1.1)给了另一条线索。PaLM-62B 的 32.6 是 Wang 等人从 [Yao 等人的图 3](https://arxiv.org/html/2210.03629v3#S3.F3) 估读的。

要是去 Yao 的论文里搜 500，还真能找到。[附录表 5](https://arxiv.org/html/2210.03629v3#A1.T5) 提到了 500 道验证题。仔细看列名，那张表比较的是 PaLM-540B 和 GPT-3 的提示实验。我们要找的是图 3 里 PaLM-62B 的微调结果。**表 5 的注释不能证明图 3 用了同一批题。**

若把 33.2 和 32.6 都当成在 500 道题上算出的精确百分比，确实能算出 166 和 163。可要写成“在同一批题上净多答对 3 道”，还得确认两边评的是同一批题，且两个分数都能精确还原答对数。上面的材料不足以确认这两个前提，也不能据此判断统计显著性。

## 用 AVA 把所有候选行列出来

[表 2](https://arxiv.org/html/2310.01444v3#S4.T2.fig1) 有四行 ReAct-Tuning、三行 LTC。我沿用[投稿前查引用案例](https://github.com/antvis/AVA/pull/1142)的做法，把这七行存成 `table2.csv`，给每个分数保留原表链接。这样，发现一行对不上时，可以从查询结果直接点回去。

在 Gist 顶部点 **Download ZIP**，也可以用[投稿评论](https://github.com/antvis/AVA/issues/1133#issuecomment-7687808167)里的复现包。解压后，在能同时看到 `check.mjs` 和 `table2.csv` 的目录里打开终端。复算分差只需要这两个文件和 Node.js 22.13 或更新版本，实测为 22.23.1。Windows PowerShell 若拦截 `npm.ps1`，把第一行的 `npm` 换成 `npm.cmd`。

```sh
npm install --prefix . --no-save --package-lock=false @antv/ava@4.0.7
node check.mjs
node check.mjs --single
```

脚本里的 `model: 'unused'` 是占位值，无需填写模型名或密钥。两次运行都把写好的 SQL 交给本地 DuckDB，复核论文报告的分数，没有重训模型或重跑问答评测。

脚本用 [AVA](https://ava.antv.vision/zh/documentation/reference/api/) 的 `source()` 读入 CSV，再用 `profile()` 数空值和各方法的出现次数。第一条 `node` 命令的前三行输出里，有个值得停下来的零。

```text
rows=7 model_null=1
ReAct-Tuning=4 | LTC(multi-agent dialogue)=2 | LTC(single-agent monologue)=1
Llama-7B LTC(multi-agent dialogue) | raw_hits=0
```

明明有两行多智能体对话，拿 Llama-7B 和方法名一起筛，却一行也没找到。把筛选条件换成 `model IS NULL`，让 `query()` 返回来源。

```js
const blank = await ava.query('SELECT method, em, source_url FROM data WHERE model IS NULL');
```

唯一命中的就是 33.2。打开原表的 [Llama-7B 单元格](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.11.1)，HTML 的 `rowspan` 是 2，只覆盖 28.2 和 31.0。第三行的[模型格](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.13.1)显式留空。按跨行范围提取时，这个空格也会保留下来。

第 4.3 节写明，领先 PaLM-62B 约 0.6 分的是 Llama-7B。32.6 加上 0.6 正好对应这行的 33.2，下一组才开始列 Llama2-13B。核对过这两处，查询才给这个来源链接对应的空格补上模型名。原始 CSV 留着不动。

这次用 AVA，最有用的是先看 `profile()` 里的空值数。光看筛选结果的零，我可能以为论文没报告这组实验。看到那一个空值，下一步就很具体了，查出它对应哪条成绩，再回原文判断模型归属。

```sql
WITH scores AS (
  SELECT CASE WHEN model IS NULL AND source_url =
           'https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.13.3'
         THEN 'Llama-7B' ELSE model END AS model,
         method, CAST(em AS DECIMAL(4,1)) AS em
  FROM data
)
SELECT t.em AS ltc, b.model AS baseline, b.em AS react, t.em - b.em AS gap
FROM (SELECT * FROM scores WHERE model = 'Llama-7B'
      AND method = 'LTC(multi-agent dialogue)') t
CROSS JOIN (SELECT * FROM scores WHERE method = 'ReAct-Tuning') b
ORDER BY b.em DESC
```

这里特意用 `CROSS JOIN`。左边固定一条成绩，右边把四个候选基线一一配对，避免随手取第一条。第二次运行加上 `--single`，只把左边换成[单智能体独白的 31.0](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.12.2)。下面两列都是 LTC 减去对应基线，单位为 EM 分。

| ReAct-Tuning 的底座 | 基线 EM | 多智能体 33.2 | 单智能体 31.0 |
| --- | ---: | ---: | ---: |
| Llama2-13B | [33.8](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.14.3) | −0.6 | −2.8 |
| PaLM-62B | [32.6](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.7.3) | +0.6 | −1.6 |
| Llama-7B | [28.2](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.11.3) | +5.0 | +2.8 |
| PaLM-8B | [25.0](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.9.3) | +8.2 | +6.0 |

第二次运行的 `raw_hits` 从 0 变成 1。单智能体的 31.0 落在原表跨行范围内，直接就能查到。再看 PaLM-62B 这一行，差值从 +0.6 变成 −1.6。论文引用里，左右两边的实验条件都要写全。

### 为什么能看到方法频次，却查不到模型频次？

我想用同一个 `profile()` 数一数模型。在 `check.mjs` 副本里，紧跟着 `const counts = metrics('method').top_values;` 加一行 `console.log(metrics('model').top_values)`，再跑 `node check.mjs`。第一行是 `undefined`。

翻看 [AVA 4.0.7 的 DuckDB 实现](https://github.com/antvis/AVA/blob/edfe09362c905dace40ed54db7fc07acb690d7c4/src/duckdb/profile.ts#L54-L64)才发现，默认情况下，一列中不同非空值的个数超过总行数的一半，AVA 就省略该列的 `top_values`。7 行里有 3 种方法、4 个模型，恰好分在门槛两边。

我只把 `limit` 调到 4，仍是 `undefined`。只把 `maxDistinctRatio` 调到 1，又只列出 3 个模型。把 `ava.profile()` 的 `metrics` 数组里的 `'top_values'` 换成 `{ id: 'top_values', maxDistinctRatio: 1, limit: 4 }` 再跑，四个模型的次数才都出来了，分别是 2、2、1、1。加起来是 6。剩下那条 33.2 该算给谁，还是要回原表和正文找证据。

## 改错一个数字，查询会提醒我吗？

我在副本中把 32.6 改成了 33.6。最初的脚本会检查有没有四个不同的基线，也会检查分数范围。这两项都通过了，输出却从 +0.6 变成了 −0.4。SQL 把错误的输入算得很准。

现在的脚本会先按来源链接排序，核对七行数据的 SHA-256，再进行补值和计算。可以在副本里做同样的改动，运行 `node check.mjs`，它会在打印分差前停止。这个检查能发现样本被改动。要查出究竟抄错了哪一格，还需要论文原表。

要逐格核对，把 [Wang 等人的 v3 网页](https://arxiv.org/html/2310.01444v3)保存为 `wang-v3.html`，与 `trace.py`、`table2.csv` 放在同一目录。用 Python 3.7 或更新版本运行 `python -X utf8 trace.py wang-v3.html`。这条命令只用标准库，启用 UTF-8 可以避免 Windows 终端里的中文提示乱码。如果本机的 Python 3 命令是 `python3`，替换开头的 `python` 即可。

原样本会显示“7/7 原表行名、EM 和来源链接一致”。在改过的副本里运行，提示会指向 CSV 第 2 行和[原表的 32.6](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.7.3)。换论文时要重新确认表头、跨行范围和待选方法，再从原文生成新的校验值。直接拿待核对的 CSV 生成校验值，会把误抄的数字也当成正确答案。

## 最后改稿

要保留跨模型比较，就把估读的出处一起写进来。

> Wang 等人在表 2 中报告，Llama-7B 上采用多智能体对话的 LTC 在 HotpotQA 上的 EM 为 [33.2](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.13.3)，比 PaLM-62B 上的 ReAct-Tuning 高约 0.6 分。[第 4.3 节脚注](https://arxiv.org/html/2310.01444v3#S4.SS3.SSS0.Px2.p1.1)说明，后者的 [32.6](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.7.3) 由 Wang 等人根据 Yao 等人的图 3 估读。

如果综述想讨论同一个底座上两种方法的表现，换一对数更合适。

> Wang 等人在 [HotpotQA 实验](https://arxiv.org/html/2310.01444v3#S4.SS1.SSS0.Px2.p1.1)中用同一底座 Llama-7B 比较了两种方法。表 2 中，LTC（多智能体对话）与 ReAct-Tuning 的 EM 分别为 [33.2](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.13.3) 和 [28.2](https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.11.3)，相差 5.0 分。

我会给每句话留三个能点开的出处。两个链接分别指向拿来做减法的格子，第三个指向解释这些数字怎么来的方法段或脚注。开头那句话，问题就出在第三处。

---

**数据与署名**　两篇论文均标注 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

- Kuan Wang、Yadong Lu、Michael Santacroce、Yeyun Gong、Chao Zhang、Yelong Shen，[Adapting LLM Agents with Universal Feedback in Communication](https://arxiv.org/html/2310.01444v3)，arXiv v3。本文选取表 2 的 7 行，展开跨行单元格、添加链接、核对空格归属并计算分差。
- Shunyu Yao、Jeffrey Zhao、Dian Yu、Nan Du、Izhak Shafran、Karthik Narasimhan、Yuan Cao，[ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/html/2210.03629v3)，arXiv v3。图 3 用于追溯估值，附录表 5 用于核对 500 道题属于哪组实验。

**AI 使用说明**　Codex 根据已有公开案例选取了新表，完成取数、编程、实测、写作和修订。用固定版本的论文 HTML 逐格检查样本，另以 Python 十进制运算核对八个差值。开头的稿句和 33.6 都是人为构造的演示用例。
