/**
 * 回归测试执行入口（供 node --test 调用）
 * 跑完所有 hypium 用例后，把逐用例结果写到 .regression/results.json，
 * 供 run.js 做"功能 → 用例"映射与报告生成。
 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '../..');
const hypium = require(path.join(ROOT, 'tools/coverage/hypium.js'));

test('regression: 全量功能用例', async () => {
  const mod = require(path.join(ROOT, '.coverage/tests-out/test/List.test.js'));
  const suite = typeof mod === 'function' ? mod : mod.default;
  suite();
  const res = await hypium.runAll();

  const outDir = path.join(ROOT, '.regression');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({
    passed: res.passed,
    failed: res.failed,
    total: res.passed + res.failed,
    records: res.records || [],
    failures: (res.failures || []).map((f) => ({
      suite: f.suite,
      name: f.name,
      message: f.error && f.error.message ? f.error.message : String(f.error)
    }))
  }, null, 2));

  assert.strictEqual(res.failed, 0, `${res.failed} 个用例失败`);
});
