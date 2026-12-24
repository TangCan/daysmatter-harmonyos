/**
 * 倒数日数据模型
 */
import {
  lunarBirthdayInYearWithPolicy,
  normalizeLeapPolicy,
  lunarMonthText,
  lunarDayText
} from './LunarCalendar';
export interface CategoryOption {
  key: string;
  label: string;
  emoji: string;
}

export const CATEGORY_OPTIONS: CategoryOption[] = [
  { key: 'birthday', label: '生日', emoji: '🎂' },
  { key: 'anniversary', label: '纪念日', emoji: '💐' },
  { key: 'festival', label: '节日', emoji: '🎉' },
  { key: 'work', label: '工作', emoji: '💼' },
  { key: 'other', label: '其他', emoji: '📌' }
];

export function categoryOption(key: string): CategoryOption {
  const found = CATEGORY_OPTIONS.find((c: CategoryOption) => c.key === key);
  return found !== undefined ? found : CATEGORY_OPTIONS[4];
}

// ==================== 自定义分类（v1.3.5） ====================

// 自建分类数量上限与名称长度上限
export const CUSTOM_CATEGORY_LIMIT = 6;
export const CUSTOM_CATEGORY_NAME_MAX = 6;

/**
 * 从 JSON 解析自定义分类（只接受 c_ 前缀的 key，非法数据静默丢弃）
 */
export function parseCustomCategories(raw: string): CategoryOption[] {
  try {
    const arr = JSON.parse(raw) as CategoryOption[];
    if (!Array.isArray(arr)) {
      return [];
    }
    const seen = new Set<string>();
    const out: CategoryOption[] = [];
    for (const c of arr) {
      if (c === undefined || c === null) {
        continue;
      }
      const key = typeof c.key === 'string' ? c.key : '';
      const label = typeof c.label === 'string' ? c.label.trim() : '';
      if (!key.startsWith('c_') || label.length === 0 || label.length > CUSTOM_CATEGORY_NAME_MAX) {
        continue;
      }
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      const opt: CategoryOption = { key: key, label: label, emoji: '🏷️' };
      out.push(opt);
    }
    return out.slice(0, CUSTOM_CATEGORY_LIMIT);
  } catch (err) {
    return [];
  }
}

/**
 * 预设分类 + 自建分类 合并成完整选项列表
 */
export function mergeCategories(custom: CategoryOption[]): CategoryOption[] {
  return CATEGORY_OPTIONS.concat(custom.slice(0, CUSTOM_CATEGORY_LIMIT));
}

/**
 * 按 key 查分类（含自建）；查不到回落到「其他」
 */
export function optionOf(key: string, custom: CategoryOption[]): CategoryOption {
  const found = mergeCategories(custom).find((c: CategoryOption) => c.key === key);
  return found !== undefined ? found : CATEGORY_OPTIONS[4];
}

/**
 * 新建自建分类：
 * 返回 undefined 的情形——名称为空/超长/与其他分类重名/已达数量上限
 */
export function newCustomCategory(label: string, existing: CategoryOption[]): CategoryOption | undefined {
  const name = label.trim();
  if (name.length === 0 || name.length > CUSTOM_CATEGORY_NAME_MAX) {
    return undefined;
  }
  if (existing.length >= CUSTOM_CATEGORY_LIMIT) {
    return undefined;
  }
  const all = mergeCategories(existing);
  if (all.some((c: CategoryOption) => c.label === name)) {
    return undefined;
  }
  const opt: CategoryOption = { key: `c_${Date.now()}`, label: name, emoji: '🏷️' };
  return opt;
}

// ==================== 提醒时间（v1.4.0 可配置） ====================

export const DEFAULT_REMIND_HOUR = 9;
export const DEFAULT_REMIND_MINUTE = 0;

/** 小时归一化：仅接受 0-23 整数，其余回落 9 */
export function normalizeRemindHour(v: number | undefined): number {
  if (v === undefined || !Number.isInteger(v) || v < 0 || v > 23) {
    return DEFAULT_REMIND_HOUR;
  }
  return v;
}

