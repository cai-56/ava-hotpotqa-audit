import { AVA } from '@antv/ava';
import { fileURLToPath } from 'node:url';

const path = fileURLToPath(new URL('table2.csv', import.meta.url));
const choices = [
  ['默认', 'top_values'],
  ['只改上限', { id: 'top_values', limit: 4 }],
  ['只改比例', { id: 'top_values', maxDistinctRatio: 1 }],
  ['两项都改', { id: 'top_values', maxDistinctRatio: 1, limit: 4 }],
];

export async function runProfiles() {
  const ava = new AVA({ llm: { model: 'unused' }, engine: { type: 'duckdb' } });
  try {
    await ava.source({ type: 'csv-file', options: { path } });
    const trials = [];
    for (const [label, option] of choices) {
      const { models: [table] } = await ava.profile({
        metrics: ['row_count', 'null_count', 'distinct_count', option],
      });
      const metrics = name => table.columns.find(col => col.name === name).metrics;
      trials.push({ label, rows: table.metrics.row_count, model: metrics('model'), method: metrics('method') });
    }
    return trials;
  } finally {
    await ava.dispose();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { label, rows, model, method } of await runProfiles()) {
    const counts = model.top_values?.map(v => v.value + '=' + v.count).join(', ') ?? 'undefined';
    console.log(label + ' | 行数 ' + rows + '，方法 ' + method.distinct_count +
      ' 种，模型 ' + model.distinct_count + ' 种，空模型 ' + model.null_count + ' 行 | ' + counts);
  }
}
