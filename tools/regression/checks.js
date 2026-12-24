/**
 * 静态检查：针对无法用纯函数单测覆盖的"配置/装配类"回归点
 *
 * 这些检查的价值在于防住"今天踩过的坑"再次出现，例如：
 * - 卡片 formId 的 key 拼错（key_form_identity）
 * - form_config.json 关掉定时刷新（updateEnabled=false）
 * - 忘了升版本号就打包上传
 * - 页面写了但没在 main_pages.json 注册
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function walk(dir, acc) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      walk(full, acc);
    } else {
      acc.push(full);
    }
  }
  return acc;
}

/** 去掉注释，避免"说明文字里提到旧写法"被误判为代码回归 */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** 取 app.json5 中的 versionCode / versionName / bundleName */
function appInfo() {
  const src = read('AppScope/app.json5');
  const code = /"versionCode"\s*:\s*(\d+)/.exec(src);
  const name = /"versionName"\s*:\s*"([^"]+)"/.exec(src);
  const bundle = /"bundleName"\s*:\s*"([^"]+)"/.exec(src);
  return {
    versionCode: code ? Number(code[1]) : NaN,
    versionName: name ? name[1] : '',
    bundleName: bundle ? bundle[1] : ''
  };
}

const CHECKS = [
  {
    id: 'app-version',
    name: '版本号合法且高于已提交版本',
    run(ctx) {
      const info = appInfo();
      const problems = [];
      if (!/^\d+\.\d+\.\d+$/.test(info.versionName)) {
        problems.push(`versionName 格式不合法：${info.versionName || '(空)'}`);
      }
      if (!Number.isInteger(info.versionCode) || info.versionCode <= 0) {
        problems.push(`versionCode 不合法：${info.versionCode}`);
      }
      const base = JSON.parse(read('tools/regression/baseline.json'));
      if (info.versionCode < base.minVersionCode) {
        problems.push(`versionCode ${info.versionCode} 低于基线 ${base.minVersionCode}`);
      }
      if (ctx.release && base.lastSubmitted && info.versionCode <= base.lastSubmitted.versionCode) {
        problems.push(
          `当前 versionCode ${info.versionCode} 未高于已上传版本 ` +
          `${base.lastSubmitted.versionName}(${base.lastSubmitted.versionCode})，必须先升版本号`
        );
      }
      return problems.length === 0
        ? { ok: true, detail: `${info.versionName} / ${info.versionCode}` }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'bundle-name',
    name: '包名与上架应用一致',
    run() {
      const info = appInfo();
      const expect = 'com.richardtang.daysmatter';
      return info.bundleName === expect
        ? { ok: true, detail: info.bundleName }
        : { ok: false, detail: `包名为 ${info.bundleName}，期望 ${expect}` };
    }
  },
  {
    id: 'pages-registered',
    name: '页面均已在 main_pages.json 注册',
    run() {
      const pagesDir = path.join(ROOT, 'entry/src/main/ets/pages');
      const files = fs.readdirSync(pagesDir).filter((f) => f.endsWith('.ets'));
      const cfg = JSON.parse(read('entry/src/main/resources/base/profile/main_pages.json'));
      const registered = new Set((cfg.src || []).map((s) => s.replace(/\.ets$/, '')));
      const missing = files
        .map((f) => 'pages/' + f.replace(/\.ets$/, ''))
        .filter((p) => !registered.has(p));
      return missing.length === 0
        ? { ok: true, detail: `${files.length} 个页面已注册` }
        : { ok: false, detail: '未注册：' + missing.join(', ') };
    }
  },
  {
    id: 'no-console-log',
    name: '主代码无 console.log 调试残留',
    run() {
      const files = walk(path.join(ROOT, 'entry/src/main/ets'), []).filter((f) => f.endsWith('.ets'));
      const hits = [];
      for (const f of files) {
        const text = fs.readFileSync(f, 'utf8');
        if (/console\.(log|debug)\(/.test(text)) {
          hits.push(path.relative(ROOT, f));
        }
      }
      return hits.length === 0
        ? { ok: true, detail: `扫描 ${files.length} 个文件，无残留` }
        : { ok: false, detail: '存在调试输出：' + hits.join(', ') };
    }
  },
  {
    id: 'lunar-table',
    name: '农历数据表完整（1900-2100，201 项）',
    run() {
      const src = read('entry/src/main/ets/model/LunarCalendar.ets');
      const m = /const LUNAR_INFO: number\[\] = \[([\s\S]*?)\];/.exec(src);
      if (!m) {
        return { ok: false, detail: '未找到 LUNAR_INFO 数据表' };
      }
      const values = m[1].split(/[,\s]+/).filter((s) => /^\d+$/.test(s)).map(Number);
      if (values.length !== 201) {
        return { ok: false, detail: `数据表长度 ${values.length}，期望 201` };
      }
      if (values[0] !== 19416) {
        return { ok: false, detail: `1900 年首值 ${values[0]}，期望 19416` };
      }
      if (values.some((v) => !Number.isInteger(v) || v <= 0)) {
        return { ok: false, detail: '数据表存在非法值' };
      }
      return { ok: true, detail: '201 项，首值 19416' };
    }
  },
  {
    id: 'festival-no-hardcode',
    name: '农历节日不再写死年份对照表',
    run() {
      const src = read('entry/src/main/ets/common/FestivalTemplates.ets');
      const bad = ['2026-02-17', '2026-09-25', '2027-02-06'].filter((d) => src.indexOf(d) >= 0);
      return bad.length === 0
        ? { ok: true, detail: '按农历算法换算' }
        : { ok: false, detail: '仍有写死的农历节日日期：' + bad.join(', ') };
    }
  },
  {
    id: 'form-config-refresh',
    name: '卡片已开启每日定点刷新',
    run() {
      const cfg = JSON.parse(read('entry/src/main/resources/base/profile/form_config.json'));
      const form = (cfg.forms || [])[0] || {};
      const problems = [];
      if (form.updateEnabled !== true) {
        problems.push('updateEnabled 不为 true，卡片不会自动刷新');
      }
      if (typeof form.scheduledUpdateTime !== 'string' || !/^\d{2}:\d{2}$/.test(form.scheduledUpdateTime)) {
        problems.push('scheduledUpdateTime 缺失或格式错误');
      }
      return problems.length === 0
        ? { ok: true, detail: `updateEnabled=true @ ${form.scheduledUpdateTime}` }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'form-dimensions',
    name: '卡片尺寸包含 2*2 与 2*4',
    run() {
      const cfg = JSON.parse(read('entry/src/main/resources/base/profile/form_config.json'));
      const form = (cfg.forms || [])[0] || {};
      const dims = form.supportDimensions || [];
      const missing = ['2*2', '2*4'].filter((d) => dims.indexOf(d) < 0);
      if (missing.length > 0) {
        return { ok: false, detail: '缺少尺寸：' + missing.join(', ') };
      }
      if (dims.indexOf(form.defaultDimension) < 0) {
        return { ok: false, detail: `默认尺寸 ${form.defaultDimension} 不在支持列表内` };
      }
      return { ok: true, detail: dims.join(' / ') };
    }
  },
  {
    id: 'form-id-key',
    name: '卡片 formId 使用官方 key（防止拼错复活）',
    run() {
      const src = stripComments(read('entry/src/main/ets/entryformability/EntryFormAbility.ets'));
      if (src.indexOf('key_form_identity') >= 0) {
        return { ok: false, detail: '出现错误拼写 key_form_identity，formId 会取到空值' };
      }
      if (src.indexOf('ohos.extra.param.key.form_identity') < 0) {
        return { ok: false, detail: '未使用官方 key ohos.extra.param.key.form_identity' };
      }
      return { ok: true, detail: 'key.form_identity 正确' };
    }
  },
  {
    id: 'card-self-heal',
    name: '卡片更新带自愈登记（旧卡片可恢复推送）',
    run() {
      const src = read('entry/src/main/ets/entryformability/EntryFormAbility.ets');
      const problems = [];
      if (src.indexOf('onUpdateForm') < 0) {
        problems.push('缺少 onUpdateForm');
      }
      if (!/heal|registerFormId/.test(src)) {
        problems.push('onUpdateForm 未做 formId 补登记（旧卡片升级后可能仍不刷新）');
      }
      return problems.length === 0
        ? { ok: true, detail: '含自愈登记' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'card-overdue-sinking',
    name: '卡片已过事件沉底且弱化（未来优先）',
    run() {
      const src = stripComments(read('entry/src/main/ets/common/CardSync.ets'));
      const card = stripComments(read('entry/src/main/ets/widget/pages/WidgetCard.ets'));
      const problems = [];
      // 1) 排序必须先按是否过期分组：出现 aOver/bOver 之类的过期标记分组比较
      if (!/Over\s*!==\s*.*Over/.test(src) && !/aOver\s*-\s*bOver/.test(src)) {
        problems.push('卡片排序未按「是否过期」分组，已过事件可能又冲到首位');
      }
      // 2) 每行 payload 带 dim 弱化标记
      if (src.indexOf("dim:") < 0 || src.indexOf("'1' : '0'") < 0) {
        problems.push('卡片行缺少 dim 弱化标记');
      }
      // 3) 卡片 UI 必须按 dim 区分颜色，且有非红色的弱化色
      if (card.indexOf('COLOR_OVERDUE') < 0 || card.indexOf("dim === '1'") < 0) {
        problems.push('WidgetCard 未根据 dim 弱化已过事件的配色');
      }
      if (card.indexOf("fontColor('#C0392B')") >= 0) {
        problems.push('WidgetCard 仍有写死的红色高亮，已过事件无法弱化');
      }
      return problems.length === 0
        ? { ok: true, detail: '未来优先 / 已过沉底 / dim 弱化齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'permission-reminder',
    name: '提醒所需权限已声明',
    run() {
      const src = read('entry/src/main/module.json5');
      return src.indexOf('ohos.permission.PUBLISH_AGENT_REMINDER') >= 0
        ? { ok: true, detail: 'PUBLISH_AGENT_REMINDER 已声明' }
        : { ok: false, detail: '缺少 PUBLISH_AGENT_REMINDER 权限' };
    }
  },
  {
    id: 'edit-panel-fixed-options',
    name: '每年重复/提醒 固定在滚动区外（切农历不消失）',
    run() {
      const src = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      // 找到 EditPanel 中带 maxHeight:360 的滚动区，到保存按钮之间的片段
      const scrollEnd = src.indexOf('constraintSize({ maxHeight: 360 })');
      const saveBtn = src.indexOf("Button(this.editingId.length > 0 ? '保存修改' : '保存倒数日')");
      if (scrollEnd < 0 || saveBtn < 0 || saveBtn <= scrollEnd) {
        return { ok: false, detail: '未定位到编辑面板滚动区/保存按钮，无法确认布局' };
      }
      const fixedZone = src.slice(scrollEnd, saveBtn);
      const problems = [];
      if (fixedZone.indexOf("Text('每年重复')") < 0) {
        problems.push('“每年重复”未固定在滚动区外的保存按钮上方');
      }
      if (fixedZone.indexOf("Text('提醒')") < 0) {
        problems.push('“提醒”未固定在滚动区外的保存按钮上方');
      }
      // 同时确认滚动区内部（EditPanel 的备注输入之前）不再残留这两个选项，避免重复渲染
      const panelStart = src.indexOf('EditPanel()');
      const scrollRegion = src.slice(panelStart, scrollEnd);
      if (scrollRegion.indexOf("Text('每年重复')") >= 0 || scrollRegion.indexOf("Text('提醒')") >= 0) {
        problems.push('滚动区内仍残留“每年重复/提醒”，农历模式下可能被挤出可视区');
      }
      return problems.length === 0
        ? { ok: true, detail: '两选项固定显示，不受历法切换影响' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'reminder-expiry-policy',
    name: '过期提醒策略：农历重复不设固定 repeat + 启动对账（防跨年漂移）',
    run() {
      const src = stripComments(read('entry/src/main/ets/common/ReminderScheduler.ets'));
      const problems = [];
      // 1) 必须能识别过期一次性事件
      if (src.indexOf('isExpired') < 0) {
        problems.push('缺少 isExpired 过期判定');
      }
      // 2) 农历重复不能设固定公历 repeat：要求存在 isLunarRepeating 判断并在 repeat 条件里排除
      if (src.indexOf('isLunarRepeating') < 0) {
        problems.push('缺少农历重复识别，可能又用回固定公历 repeat');
      }
      const repeatCond = /repeatYearly\s*&&\s*!isLunarRepeating/.test(src);
      if (!repeatCond) {
        problems.push('系统 repeat 条件未排除农历重复，跨年会在错误日期提醒');
      }
      // 3) 必须有对账重排入口
      if (!/async\s+reconcile\s*\(/.test(src)) {
        problems.push('缺少 reconcile 对账重排方法');
      }
      // 4) 页面必须在显示时触发对账
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      if (page.indexOf('onPageShow') < 0 || page.indexOf('reconcileReminders') < 0) {
        problems.push('页面未在对账入口 onPageShow 调用 reconcileReminders');
      }
      if (page.indexOf('ReminderScheduler.reconcile') < 0) {
        problems.push('reconcileReminders 未真正调用 ReminderScheduler.reconcile');
      }
      return problems.length === 0
        ? { ok: true, detail: '过期忽略 + 农历重排 + 启动对账齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'reminder-configurable-time',
    name: '提醒时间可配置：数据字段 + 调度读取 + UI 选择器齐备',
    run() {
      const model = stripComments(read('entry/src/main/ets/model/CountdownEvent.ets'));
      const sched = stripComments(read('entry/src/main/ets/common/ReminderScheduler.ets'));
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const problems = [];
      // 1) 模型必须有 remindHour/remindMinute 字段并兼容旧数据
      if (!/remindHour\s*:\s*number/.test(model) || !/remindMinute\s*:\s*number/.test(model)) {
        problems.push('CountdownEvent 缺少 remindHour/remindMinute 字段');
      }
      if (model.indexOf('normalizeRemindHour(obj.remindHour)') < 0
        || model.indexOf('normalizeRemindMinute(obj.remindMinute)') < 0) {
        problems.push('fromJson 未对提醒时间做旧数据兼容归一化');
      }
      // 2) 调度器必须读取事件自身时间，且不能再用硬编码常量
      if (sched.indexOf('normalizeRemindHour(item.remindHour)') < 0
        || sched.indexOf('normalizeRemindMinute(item.remindMinute)') < 0) {
        problems.push('scheduleFor 未读取事件的自定义提醒时间');
      }
      if (/const\s+REMIND_HOUR\s*=/.test(sched) || /const\s+REMIND_MINUTE\s*=/.test(sched)) {
        problems.push('调度器仍存在写死的 REMIND_HOUR/REMIND_MINUTE 常量');
      }
      if (!/hour:\s*rh/.test(sched) || !/minute:\s*rm/.test(sched)) {
        problems.push('提醒请求 dateTime 未使用自定义时间 rh/rm');
      }
      // 3) UI 必须提供时间选择器与保存提示
      if (page.indexOf('TimePickerDialog.show') < 0) {
        problems.push('编辑面板缺少时间选择器 TimePickerDialog');
      }
      if (page.indexOf('remindTimeText(this.formRemindHour') < 0) {
        problems.push('编辑面板未显示当前提醒时间');
      }
      if (page.indexOf('已设 ${dayLabel} ${timeLabel} 提醒') < 0) {
        problems.push('保存后未提示具体提醒时间');
      }
      return problems.length === 0
        ? { ok: true, detail: '字段 + 调度读取 + UI 选择 + 保存提示齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'detail-delete-entry',
    name: '删除入口直观：详情页删除按钮 + 二次确认 + 列表左滑提示',
    run() {
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const problems = [];
      // 1) 详情页必须有可见的删除按钮（不再只依赖隐藏的左滑手势）
      if (page.indexOf("Button('删除这个日子')") < 0) {
        problems.push('详情页缺少可见的删除按钮');
      }
      // 2) 必须有二次确认状态与确认/取消按钮，防误删
      if (!/detailConfirmDelete\s*:\s*boolean/.test(page)) {
        problems.push('缺少删除二次确认状态');
      }
      if (page.indexOf("Button('确认删除')") < 0 || page.indexOf("Button('取消')") < 0) {
        problems.push('删除二次确认缺少确认/取消按钮');
      }
      // 3) 确认后必须走删除链路并给出反馈
      if (page.indexOf('deleteFromDetail()') < 0 || page.indexOf('await this.deleteEvent(ev)') < 0) {
        problems.push('确认删除未走完整删除链路');
      }
      // 4) 列表顶部须提示左滑入口
      if (page.indexOf('左滑卡片可置顶/删除') < 0) {
        problems.push('列表缺少左滑删除提示');
      }
      return problems.length === 0
        ? { ok: true, detail: '详情页删除 + 二次确认 + 左滑提示齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'calendar-reminder-fallback',
    name: '提醒双轨：代理提醒管控 1700002 识别 + Calendar Kit 兜底',
    run() {
      const sched = stripComments(read('entry/src/main/ets/common/ReminderScheduler.ets'));
      const cal = stripComments(read('entry/src/main/ets/common/CalendarReminder.ets'));
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const mod = read('entry/src/main/module.json5');
      const problems = [];
      if (cal.indexOf('AGENT_REMINDER_RESTRICTED_CODE = 1700002') < 0) {
        problems.push('缺少代理提醒系统管控错误码 1700002 定义');
      }
      if (sched.indexOf('ReminderScheduler.lastErrorCode =') < 0) {
        problems.push('scheduleFor 未记录 publishReminder 系统错误码（仍静默吞掉）');
      }
      if (sched.indexOf('scheduleWithFallback') < 0 || sched.indexOf('CalendarReminder.upsert') < 0) {
        problems.push('缺少代理提醒受管控时的日历日程降级');
      }
      if (sched.indexOf('static async cancelAll') < 0 || sched.indexOf('CalendarReminder.remove') < 0) {
        problems.push('取消提醒未同步清理日历日程');
      }
      if (cal.indexOf('enableReminder: true') < 0 || cal.indexOf('reminderTime: [0]') < 0) {
        problems.push('日历账户未开启提醒或日程未设置准点提醒');
      }
      if (mod.indexOf('ohos.permission.WRITE_CALENDAR') < 0 || mod.indexOf('ohos.permission.READ_CALENDAR') < 0) {
        problems.push('module.json5 未声明日历读写权限');
      }
      if (page.indexOf('scheduleWithFallback') < 0 || page.indexOf('CalendarReminder.remove') < 0) {
        problems.push('页面保存/删除链路未接入双轨提醒');
      }
      return problems.length === 0
        ? { ok: true, detail: '1700002 识别 + 日历兜底 + 清理链路齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'leap-policy-supported',
    name: '闰月策略三选一与未来 20 年换算表已接入',
    run() {
      const lunar = stripComments(read('entry/src/main/ets/model/LunarCalendar.ets'));
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const problems = [];
      if (lunar.indexOf("'leap-only'") < 0 || lunar.indexOf("'next-normal'") < 0
        || lunar.indexOf('lunarBirthdayInYearWithPolicy') < 0) {
        problems.push('农历引擎缺少闰月策略实现');
      }
      if (page.indexOf('LEAP_POLICY_OPTIONS') < 0 || page.indexOf('leapPreviewItems()') < 0) {
        problems.push('编辑面板未接入闰月策略与未来换算表');
      }
      return problems.length === 0
        ? { ok: true, detail: '闰月三策略与换算表齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'multi-lead-reminder',
    name: '多档提前提醒双轨链路使用统一 leadDaysOf',
    run() {
      const model = stripComments(read('entry/src/main/ets/model/CountdownEvent.ets'));
      const sched = stripComments(read('entry/src/main/ets/common/ReminderScheduler.ets'));
      const cal = stripComments(read('entry/src/main/ets/common/CalendarReminder.ets'));
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const problems = [];
      if (model.indexOf('REMIND_LEAD_DAYS') < 0 || model.indexOf('export function leadDaysOf') < 0) {
        problems.push('模型缺少提前量候选与推导函数');
      }
      if (sched.indexOf('leadDaysOf(item)') < 0 || cal.indexOf('leadDaysOf(item)') < 0) {
        problems.push('代理提醒或日历兜底未使用统一提前量推导');
      }
      if (page.indexOf('REMIND_LEAD_OPTIONS') < 0 || page.indexOf('formLeadDays') < 0) {
        problems.push('编辑面板未接入多档提前提醒');
      }
      return problems.length === 0
        ? { ok: true, detail: '0/1/3/7/14/30 天提前量双轨一致' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'ics-import-export',
    name: '.ics / .vcs 导入导出模块与入口齐备',
    run() {
      const problems = [];
      if (!exists('entry/src/main/ets/model/CalendarImportExport.ets')) {
        problems.push('缺少 CalendarImportExport 纯逻辑模块');
      }
      const backup = stripComments(read('entry/src/main/ets/common/DataBackup.ets'));
      if (backup.indexOf('exportIcs') < 0 || backup.indexOf('importIcs') < 0) {
        problems.push('DataBackup 未接入 .ics 读写');
      }
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      if (page.indexOf("Button('导出 .ics')") < 0 || page.indexOf("Button('导入 .ics / .vcs')") < 0) {
        problems.push('设置页缺少 .ics 导入导出入口');
      }
      return problems.length === 0
        ? { ok: true, detail: '标准日历文件互通已接入' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'search-and-group',
    name: '搜索扩展到标签/关联人且分组视图已接入',
    run() {
      const query = stripComments(read('entry/src/main/ets/model/EventQuery.ets'));
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const problems = [];
      if (query.indexOf('export function groupEvents') < 0 || query.indexOf('e.tags.some') < 0) {
        problems.push('EventQuery 缺少标签分组或标签搜索');
      }
      if (page.indexOf('groupBy') < 0 || page.indexOf('eventGroups()') < 0
        || page.indexOf('搜索名称/备注/标签/关联人') < 0) {
        problems.push('页面未接入分组切换或扩展搜索提示');
      }
      return problems.length === 0
        ? { ok: true, detail: '搜索与分组视图齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'relation-milestone',
    name: '关系维度里程碑已接入模型与编辑面板',
    run() {
      const model = stripComments(read('entry/src/main/ets/model/CountdownEvent.ets'));
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const problems = [];
      if (model.indexOf('RELATION_MILESTONE_DAYS') < 0 || model.indexOf('item.relationPerson') < 0) {
        problems.push('里程碑未支持关联人派生');
      }
      if (page.indexOf('formRelation') < 0 || page.indexOf('关联人') < 0) {
        problems.push('编辑面板缺少关联人输入');
      }
      return problems.length === 0
        ? { ok: true, detail: '关联人自动派生里程碑已接入' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'pc-responsive-layout',
    name: 'PC/2in1 响应式窗口断点与最小尺寸已配置',
    run() {
      const mod = stripComments(read('entry/src/main/module.json5'));
      const ability = stripComments(read('entry/src/main/ets/entryability/EntryAbility.ets'));
      const page = stripComments(read('entry/src/main/ets/pages/Index.ets'));
      const problems = [];
      if (mod.indexOf('"2in1"') < 0) {
        problems.push('module.json5 未声明 2in1');
      }
      if (ability.indexOf("on('windowSizeChange'") < 0 || ability.indexOf('setWindowLimits') < 0) {
        problems.push('EntryAbility 未注册窗口尺寸监听或最小尺寸');
      }
      if (page.indexOf("@StorageLink('dmWideLayout')") < 0 || page.indexOf('wideLayout ?') < 0) {
        problems.push('页面未消费宽屏断点');
      }
      return problems.length === 0
        ? { ok: true, detail: '窗口断点、最小尺寸与宽屏布局齐备' }
        : { ok: false, detail: problems.join('；') };
    }
  },
  {
    id: 'release-artifact',
    name: '发布产物存在且命名字版本号',
    run(ctx) {
      if (!ctx.release) {
        return { ok: true, detail: '（非发布模式跳过）', skipped: true };
      }
      const info = appInfo();
      const app = `releases/记得那天-${info.versionName}-signed.app`;
      const hap = `releases/记得那天-${info.versionName}-signed.hap`;
      if (!exists(app)) {
        return { ok: false, detail: `缺少签名包 ${app}` };
      }
      if (!exists(hap)) {
        return { ok: false, detail: `缺少测试包 ${hap}` };
      }
      const size = fs.statSync(path.join(ROOT, app)).size;
      if (size < 50 * 1024) {
        return { ok: false, detail: `签名包体积异常：${size} 字节` };
      }
      return { ok: true, detail: `${app}（${Math.round(size / 1024)}KB）` };
    }
  }
];

module.exports = { CHECKS, appInfo };