/** 分钟归一化：仅接受 0-59 整数，其余回落 0 */
export function normalizeRemindMinute(v: number | undefined): number {
  if (v === undefined || !Number.isInteger(v) || v < 0 || v > 59) {
    return DEFAULT_REMIND_MINUTE;
  }
  return v;
}

/** 提醒时间格式化为 HH:mm，如 9:5 → 09:05 */
export function remindTimeText(hour: number, minute: number): string {
  const h = normalizeRemindHour(hour);
  const m = normalizeRemindMinute(minute);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

// ==================== 多档提前提醒（v1.5.0） ====================

export const REMIND_LEAD_DAYS: number[] = [0, 1, 3, 7, 14, 30];

export interface RemindLeadOption {
  days: number;
  label: string;
}

export const REMIND_LEAD_OPTIONS: RemindLeadOption[] = [
  { days: 0, label: '当天' },
  { days: 1, label: '提前1天' },
  { days: 3, label: '提前3天' },
  { days: 7, label: '提前1周' },
  { days: 14, label: '提前2周' },
  { days: 30, label: '提前1个月' }
];

/** 提前天数归一化：仅接受候选集合中的整数，否则回落当天 0 */
export function normalizeRemindLeadDays(v: number | undefined): number {
  if (v === undefined || !Number.isInteger(v)) {
    return 0;
  }
  for (const d of REMIND_LEAD_DAYS) {
    if (d === v) {
      return d;
    }
  }
  return 0;
}

/** 提前量中文文案，如 7 → '提前 7 天'，0 → '当天' */
export function remindLeadText(days: number): string {
  const d = normalizeRemindLeadDays(days);
  return d === 0 ? '当天' : `提前 ${d} 天`;
}

/** 事件实际提前天数：新字段 >0 优先；0 时兼容旧 remindMode（2=提前1天） */
export function leadDaysOf(item: CountdownEvent): number {
  if (item.remindLeadDays !== undefined && item.remindLeadDays > 0
    && REMIND_LEAD_DAYS.indexOf(item.remindLeadDays) >= 0) {
    return item.remindLeadDays;
  }
  return item.remindMode === 2 ? 1 : 0;
}

/** 标签列表归一化：去重、去空、限长，最多 8 个 */
export function normalizeTags(raw: string | string[] | undefined): string[] {
  const src: string[] = [];
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i++) {
      src.push(raw[i]);
    }
  } else if (typeof raw === 'string') {
    const text: string = raw;
    let buf: string = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text.charAt(i);
      if (ch === ',' || ch === '，' || ch === '、' || ch === ' ' || ch === ';' || ch === '；') {
        if (buf.length > 0) {
          src.push(buf);
          buf = '';
        }
      } else {
        buf += ch;
      }
    }
    if (buf.length > 0) {
      src.push(buf);
    }
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of src) {
    if (typeof item !== 'string') {
      continue;
    }
    const t = item.trim().slice(0, 10);
    if (t.length === 0 || seen.has(t)) {
      continue;
    }
    seen.add(t);
    out.push(t);
    if (out.length >= 8) {
      break;
    }
  }
  return out;
}

/**
 * 事件准备清单条目
 */
export interface ChecklistItem {
  text: string;
  done: boolean;
}

export class CountdownEvent {
  id: string = '';
  name: string = '';
  targetDate: string = ''; // 格式 yyyy-MM-dd；开启每年重复时允许是过去的原始日期
  category: string = 'other';
  note: string = '';
  repeatYearly: boolean = false;
  pinned: boolean = false;
  createdAt: number = 0;
  remindMode: number = 0;  // 0=不提醒 1=当天提醒 2=提前1天提醒
  remindHour: number = 9;   // 提醒送达的小时 0-23（默认 9，兼容旧数据）
  remindMinute: number = 0; // 提醒送达的分钟 0-59（默认 0，兼容旧数据）
  reminderId: number = 0;  // 系统提醒代理分配的 id，0=未安排
  calendarEventId: number = 0; // Calendar Kit 兜底日程 id，0=未安排（代理提醒受管控时使用）
  items: ChecklistItem[] = [];  // 事件准备清单（待办事项）
  background: string = '';      // 事件照片背景（应用沙箱内的绝对路径，空=无）
  calendarType: number = 0;     // 0=公历（默认，兼容旧数据） 1=农历
  lunarMonth: number = 0;       // 农历月 1-12（calendarType=1 时有效）
  lunarDay: number = 0;         // 农历日 1-30
  lunarIsLeap: boolean = false; // 出生农历日期是否落在闰月
  lunarLeapPolicy: string = 'normal-month'; // 闰月策略（v1.5.0，旧数据默认按常规月过）
  remindLeadDays: number = 0;   // 提前天数 0/1/3/7/14/30（v1.5.0，旧数据由 remindMode 推导）
  relationPerson: string = '';  // 关联人，用于自动派生关系里程碑（v1.5.0）
  tags: string[] = [];          // 自定义标签，用于分组与搜索（v1.5.0）

