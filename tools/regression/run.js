#!/usr/bin/env node
/**
 * 功能回归门禁（防功能退化）
 *
 * 用法：
 *   node tools/regression/run.js              # 日常自检
 *   node tools/regression/run.js --release    # 上传审核前的发布门禁（额外校验版本号、签名产物）
 *   node tools/regression/run.js --no-build   # 跳过 ArkTS→JS 转译（复用上次产物，更快）
 *   node tools/regression/run.js --threshold=95
 *
 * 产出：
 *   reports/regression-YYYYMMDD-HHmm.md   本次报告
 *   reports/LATEST.md                     最新报告（永远指向最近一次）
 *   reports/功能清单.md                    功能基线清单
 * 退出码 0 = 全部通过，可上传；非 0 = 有回归，禁止上传。
 */
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const { FEATURES } = require('./features');
const { CHECKS, appInfo } = require('./checks');

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2);
const RELEASE = args.includes('--release');
const NO_BUILD = args.includes('--no-build');
let threshold = 95;
for (const a of args) {
  const m = /^--threshold=(\d+(?:\.\d+)?)$/.exec(a);
  if (m) {
    threshold = Number(m[1]);
  }
}

const C = {
  reset: '\u001b[0m',
  red: '\u001b[31m',
  green: '\u001b[32m',
  yellow: '\u001b[33m',
  gray: '\u001b[90m',
  bold: '\u001b[1m'
};

function log(msg) {
  process.stdout.write(msg + '\n');
}

// ---------------------------------------------------------------- 1. 转译 + 跑用例
function buildSources() {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/coverage/build.js')], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  if (r.status !== 0) {
    log(C.red + '[1/5] 源码转译失败' + C.reset);
    log((r.stdout || '') + (r.stderr || ''));
    process.exit(1);
  }
  log(C.gray + '[1/5] 源码转译完成（model/ common/ → .coverage）' + C.reset);
}

