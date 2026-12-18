import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { runProfiles } from '../profile.mjs';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const csv = read('table2.csv');
const paper = read('01-ava-hotpotqa.md');
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const trace = ['-X', 'utf8', 'trace.py', 'fixtures/table2.html'];

function run(binary, args, cwd = root, fail = false) {
  const r = spawnSync(binary, args, { cwd, encoding: 'utf8', timeout: 30000 });
  if (r.error) throw r.error;
  assert.equal(r.status, fail ? 1 : 0, r.stderr || r.stdout);
  if (fail) assert.equal(r.stdout, '', '错误的样本不应输出分差');
  return (fail ? r.stderr : r.stdout).trim();
}

test('表 2 摘录与 CSV 逐格核对，独立生成 Node 使用的指纹', () => {
  const out = run(python, trace);
  assert.match(out, /^7\/7/);
  const fingerprint = out.match(/SHA-256 ([0-9a-f]{64})/)[1];
  assert.ok(read('check.mjs').includes(fingerprint));
});

test('默认不返回模型频次。上限与非空取值比例分别控制不同条件', async () => {
  const trials = await runProfiles();
  assert.deepEqual(trials.map(t => t.model.top_values?.length), [undefined, undefined, 3, 4]);
  for (const { rows, model, method } of trials) {
    assert.deepEqual([rows, model.distinct_count, model.null_count], [7, 4, 1]);
    assert.equal(method.distinct_count, 3);
    assert.deepEqual(method.top_values.map(v => v.count), [4, 2, 1]);
  }
  assert.deepEqual(trials.at(-1).model.top_values.map(v => [v.value, v.count]),
    [['Llama-7B', 2], ['Llama2-13B', 2], ['PaLM-62B', 1], ['PaLM-8B', 1]]);
});

// Read the article's actual comparison table. Use integer tenths for independent arithmetic.
const rows = paper.split(/\r?\n/).filter(line => /^\| (Llama|PaLM)/.test(line) && line.includes(' | ['));
const tenths = value => {
  const normalized = value.replace('−', '-');
  assert.match(normalized, /^[+-]?\d+\.\d$/);
  return Number(normalized.replace('.', ''));
};
for (const [name, args, hits, score, column] of [
  ['多智能体', [], 0, '33.2', 2],
  ['单智能体', ['--single'], 1, '31.0', 3],
]) {
  test(name + '的原始筛选、空白模型格和四个分差与文章相符', () => {
    const lines = run(process.execPath, ['check.mjs', ...args]).split(/\r?\n/);
    assert.equal(lines[0], 'rows=7 model_null=1');
    assert.ok(lines[2].endsWith('raw_hits=' + hits));
    assert.match(lines[3], /33\.2\s+https:\/\/arxiv\.org\/html\/2310\.01444v3#S4\.T2\.fig1\.2\.1\.13\.3$/);
    assert.equal(rows.length, 4);
    assert.equal(lines.length, 9);
    for (const [i, row] of rows.entries()) {
      const fields = row.split('|').slice(1, -1).map(x => x.trim());
      const [, baseline, url] = fields[1].match(/^\[([\d.]+)\]\(([^)]+)\)$/);
      assert.ok(csv.includes([fields[0], 'ReAct-Tuning', baseline, url].join(',')));
      assert.equal(tenths(score) - tenths(baseline), tenths(fields[column]));
      assert.deepEqual(lines[4 + i].split(/\s+/),
        [fields[0], score, '-', baseline, '=', fields[column].replace('−', '-')]);
    }
  });
}

function withSample(source, fn) {
  // Make a fresh copy under the package so Node can resolve the same installed AVA.
  const dir = mkdtempSync(new URL('./sample-', import.meta.url));
  try {
    for (const f of ['check.mjs', 'trace.py']) copyFileSync(new URL(f, root), join(dir, f));
    writeFileSync(join(dir, 'table2.csv'), source);
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('32.6 误抄成 33.6 会被拦截，原表定位到第二行', () => {
  withSample(csv.replace(',32.6,', ',33.6,'), dir => {
    assert.match(run(process.execPath, ['check.mjs'], dir, true), /停止计算/);
    const error = run(python, [...trace.slice(0, -1), '../../fixtures/table2.html'], dir, true);
    assert.match(error, /第 2 行.*33\.6.*32\.6.*\.7\.3/);
  });
});

test('重复基线时拒绝输出，打乱行序不改变分差', () => {
  const [header, ...body] = csv.trim().split(/\r?\n/);
  withSample([header, ...body, body[0]].join('\n'), dir => {
    assert.match(run(process.execPath, ['check.mjs'], dir, true), /应有 7 行/);
  });
  withSample([header, ...body.reverse()].join('\n'), dir => {
    assert.equal(run(process.execPath, ['check.mjs'], dir), run(process.execPath, ['check.mjs']));
  });
});