  static fromJson(obj: CountdownEvent): CountdownEvent {
    const e = new CountdownEvent();
    e.id = obj.id !== undefined ? obj.id : '';
    e.name = obj.name !== undefined ? obj.name : '';
    e.targetDate = obj.targetDate !== undefined ? obj.targetDate : '';
    e.category = obj.category !== undefined && obj.category.length > 0 ? obj.category : 'other';
    e.note = obj.note !== undefined ? obj.note : '';
    e.repeatYearly = obj.repeatYearly === true;
    e.pinned = obj.pinned === true;
    e.createdAt = obj.createdAt !== undefined ? obj.createdAt : 0;
    e.remindMode = obj.remindMode !== undefined ? obj.remindMode : 0;
    // 提醒时间兼容旧数据：字段缺失或越界时回落 09:00
    e.remindHour = normalizeRemindHour(obj.remindHour);
    e.remindMinute = normalizeRemindMinute(obj.remindMinute);
    e.reminderId = obj.reminderId !== undefined ? obj.reminderId : 0;
    e.calendarEventId = obj.calendarEventId !== undefined ? obj.calendarEventId : 0;
    if (obj.items !== undefined && Array.isArray(obj.items)) {
      e.items = obj.items.map((it: ChecklistItem): ChecklistItem => {
        const c: ChecklistItem = { text: it.text, done: it.done === true };
        return c;
      });
    }
    e.background = obj.background !== undefined ? obj.background : '';
    // 农历字段兼容旧数据：缺省按公历处理
    e.calendarType = obj.calendarType === 1 ? 1 : 0;
    e.lunarMonth = obj.lunarMonth !== undefined ? obj.lunarMonth : 0;
    e.lunarDay = obj.lunarDay !== undefined ? obj.lunarDay : 0;
    e.lunarIsLeap = obj.lunarIsLeap === true;
    // v1.5.0 新字段：全部带旧数据默认值，不破坏 v1.4.2 及更早备份
    e.lunarLeapPolicy = normalizeLeapPolicy(obj.lunarLeapPolicy);
    e.remindLeadDays = obj.remindLeadDays !== undefined && obj.remindLeadDays > 0
      ? normalizeRemindLeadDays(obj.remindLeadDays)
      : (e.remindMode === 2 ? 1 : 0);
    e.relationPerson = typeof obj.relationPerson === 'string' ? obj.relationPerson.trim().slice(0, 24) : '';
    e.tags = normalizeTags(obj.tags);
    return e;
  }
}

/**
 * 计算目标日期距今的天数（正数=未来还有X天，负数=已过X天，0=今天）
 */
export function daysBetween(targetDate: string): number {
  const target = new Date(targetDate + 'T00:00:00');
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = target.getTime() - today.getTime();
  return Math.round(diff / 86400000);
}

/**
 * Date 格式化为 yyyy-MM-dd
 */
export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 每年重复的事件：把原始日期滚动到"今天或之后"的下一次发生日期
 * 例：生日 1990-05-20，今天 2026-10-01 → 返回 2027-05-20
 */
