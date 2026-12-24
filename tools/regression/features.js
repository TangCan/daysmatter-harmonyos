/**
 * 功能清单（回归测试的功能基线）
 *
 * 规则：
 * 1. 每个"已经交付给用户的功能"都必须在这里登记一条；
 * 2. suites 写该功能对应的测试套件（describe 名称，可精确到 `套件 > 用例`）；
 * 3. checks 写该功能对应的静态检查（见 checks.js）；
 * 4. 只要某功能既没有可用套件、也没有静态检查，回归门禁直接判定失败，
 *    防止"功能还在、测试被删"的静默退化。
 *
 * 新增功能时：先在这里登记，再补测试；删除功能时：同步删除登记。
 */

const FEATURES = [
  {
    id: 'event-crud',
    name: '日子增删改查',
    category: '核心',
    desc: '新建/编辑/删除日子，分类、备注、置顶、图片背景等字段持久化与旧数据兼容',
    suites: ['CountdownEvent.fromJson', 'CountdownEvent.categoryOption', 'EventStore.事件读写', 'CountdownEvent.字段兼容']
  },
  {
    id: 'countdown-calc',
    name: '倒计时计算',
    category: '核心',
    desc: '正数倒数、已过天数、工作日、年月日周多单位换算、概览文案',
    suites: ['CountdownEvent.日期计算', 'CountdownEvent.工作日与多单位', 'EventQuery.summaryText']
  },
  {
    id: 'milestone',
    name: '里程碑',
    category: '核心',
    desc: '满 100 天/满 N 周年等里程碑推算与文案（上一个/下一个）',
    suites: ['CountdownEvent.milestone', 'EventQuery.里程碑文案']
  },
  {
    id: 'checklist',
    name: '准备清单',
    category: '核心',
    desc: '事件内的待办清单：勾选状态、完成进度文案',
    suites: ['EventQuery.清单进度']
  },
  {
    id: 'custom-category',
    name: '自定义分类',
    category: '核心',
    desc: '新增/解析/合并自定义分类，重名与空值处理',
    suites: ['CustomCategory.new', 'CustomCategory.parse', 'CustomCategory.merge']
  },
  {
    id: 'list-filter',
    name: '列表筛选与概览',
    category: '核心',
    desc: '分类筛选、排序、统计卡、分类配色、日期行文案、"那年今天"聚合、删除入口直观（详情页按钮 + 二次确认 + 左滑提示）',
    suites: [
      'EventQuery.filterAndSort',
      'EventQuery.computeStats',
      'EventQuery.badgeColor',
      'EventQuery.dateLine',
      'EventQuery.todayMemories'
    ],
    checks: ['detail-delete-entry']
  },
  {
    id: 'solar-stepper',
    name: '公历日期选择',
    category: '核心',
    desc: '年月日步进、大小月与闰年、范围约束（不重复不能选过去）、日期计算器',
    suites: ['DateStepper.stepSelection', 'DateStepper.daysInMonth', 'DateStepper.calcDateRange']
  },
  {
    id: 'lunar-birthday',
    name: '农历生日',
    category: '差异化',
    desc: '农历历法引擎（1900-2100）、公农历双向转换、闰月/大小月、农历选择器不跳变、每年自动换算',
    suites: [
      'LunarCalendar.leapAndMonths',
      'LunarCalendar.conversion',
      'LunarCalendar.birthdayInYear',
      'LunarCalendar.text',
      'LunarCalendar.selection'
    ],
    checks: ['lunar-table']
  },
  {
    id: 'festival-templates',
    name: '节日与场景模板',
    category: '差异化',
    desc: '公历节日、农历节日（按算法换算，不写死年份）、场景模板',
    suites: ['FestivalTemplates.模板库', 'FestivalTemplates.templateTargetDate'],
    checks: ['festival-no-hardcode']
  },
  {
    id: 'history-today',
    name: '历史上的今天',
    category: '差异化',
    desc: '内置历史事件数据、按月日查询、与用户自定义往年事件整合',
    suites: ['HistoryToday.data', 'HistoryToday.query', 'HistoryToday.integrated']
  },
  {
    id: 'card-sync',
    name: '桌面卡片',
    category: '系统集成',
    desc: '卡片数据构建、多卡片推送、尺寸适配、formId 登记与自愈、每日定点刷新、未来优先已过沉底',
    suites: ['CardSync.buildPayload', 'CardSync.updateAllCards'],
    checks: ['form-config-refresh', 'form-dimensions', 'form-id-key', 'card-self-heal', 'card-overdue-sinking']
  },
  {
    id: 'reminder',
    name: '提醒',
    category: '系统集成',
    desc: '提醒授权、按事件排期、取消旧提醒、重复提醒模式、过期忽略、农历重复对账重排、自定义提醒时间、代理提醒管控 1700002 识别与 Calendar Kit 兜底',
    suites: [
      'ReminderScheduler.通知授权',
      'ReminderScheduler.scheduleFor',
      'ReminderScheduler.isExpired',
      'ReminderScheduler.reconcile',
      'ReminderScheduler.cancel',
      'ReminderScheduler.双轨降级',
      'CountdownEvent.提醒时间',
      'CalendarReminder.工具函数',
      'CalendarReminder.日程操作'
    ],
    checks: ['permission-reminder', 'reminder-expiry-policy', 'reminder-configurable-time', 'calendar-reminder-fallback']
  },
  {
    id: 'pin-lock',
    name: '隐私锁',
    category: '安全',
    desc: '四位 PIN 校验、加盐摘要、写错误次数与锁定、密码修改需验原密码',
    suites: [
      'PinLock.PIN 规范化与校验',
      'PinLock.SHA256 摘要',
      'PinLock.加盐摘要',
      'PinLock.失败次数与锁定策略',
      'EventStore.隐私锁'
    ]
  },
  {
    id: 'backup',
    name: '数据备份',
    category: '数据',
    desc: '导出 JSON、导入校验与合并、非法数据防御',
    suites: ['DataBackup.exportData', 'DataBackup.importData']
  },
  {
    id: 'onboarding',
    name: '功能导览与隐私同意',
    category: '合规',
    desc: '首次启动导览标记、隐私同意状态持久化',
    suites: ['EventStore.功能导览标记', 'EventStore.隐私同意状态']
  },
  {
    id: 'leap-policy',
    name: '闰月策略',
    category: '差异化',
    desc: '农历生日闰月三策略（按常规月/只在闰月/顺延下个平月）与未来 20 年公历换算表',
    suites: ['LunarCalendar.闰月策略'],
    checks: ['leap-policy-supported']
  },
  {
    id: 'multi-lead-reminder',
    name: '多档提前提醒',
    category: '系统集成',
    desc: '0/1/3/7/14/30 天提前提醒，代理提醒与日历兜底统一提前量推导，兼容旧 remindMode',
    suites: ['ReminderScheduler.多档提前'],
    checks: ['multi-lead-reminder']
  },
  {
    id: 'ics-import-export',
    name: '日历文件导入导出',
    category: '数据',
    desc: '标准 .ics/.vcs 导入导出、转义与折行、RRULE、扩展属性无损往返、双重去重合并',
    suites: ['CalendarImportExport.解析与导出'],
    checks: ['ics-import-export']
  },
  {
    id: 'search-and-group',
    name: '搜索与标签分组',
    category: '核心',
    desc: '标题/备注/关联人/标签/分类搜索，按分类或标签分组视图',
    suites: ['EventQuery.搜索与分组'],
    checks: ['search-and-group']
  },
  {
    id: 'relation-milestone',
    name: '关系维度里程碑',
    category: '核心',
    desc: '关联人自动派生 100/200/300/520/1000/1314 天与 1/2/3/5/10 周年里程碑',
    suites: ['CountdownEvent.关系里程碑'],
    checks: ['relation-milestone']
  },
  {
    id: 'pc-responsive-layout',
    name: 'PC/2in1 响应式适配',
    category: '系统集成',
    desc: '窗口尺寸断点、大屏居中与编辑面板限宽、窗口最小尺寸限制、键鼠友好布局',
    suites: [],
    checks: ['pc-responsive-layout']
  },
  {
    id: 'app-package',
    name: '包信息与工程配置',
    category: '发布',
    desc: '包名/版本号、页面注册、权限声明、无调试残留、发布产物签名',
    suites: [],
    checks: ['app-version', 'bundle-name', 'pages-registered', 'no-console-log', 'release-artifact', 'release-signature']
  }
];

module.exports = { FEATURES };