function runTests() {
  const cliArgs = [
    '--test',
    '--experimental-test-coverage',
    '--enable-source-maps',
    `--test-coverage-lines=${threshold}`,
    `--test-coverage-branches=${threshold}`,
    `--test-coverage-functions=${threshold}`,
    '--test-coverage-exclude=**/WorkBuddy.app/**',
    '--test-coverage-exclude=**/node_modules/**',
    '--test-coverage-exclude=**/tools/**',
    '--test-coverage-exclude=**/tests-out/**',
    '--test-coverage-exclude=**/src/test/**',
    path.join(__dirname, 'entry.js')
  ];
  const r = spawnSync(process.execPath, cliArgs, { cwd: ROOT, encoding: 'utf8' });
  const output = (r.stdout || '') + (r.stderr || '');
  let results = { total: 0, passed: 0, failed: 0, records: [], failures: [] };
  const file = path.join(ROOT, '.regression/results.json');
  if (fs.existsSync(file)) {
    results = JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  log(C.gray + `[2/5] 用例执行完成：通过 ${results.passed} / 失败 ${results.failed}` + C.reset);
  return { code: r.status === null ? 1 : r.status, output, results };
}

/** 从 node 覆盖率表格里解析总体与文件明细 */
function parseCoverage(output) {
  const rows = [];
  let all = null;
  for (const line of output.split('\n')) {
    if (line.indexOf('|') < 0) {
      continue;
    }
    const cells = line.split('|').map((s) => s.trim());
    if (cells.length < 4) {
      continue;
    }
    const name = cells[0].replace(/^[\s#ℹ]+/, '').trim();
    const nums = cells.slice(1, 4).map(Number);
    if (nums.some((n) => Number.isNaN(n))) {
      continue;
    }
    const row = { name, lines: nums[0], branches: nums[1], functions: nums[2] };
    if (name === 'all files') {
      all = row;
    } else if (/\.(ets|js)$/.test(name)) {
      rows.push(row);
    }
  }
  return { all, files: rows.sort((a, b) => a.name.localeCompare(b.name)) };
}

// ---------------------------------------------------------------- 2. 签名校验
function verifySignature() {
  if (!RELEASE) {
    return { ok: true, detail: '（非发布模式跳过）', skipped: true };
  }
  const info = appInfo();
  const app = path.join(ROOT, 'releases', `记得那天-${info.versionName}-signed.app`);
  if (!fs.existsSync(app)) {
    return { ok: false, detail: '签名包不存在，无法校验' };
  }
  const javaHome = '/Applications/DevEco-Studio.app/Contents/jbr/Contents/Home';
  const jar = '/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony/toolchains/lib/hap-sign-tool.jar';
  if (!fs.existsSync(javaHome) || !fs.existsSync(jar)) {
    return { ok: true, detail: '本机缺少签名工具，已跳过（仅检查产物存在）', skipped: true };
  }
  const tmp = require('os').tmpdir();
  const r = spawnSync(path.join(javaHome, 'bin/java'), [
    '-jar', jar, 'verify-app',
    '-inFile', app,
    '-outCertChain', path.join(tmp, 'regression-verify.cer'),
    '-outProfile', path.join(tmp, 'regression-verify.p7b')
  ], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  if (out.indexOf('Verify success') >= 0) {
    return { ok: true, detail: 'verify-app: Verify success' };
  }
  return { ok: false, detail: '签名校验失败：' + out.split('\n').filter(Boolean).slice(-2).join(' / ') };
}

// ---------------------------------------------------------------- 3. 静态检查
function runChecks(ctx) {
  const results = [];
  for (const c of CHECKS) {
    let r;
    try {
      r = c.run(ctx);
    } catch (e) {
      r = { ok: false, detail: '检查异常：' + (e && e.message ? e.message : String(e)) };
    }
    results.push({ id: c.id, name: c.name, ok: r.ok, detail: r.detail, skipped: r.skipped === true });
  }
  const sig = verifySignature();
  results.push({
    id: 'release-signature',
    name: '发布包签名有效',
    ok: sig.ok,
    detail: sig.detail,
    skipped: sig.skipped === true
  });
  log(C.gray + `[3/5] 静态检查完成：${results.filter((r) => r.ok).length}/${results.length} 通过` + C.reset);
  return results;
}

// ---------------------------------------------------------------- 4. 功能映射
function matchSuite(records, suite) {
  if (suite.indexOf(' > ') >= 0) {
    return records.filter((r) => (r.suite + ' > ' + r.name) === suite);
  }
  return records.filter((r) => r.suite === suite || r.suite.indexOf(suite + ' > ') === 0);
}

function mapFeatures(results, checks) {
  const checkMap = new Map(checks.map((c) => [c.id, c]));
  const usedSuites = new Set();
  const rows = FEATURES.map((f) => {
    let total = 0;
    let passed = 0;
    const missing = [];
    for (const s of f.suites || []) {
      const hit = matchSuite(results.records || [], s);
      if (hit.length === 0) {
        missing.push(s);
        continue;
      }
      usedSuites.add(s);
      total += hit.length;
      passed += hit.filter((r) => r.ok).length;
    }
    const myChecks = (f.checks || []).map((id) => checkMap.get(id)).filter(Boolean);
    const checkFailed = myChecks.filter((c) => !c.ok);
    const checkSkipped = myChecks.filter((c) => c.skipped);
    const checkOk = myChecks.filter((c) => c.ok && !c.skipped);

    let status = 'PASS';
    const reasons = [];
    if (missing.length > 0) {
      status = 'FAIL';
      reasons.push('缺少测试套件：' + missing.join(', '));
    }
    if (total > 0 && passed < total) {
      status = 'FAIL';
      reasons.push(`${total - passed} 个用例失败`);
    }
    if (checkFailed.length > 0) {
      status = 'FAIL';
      reasons.push('静态检查未过：' + checkFailed.map((c) => c.name).join(', '));
    }
    if (status === 'PASS' && total === 0 && checkOk.length === 0 && checkSkipped.length > 0) {
      status = 'SKIP';
      reasons.push('本次仅含跳过项');
    }
    if (status === 'PASS' && total === 0 && myChecks.length === 0) {
      status = 'FAIL';
      reasons.push('没有任何测试或检查覆盖该功能');
    }
    return {
      id: f.id,
      name: f.name,
      category: f.category,
      desc: f.desc,
      suites: f.suites || [],
      total,
      passed,
      failed: total - passed,
      checks: myChecks,
      status,
      reason: reasons.join('；')
    };
  });

  // 反向检查：用例存在但未登记到功能清单 → 提醒补充
  const declared = new Set();
  for (const f of FEATURES) {
    for (const s of f.suites || []) {
      declared.add(s);
    }
  }
  const allSuites = Array.from(new Set((results.records || []).map((r) => r.suite)));
  const unmapped = allSuites.filter((s) => !declared.has(s) && !declared.has(s.split(' > ')[0]));
  return { rows, unmapped };
}

// ---------------------------------------------------------------- 5. 报告
function pad(s, n) {
  const str = String(s);
  const width = [...str].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 2 : 1), 0);
  return str + ' '.repeat(Math.max(0, n - width));
}

function renderReport(ctx) {
  const { results, coverage, checks, features, unmapped } = ctx;
  const failedRows = features.rows.filter((r) => r.status === 'FAIL');
  const pass = failedRows.length === 0 && results.failed === 0;
  const info = appInfo();
  const now = new Date();
  const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ` +
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const lines = [];
  lines.push('# 记得那天 · 功能回归测试报告');
  lines.push('');
  lines.push(`- 执行时间：${ts}`);
  lines.push(`- 版本：${info.versionName}（versionCode ${info.versionCode}）`);
  lines.push(`- 包名：${info.bundleName}`);
  lines.push(`- 模式：${RELEASE ? '**发布门禁（上传审核前）**' : '日常自检'}`);
  lines.push(`- 结论：${pass ? '✅ **通过，可以上传审核**' : '❌ **未通过，禁止上传**'}`);
  lines.push('');
  lines.push('## 汇总');
  lines.push('');
  lines.push('| 指标 | 数值 |');
  lines.push('|---|---|');
  lines.push(`| 功能项 | ${features.rows.length}（通过 ${features.rows.filter((r) => r.status === 'PASS').length}，失败 ${failedRows.length}） |`);
  lines.push(`| 用例 | ${results.total}（通过 ${results.passed}，失败 ${results.failed}） |`);
  lines.push(`| 静态检查 | ${checks.filter((c) => !c.skipped).length} 项，通过 ${checks.filter((c) => c.ok && !c.skipped).length} |`);
  if (coverage.all) {
    lines.push(`| 覆盖率（行/分支/函数） | ${coverage.all.lines}% / ${coverage.all.branches}% / ${coverage.all.functions}%（阈值 ${threshold}%） |`);
  }
  lines.push('');
  lines.push('## 功能明细');
  lines.push('');
  lines.push('| 状态 | 功能 | 类别 | 用例 | 静态检查 | 备注 |');
  lines.push('|---|---|---|---|---|---|');
  for (const r of features.rows) {
    const mark = r.status === 'PASS' ? '✅' : r.status === 'SKIP' ? '⏭️' : '❌';
    const checkText = r.checks.length === 0
      ? '-'
      : `${r.checks.filter((c) => c.ok && !c.skipped).length}/${r.checks.filter((c) => !c.skipped).length}`;
    const testText = r.total === 0 ? '-' : `${r.passed}/${r.total}`;
    lines.push(`| ${mark} | ${r.name} | ${r.category} | ${testText} | ${checkText} | ${r.reason || ''} |`);
  }
  lines.push('');

  if (failedRows.length > 0) {
    lines.push('## 失败功能');
    lines.push('');
    for (const r of failedRows) {
      lines.push(`### ❌ ${r.name}（${r.id}）`);
      lines.push('');
      lines.push(`- 说明：${r.desc}`);
      lines.push(`- 原因：${r.reason}`);
      const fails = (results.failures || []).filter((f) =>
        r.suites.some((s) => f.suite === s || f.suite.indexOf(s + ' > ') === 0));
      if (fails.length > 0) {
        lines.push('- 失败用例：');
        for (const f of fails.slice(0, 10)) {
          lines.push(`  - \`${f.suite} > ${f.name}\`：${f.message}`);
        }
      }
      lines.push('');
    }
  }

  const failedChecks = checks.filter((c) => !c.ok);
  lines.push('## 静态检查明细');
  lines.push('');
  lines.push('| 结果 | 检查项 | 说明 |');
  lines.push('|---|---|---|');
  for (const c of checks) {
    const mark = c.skipped ? '⏭️' : c.ok ? '✅' : '❌';
    lines.push(`| ${mark} | ${c.name} | ${String(c.detail).replace(/\|/g, '\\|')} |`);
  }
  lines.push('');

  if (coverage.all) {
    lines.push('## 覆盖率');
    lines.push('');
    lines.push('| 文件 | 行 | 分支 | 函数 |');
    lines.push('|---|---|---|---|');
    lines.push(`| **全部** | **${coverage.all.lines}%** | **${coverage.all.branches}%** | **${coverage.all.functions}%** |`);
    for (const f of coverage.files) {
      lines.push(`| ${f.name} | ${f.lines}% | ${f.branches}% | ${f.functions}% |`);
    }
    lines.push('');
  }

  if (unmapped.length > 0) {
    lines.push('## 未归类的测试套件（建议在 features.js 补登记）');
    lines.push('');
    for (const s of unmapped) {
      lines.push(`- ${s}`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  lines.push('> 本报告由 `node tools/regression/run.js` 生成。' +
    '发布流程：升版本号 → 构建 → 签名 → `--release` 跑门禁 → 报告通过后才上传 AGC。');
  return { text: lines.join('\n'), pass };
}

function writeReports(text) {
  const dir = path.join(ROOT, 'reports');
  fs.mkdirSync(dir, { recursive: true });
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}` +
    `-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const file = path.join(dir, `regression-${stamp}.md`);
  fs.writeFileSync(file, text);
  fs.writeFileSync(path.join(dir, 'LATEST.md'), text);

  const rows = FEATURES.map((f) => {
    const suites = (f.suites || []).length;
    const checks = (f.checks || []).length;
    return `| ${f.name} | ${f.category} | ${suites} | ${checks} | ${f.desc} |`;
  });
  const list = [
    '# 功能清单（回归基线）',
    '',
    '> 由 `tools/regression/features.js` 生成，请勿手改本文件；改功能请改清单源文件。',
    '',
    '| 功能 | 类别 | 测试套件 | 静态检查 | 说明 |',
    '|---|---|---|---|---|',
    ...rows,
    '',
    `共 ${FEATURES.length} 项功能。`
  ].join('\n');
  fs.writeFileSync(path.join(dir, '功能清单.md'), list);
  return file;
}

// ---------------------------------------------------------------- main
function main() {
  log(C.bold + `\n=== 记得那天 · 功能回归门禁（${RELEASE ? '发布模式' : '日常模式'}）===\n` + C.reset);

  if (!NO_BUILD) {
    buildSources();
  } else {
    log(C.gray + '[1/5] 跳过转译（--no-build）' + C.reset);
  }

  const { output, results } = runTests();
  const coverage = parseCoverage(output);
  const checks = runChecks({ release: RELEASE });
  const features = mapFeatures(results, checks);

  log(C.gray + '[4/5] 功能映射完成' + C.reset);
  log('');
  log(C.bold + pad('功能', 22) + pad('用例', 10) + pad('检查', 8) + '状态' + C.reset);
  for (const r of features.rows) {
    const testText = r.total === 0 ? '-' : `${r.passed}/${r.total}`;
    const checkText = r.checks.length === 0
      ? '-'
      : `${r.checks.filter((c) => c.ok && !c.skipped).length}/${r.checks.filter((c) => !c.skipped).length}`;
    const color = r.status === 'PASS' ? C.green : r.status === 'SKIP' ? C.yellow : C.red;
    log(pad(r.name, 22) + pad(testText, 10) + pad(checkText, 8) + color + r.status + C.reset +
      (r.reason ? C.gray + '  ' + r.reason + C.reset : ''));
  }

  if ((results.failures || []).length > 0) {
    log('');
    log(C.red + '失败用例：' + C.reset);
    for (const f of results.failures.slice(0, 15)) {
      log(`  · ${f.suite} > ${f.name}`);
      log(C.gray + `    ${f.message}` + C.reset);
    }
  }

  if (coverage.all) {
    log('');
    log(`覆盖率：行 ${coverage.all.lines}% / 分支 ${coverage.all.branches}% / 函数 ${coverage.all.functions}%` +
      (coverage.all.lines < threshold || coverage.all.branches < threshold || coverage.all.functions < threshold
        ? C.red + `  ← 低于阈值 ${threshold}%` + C.reset
        : C.green + '  ✓' + C.reset));
  }

  const report = renderReport({ results, coverage, checks, features, unmapped: features.unmapped });
  const file = writeReports(report.text);

  const coverageBroken = coverage.all && (coverage.all.lines < threshold ||
    coverage.all.branches < threshold || coverage.all.functions < threshold);

  log('');
  log(C.gray + '[5/5] 报告已生成：' + path.relative(ROOT, file) + C.reset);
  log('');
  if (report.pass && !coverageBroken) {
    log(C.green + C.bold + '✅ 全部门禁通过' + C.reset +
      (RELEASE ? '，可以上传 AGC 审核。' : '。'));
    process.exit(0);
  }
  log(C.red + C.bold + '❌ 门禁未通过，禁止上传。' + C.reset + ' 详见报告。');
  process.exit(1);
}

main();
