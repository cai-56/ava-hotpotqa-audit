import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { AVA } from '@antv/ava';

const path = fileURLToPath(new URL('table2.csv', import.meta.url));
const anchor = 'https://arxiv.org/html/2310.01444v3#S4.T2.fig1.2.1.13.3';
const multi = 'LTC(multi-agent dialogue)';
const single = 'LTC(single-agent monologue)';
// 取自原表的七条记录，按原表链接排序后计算。复核方式见 trace.py。
const fingerprint = '856f73c38c2ae9a107e9bfcaf0935cfd5850a3253d48a7865aa91ceb61f8f03e';

async function check(ava) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--single')) {
    throw new Error('用法为 node check.mjs 或 node check.mjs --single');
  }
  const method = args.length ? single : multi;
  await ava.source({ type: 'csv-file', options: { path } });
  const profile = await ava.profile({ metrics: ['row_count', 'null_count', 'top_values'] });
  const [table] = profile.models;
  const metrics = name => table.columns.find(c => c.name === name).metrics;
  const counts = metrics('method').top_values;

  // 在四舍五入和补全模型名之前检查原始值。换行格式和行序不影响核对。
  const sample = await ava.query('SELECT model, method, em, source_url FROM data ORDER BY source_url');
  const rows = sample.data.map(r => [r.model, r.method, r.em, r.source_url]);
  if (rows.length !== 7 || table.metrics.row_count !== 7) {
    throw new Error(`应有 7 行，实有 ${table.metrics.row_count} 行。请检查重复或遗漏。`);
  }
  const actual = createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  if (actual !== fingerprint) {
    throw new Error('7 行数据与核过的原表不一致。请用 trace.py 对照表 2，已停止计算。');
  }

  const target = `model = 'Llama-7B' AND method = '${method}'`;
  const raw = await ava.query(`SELECT em FROM data WHERE ${target}`);
  const blank = await ava.query('SELECT method, em, source_url FROM data WHERE model IS NULL');
  // 根据 Wang 等表 2 和 §4.3，仅对指定单元格补全模型名。
  const result = await ava.query(`
    WITH scores AS (
      SELECT CASE WHEN model IS NULL AND source_url = '${anchor}'
                  THEN 'Llama-7B' ELSE model END AS model,
             method, CAST(em AS DECIMAL(4,1)) AS em
      FROM data
    )
    SELECT t.em AS ltc, b.model AS baseline, b.em AS react, t.em - b.em AS gap
    FROM (SELECT * FROM scores WHERE ${target}) t
    CROSS JOIN (SELECT * FROM scores WHERE method = 'ReAct-Tuning') b
    ORDER BY b.em DESC
  `);
  if (result.data.length !== 4 || new Set(result.data.map(r => r.baseline)).size !== 4) {
    throw new Error('配对应包含四个不同的基线模型，请核对筛选条件。');
  }

  console.log(`rows=${table.metrics.row_count} model_null=${metrics('model').null_count}`);
  console.log(counts.map(v => `${v.value}=${v.count}`).join(' | '));
  console.log(`Llama-7B ${method} | raw_hits=${raw.data.length}`);
  console.log(`空格所在行  ${blank.data[0].em}  ${blank.data[0].source_url}`);
  for (const { ltc, baseline, react, gap } of result.data) {
    console.log(`${baseline.padEnd(10)} ${ltc.toFixed(1)} - ${react.toFixed(1)} = ${gap > 0 ? '+' : ''}${gap.toFixed(1)}`);
  }
  console.log('PaLM 两行来自图上估读。分差不能直接换算成答对题数。');
}

const ava = new AVA({ llm: { model: 'unused' }, engine: { type: 'duckdb' } });
try {
  await check(ava);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await ava.dispose();
}