export function effectiveDate(item: CountdownEvent): string {
  // 农历事件：按农历月日与闰月策略找"今天或之后"的下一次公历日期
  // 策略见 LunarCalendar.lunarBirthdayInYearWithPolicy；leap-only 需跨多个平年找下一个闰月年
  if (item.calendarType === 1 && item.lunarMonth >= 1 && item.lunarMonth <= 12
    && item.lunarDay >= 1 && item.lunarDay <= 30 && item.repeatYearly) {
    const now = new Date();
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    for (let year = now.getFullYear(); year <= now.getFullYear() + 20 && year <= 2100; year++) {
      const ds = lunarBirthdayInYearWithPolicy(
        item.lunarMonth, item.lunarDay, year, item.lunarLeapPolicy, item.lunarIsLeap);
      if (ds.length === 0) {
        continue;
      }
      const t = new Date(ds + 'T00:00:00').getTime();
      if (t >= today0) {
        return ds;
      }
    }
    // 极端越界兜底：沿用原公历目标日期
    return item.targetDate;
  }
  if (!item.repeatYearly) {
    return item.targetDate;
  }
  const parts = item.targetDate.split('-');
  if (parts.length !== 3) {
    return item.targetDate;
  }
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (Number.isNaN(month) || Number.isNaN(day)) {
    return item.targetDate;
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let candidate = new Date(today.getFullYear(), month - 1, day);
  if (candidate.getTime() < today.getTime()) {
    candidate = new Date(today.getFullYear() + 1, month - 1, day);
  }
  return formatDate(candidate);
}

/**
 * 事件的日期展示文案：
 * - 农历：如「农历八月十五」（含"今年"换算的公历日期由调用方另取 effectiveDate）
 * - 公历：yyyy-MM-dd
 */
export function dateLabelOf(item: CountdownEvent): string {
  if (item.calendarType === 1 && item.lunarMonth >= 1 && item.lunarMonth <= 12
    && item.lunarDay >= 1 && item.lunarDay <= 30) {
    const leap = item.lunarIsLeap ? '闰' : '';
    return `农历${leap}${lunarMonthText(item.lunarMonth)}月${lunarDayText(item.lunarDay)}`;
  }
  return item.targetDate;
}

/**
 * 距离这次发生的天数（考虑每年重复）
 */
export function daysToEvent(item: CountdownEvent): number {
  return daysBetween(effectiveDate(item));
}

// ==================== 里程碑时间轴 ====================

export interface Milestone {
  label: string;        // 如 '100 天' / '1 周年' / '满 30 岁'
  dateStr: string;      // 到达日 yyyy-MM-dd
  daysFromToday: number; // 距今天数，负数=已达成
  daysFromBase: number;  // 距事件原始日期的天数
}

// 固定的天数里程碑节点
const MILESTONE_DAYS: number[] = [30, 100, 200, 365, 500, 1000, 1500, 2000, 3000, 5000, 10000];
// 关系维度里程碑（v1.5.0）：填写关联人后自动派生
export const RELATION_MILESTONE_DAYS: number[] = [100, 200, 300, 520, 1000, 1314];
export const RELATION_MILESTONE_YEARS: number[] = [1, 2, 3, 5, 10];

/**
 * 距原始日期已过的天数（正数=已过 X 天）
 */
export function elapsedDays(item: CountdownEvent): number {
  return -daysBetween(item.targetDate);
}

/**
 * 生成事件的里程碑列表（按到达日期升序，去重）
 * 生日分类显示"满 N 岁"，其余显示"N 周年"
 */
export function milestoneList(item: CountdownEvent): Milestone[] {
  const parts = item.targetDate.split('-');
  if (parts.length !== 3) {
    return [];
  }
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) {
    return [];
  }
  const base = new Date(y, m - 1, d);
  const isBirthday = item.category === 'birthday';
  const list: Milestone[] = [];
  const seen = new Set<string>();

  const push = (label: string, date: Date): void => {
    const ds = formatDate(date);
    if (seen.has(ds)) {
      return;
    }
    seen.add(ds);
    const fromToday = daysBetween(ds);
    const fromBase = Math.round((date.getTime() - base.getTime()) / 86400000);
    const ms: Milestone = { label: label, dateStr: ds, daysFromToday: fromToday, daysFromBase: fromBase };
    list.push(ms);
  };

  for (const days of MILESTONE_DAYS) {
    const date = new Date(base.getTime() + days * 86400000);
    let label = `${days} 天`;
    if (days === 365) {
      label = isBirthday ? '满 1 岁' : '1 周年';
    }
    push(label, date);
  }
  for (let k = 1; k <= 40; k++) {
    const date = new Date(y + k, m - 1, d);
    const label = isBirthday ? `满 ${k} 岁` : `${k} 周年`;
    push(label, date);
  }

  // 关联人维度：自动派生「和谁一起」的里程碑，避免为同一人重复建多条事件
  const who = item.relationPerson;
  if (who.length > 0) {
    const pushRelation = (label: string, date: Date): void => {
      const ds = formatDate(date);
      const exist = list.find((ms: Milestone) => ms.dateStr === ds);
      if (exist !== undefined) {
        // 同一天已有基础里程碑：合并文案而不是丢弃关系节点
        if (exist.label.indexOf(label) < 0) {
          exist.label = `${exist.label} · ${label}`;
        }
        return;
      }
      push(label, date);
    };
    for (const days of RELATION_MILESTONE_DAYS) {
      const date = new Date(base.getTime() + days * 86400000);
      pushRelation(`和${who} ${days} 天`, date);
    }
    for (const years of RELATION_MILESTONE_YEARS) {
      const date = new Date(y + years, m - 1, d);
      pushRelation(`和${who} ${years} 周年`, date);
    }
  }

  list.sort((a: Milestone, b: Milestone) => a.dateStr.localeCompare(b.dateStr));
  return list;
}

