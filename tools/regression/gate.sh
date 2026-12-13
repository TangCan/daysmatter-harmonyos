#!/bin/bash
# 发布门禁一键脚本：版本号校验 + 全量用例 + 静态检查 + 签名校验 + 报告
# 用法： tools/regression/gate.sh            日常自检
#        tools/regression/gate.sh --release  上传审核前
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
node tools/regression/run.js "$@"
STATUS=$?
echo ""
echo "报告：$ROOT/reports/LATEST.md"
exit $STATUS
