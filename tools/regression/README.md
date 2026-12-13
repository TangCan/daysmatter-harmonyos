# 功能回归门禁（防功能退化）

一条命令回答一个问题：**「这次改动有没有把已经交付的功能弄坏？」**

```bash
node tools/regression/run.js            # 日常自检（改完代码就应跑一次）
node tools/regression/run.js --release  # 上传 AGC 审核前必跑（额外校验版本号与签名包）
```

退出码 `0` = 全部门禁通过，可以上传；非 `0` = 有回归，禁止上传。

## 它做了什么

| 步骤 | 内容 |
|---|---|
| 1 转译 | 把 `entry/src/main/ets/{model,common}` 的 `.ets` 转成可直接在 Node 跑的逻辑模块 |
| 2 用例 | 跑 `entry/src/test` 下全部 hypium 用例（当前 247 条），逐条记录结果 |
| 3 静态检查 | 校验配置类回归点：卡片 formId key、`updateEnabled`、卡片尺寸、权限声明、页面注册、农历数据表、版本号、调试残留、发布产物与签名 |
| 4 功能映射 | 把「功能」与「测试套件 + 静态检查」对上，逐个功能给出 PASS/FAIL |
| 5 报告 | 生成 `reports/regression-<时间>.md`、`reports/LATEST.md`、`reports/功能清单.md` |

## 三个文件的分工

- `features.js` —— **功能清单（唯一事实来源）**。每个已交付功能登记一条：名称、类别、说明、对应测试套件、对应静态检查。
- `checks.js` —— 静态检查实现。凡"单测覆盖不到、但一改就出事"的点（配置、key 拼写、权限、版本号）都放这里。
- `run.js` —— 编排、映射、报告、退出码。

## 为什么能防"功能退化"

1. **功能没有测试 = 直接失败**：`features.js` 里登记的功能如果找不到对应套件，门禁判 FAIL，堵住"功能还在、测试被删"。
2. **测试没登记 = 报告里列出**：新增用例忘了登记功能，报告尾部会出现"未归类的测试套件"提醒。
3. **今天踩过的坑变成静态检查**：例如卡片 `formId` 的 key 曾被写成 `key_form_identity`，现在只要这个字符串再次出现在代码里（注释除外），门禁立刻失败。
4. **版本号硬约束**：`baseline.json` 记录已上传 AGC 的版本，`--release` 模式下版本号不高于它就直接失败，避免再犯"改完没升版本就上传"。

## 日常怎么用

```bash
# 改完代码
node tools/regression/run.js
# 看报告
open reports/LATEST.md
```

发布流程固定为五步：

1. 升 `AppScope/app.json5` 的 `versionName` / `versionCode`
2. 构建 release：`hvigorw assembleApp --mode project -p product=default -p buildMode=release`
3. 用 `hap-sign-tool sign-app` 签名（证书与口令见项目 keystore）
4. `node tools/regression/run.js --release` —— **必须通过**
5. 上传 AGC，报告中 `reports/LATEST.md` 可作为测试凭证留存

## 新增功能时

1. 先写功能与测试（`entry/src/test/xxx.test.ets`，并注册到 `List.test.ets`）。
2. 在 `features.js` 增加一条登记，`suites` 填 `describe` 名称；如需配置校验，在 `checks.js` 加检查并填到 `checks`。
3. 跑 `node tools/regression/run.js`，确认该功能显示 PASS。

## 注意

- 逻辑测试跑在 Node 里，`@kit.*` 系统能力由 `tools/coverage/stubs` 打桩，**不替代真机测试**；UI 布局、卡片视觉、提醒实际弹出仍要在真机确认。
- 覆盖率只统计应用代码（`model/`、`common/`），阈值默认 95%（行/分支/函数），可用 `--threshold=` 调整。