/**
 * 下一个（未达成的）里程碑；全部达成时返回 undefined
 */
export function nextMilestone(item: CountdownEvent): Milestone | undefined {
  return milestoneList(item).find((ms: Milestone) => ms.daysFromToday >= 0);
}

/**
 * 最近一个已达成的里程碑；无则返回 undefined
 */
export function lastMilestone(item: CountdownEvent): Milestone | undefined {
  const passed = milestoneList(item).filter((ms: Milestone) => ms.daysFromToday < 0);
  return passed.length > 0 ? passed[passed.length - 1] : undefined;
}

/**
 * 从上一个里程碑到下一个里程碑的进度（0~100）
 */
export function milestoneProgress(item: CountdownEvent): number {
  const next = nextMilestone(item);
  const last = lastMilestone(item);
  if (next === undefined) {
    return 100;
  }
  const lastBase = last !== undefined ? last.daysFromBase : 0;
  const span = next.daysFromBase - lastBase;
  if (span <= 0) {
    return 100;
  }
  const elapsed = elapsedDays(item);
  return Math.min(100, Math.max(0, Math.round(((elapsed - lastBase) / span) * 100)));
}

// ==================== 多单位换算与日期计算器 ====================

/**
 * 两日期之间的工作日数量（周一~周五，不含起始日、含结束日；方向自动适应正负）
 */
export function workingDaysBetween(fromDate: string, toDate: string): number {
  const a = new Date(fromDate + 'T00:00:00');
  const b = new Date(toDate + 'T00:00:00');
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) {
    return 0;
  }
  const forward = b.getTime() >= a.getTime();
  const step = forward ? 86400000 : -86400000;
  let cursor = a.getTime() + step;
  const end = b.getTime();
  let count = 0;
  let guard = 0;
  while ((forward ? cursor <= end : cursor >= end) && guard < 50000) {
    const dow = new Date(cursor).getDay();
    if (dow !== 0 && dow !== 6) {
      count++;
    }
    cursor += step;
    guard++;
  }
  return count;
}

/**
 * 详情页多单位描述：周数、总小时数、工作日
 */
export function unitBreakdown(item: CountdownEvent): string {
  const d = daysToEvent(item);
  if (d === 0) {
    return '就是今天';
  }
  const abs = Math.abs(d);
  const weeks = Math.floor(abs / 7);
  const hours = abs * 24;
  const ref = d > 0 ? formatDate(new Date()) : item.targetDate;
  const target = d > 0 ? effectiveDate(item) : formatDate(new Date());
  const wd = workingDaysBetween(ref, target);
  let line = '';
  if (d > 0) {
    line = `还有 ${abs} 天`;
  } else {
    line = `已过 ${abs} 天`;
  }
  if (weeks >= 1) {
    line += ` · 约 ${weeks} 周`;
  }
  line += ` · 约 ${hours} 小时`;
  if (wd > 0) {
    line += ` · ${wd} 个工作日`;
  }
  return line;
}
