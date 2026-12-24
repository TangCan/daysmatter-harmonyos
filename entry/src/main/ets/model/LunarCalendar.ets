/**
 * 农历历法引擎（v1.3.6 新增）
 *
 * 纯函数、零系统依赖，可在 node 单元测试环境直接运行。
 * 数据：1900-2100 共 201 个 lunarInfo 位压缩整数（来源：solarlunar / calendar.js 经典表，
 *       与 lunar-javascript 同源，多源交叉核实）。
 *
 * 位域结构（每年一个整数）：
 *   bit 0-3   当年闰月月份（0=无闰月）
 *   bit 4-15  正月至腊月的大小月（1=30天大月，0=29天小月，bit4=正月…bit15=腊月）
 *   bit 16    闰月天数（1=30天，0=29天）
 *
 * 锚点：农历 1900 年正月初一 = 公历 1900-01-31。
 *
 * 生日场景约定：农历生日按"只过第一个常规月"处理——即使用户出生在闰月，
 * 也统一在常规同月过生日（与本应用 effectiveDate 的策略一致）。
 */

const LUNAR_INFO: number[] = [
  19416,19168,42352,21717,53856,55632,91476,22176,39632,21970,
  19168,42422,42192,53840,119381,46400,54944,44450,38320,84343,
  18800,42160,46261,27216,27968,109396,11104,38256,21234,18800,
  25958,54432,59984,28309,23248,11104,100067,37600,116951,51536,
  54432,120998,46416,22176,107956,9680,37584,53938,43344,46423,
  27808,46416,86869,19872,42416,83315,21168,43432,59728,27296,
  44710,43856,19296,43748,42352,21088,62051,55632,23383,22176,
  38608,19925,19152,42192,54484,53840,54616,46400,46752,103846,
  38320,18864,43380,42160,45690,27216,27968,44870,43872,38256,
  19189,18800,25776,29859,59984,27480,21952,43872,38613,37600,
  51552,55636,54432,55888,30034,22176,43959,9680,37584,51893,
  43344,46240,47780,44368,21977,19360,42416,86390,21168,43312,
  31060,27296,44368,23378,19296,42726,42208,53856,60005,54576,
  23200,30371,38608,19415,19152,42192,118966,53840,54560,56645,
  46496,22224,21938,18864,42359,42160,43600,111189,27936,44448,
  84835,37744,18936,18800,25776,92326,59984,27424,108228,43744,
  41696,53987,51552,54615,54432,55888,23893,22176,42704,21972,
  21200,43448,43344,46240,46758,44368,21920,43940,42416,21168,
  45683,26928,29495,27296,44368,84821,19296,42352,21732,53600,
  59752,54560,55968,92838,22224,19168,43476,41680,53584,62034,
  54560
];

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const DAY_MS = 86400000;
// 锚点：农历 1900 年正月初一（公历 1900-01-31）距 UTC Epoch 的天数
const BASE_DAY = Date.UTC(1900, 0, 31) / DAY_MS;

const CN_MONTHS: string[] = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const CN_NUM: string[] = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

export interface LunarDate {
  year: number;    // 农历年
  month: number;   // 农历月 1-12（正数表示常规月）
  day: number;     // 农历日 1-30
  isLeap: boolean; // 是否闰月
}

/** 农历 y 年闰哪个月；0 表示无闰月 */
export function leapMonth(y: number): number {
  if (y < MIN_YEAR || y > MAX_YEAR) {
    return 0;
  }
  return LUNAR_INFO[y - MIN_YEAR] & 0xf;
}

/** 农历 y 年闰月的天数；无闰月返回 0 */
export function leapDays(y: number): number {
  if (leapMonth(y) === 0) {
    return 0;
  }
  return (LUNAR_INFO[y - MIN_YEAR] & 0x10000) !== 0 ? 30 : 29;
}

/** 农历 y 年 m 月（常规月）的天数；参数非法返回 -1 */
export function monthDays(y: number, m: number): number {
  if (y < MIN_YEAR || y > MAX_YEAR || m < 1 || m > 12) {
    return -1;
  }
  return (LUNAR_INFO[y - MIN_YEAR] & (0x10000 >> m)) !== 0 ? 30 : 29;
}

/** 农历 y 年总天数 */
export function lunarYearDays(y: number): number {
  let sum = 348; // 12 个月 × 29 天基数
  const info = LUNAR_INFO[y - MIN_YEAR];
  for (let bit = 0x8000; bit > 0x8; bit >>= 1) {
    sum += (info & bit) !== 0 ? 1 : 0;
  }
  return sum + leapDays(y);
}

/** 公历 y-m-d（本地日期）转农历；越界返回 null */
export function solarToLunar(y: number, m: number, d: number): LunarDate | null {
  if (y < MIN_YEAR || y > MAX_YEAR) {
    return null;
  }
  const obj = new Date(y, m - 1, d);
  // 校验回读，防止 2 月 30 日之类的溢出
  if (obj.getFullYear() !== y || obj.getMonth() !== m - 1 || obj.getDate() !== d) {
    return null;
  }
  const cy = obj.getFullYear();
  const cm = obj.getMonth() + 1;
  const cd = obj.getDate();
  const targetDay = Date.UTC(cy, cm - 1, cd) / DAY_MS;
  let offset = targetDay - BASE_DAY;
  if (offset < 0) {
    return null;
  }

  let i = MIN_YEAR;
  let temp = 0;
  for (; i <= MAX_YEAR && offset > 0; i++) {
    temp = lunarYearDays(i);
    offset -= temp;
  }
  if (offset < 0) {
    offset += temp;
    i--;
  }
  if (i > MAX_YEAR) {
    return null;
  }
  const lunarYear = i;
  const leap = leapMonth(lunarYear);

  // 构造"月份序列"：常规月 1..12；若有闰月，在常规 leap 月之后插入一个闰月项。
  // 例：闰二月 → [1月, 2月, 闰2月, 3月, ..., 12月]，逐月扣减 offset 即可定位，
  // 避免传统写法里 isLeap 标志回退导致的 off-by-one。
  const months: number[] = [];   // 月份（1-12）
  const leapFlags: boolean[] = []; // 是否闰月
  for (let mm = 1; mm <= 12; mm++) {
    months.push(mm);
    leapFlags.push(false);
    if (leap > 0 && mm === leap) {
      months.push(mm);
      leapFlags.push(true);
    }
  }

  let idx = 0;
  let lastDays = 0;
  while (idx < months.length && offset > 0) {
    lastDays = leapFlags[idx] ? leapDays(lunarYear) : monthDays(lunarYear, months[idx]);
    offset -= lastDays;
    idx++;
  }
  if (offset < 0) {
    // 多扣了一个月，回退
    offset += lastDays;
    idx--;
  }
  // idx 落在月份序列上的位置；越界保护
  if (idx < 0) {
    idx = 0;
  }
  if (idx >= months.length) {
    idx = months.length - 1;
  }
  const lunarMonth = months[idx];
  const isLeap = leapFlags[idx];
  const lunarDay = Math.floor(offset) + 1;
  const result: LunarDate = { year: lunarYear, month: lunarMonth, day: lunarDay, isLeap: isLeap };
  return result;
}

/**
 * 农历转公历，返回 yyyy-MM-dd；非法日期返回空串。
 * isLeap=true 且该年该月非闰月时返回空串。
 */
export function lunarToSolar(y: number, m: number, d: number, isLeap: boolean): string {
  if (y < MIN_YEAR || y > MAX_YEAR || m < 1 || m > 12 || d < 1 || d > 30) {
    return '';
  }
  const leap = leapMonth(y);
  if (isLeap && leap !== m) {
    return '';
  }
  const days = isLeap ? leapDays(y) : monthDays(y, m);
  if (d > days) {
    return '';
  }
  // 说明：1900 年正月初一即数据表锚点（公历 1900-01-31），
  // 2100 年腊月也在表内，两个边界都按正常换算返回，不再做额外屏蔽。

  let offset = 0;
  for (let i = MIN_YEAR; i < y; i++) {
    offset += lunarYearDays(i);
  }
  let leapAdded = false;
  for (let i = 1; i < m; i++) {
    const lm = leapMonth(y);
    if (!leapAdded && lm > 0 && lm <= i) {
      offset += leapDays(y);
      leapAdded = true;
    }
    offset += monthDays(y, i);
  }
  if (isLeap) {
    offset += monthDays(y, m); // 跳过常规月，取闰月
  }
  const targetDay = BASE_DAY + offset + d - 1;
  const date = new Date(targetDay * DAY_MS);
  const sy = date.getUTCFullYear();
  const sm = (date.getUTCMonth() + 1).toString().padStart(2, '0');
  const sd = date.getUTCDate().toString().padStart(2, '0');
  return `${sy}-${sm}-${sd}`;
}

/**
 * 求某个农历月日在指定公历年份里对应的公历日期。
 * 生日场景：只过"第一个常规月"（忽略闰月），若该农历日在该年该月不存在
 * （如腊月三十遇到小月），退到该月最后一天。
 */
export function lunarBirthdayInYear(lunarMonthNum: number, lunarDayNum: number, solarYear: number): string {
  return lunarBirthdayInYearWithPolicy(lunarMonthNum, lunarDayNum, solarYear, 'normal-month', false);
}

// ==================== 闰月策略（v1.5.0） ====================

/** 闰月生日策略：
 * - normal-month：按常规月过（默认，兼容旧数据）
 * - leap-only：只在当年恰好闰该月时过闰月；无闰月的年份跳过
 * - next-normal：当年闰该月时顺延到闰月之后的下一个常规月过；无闰月时按常规月过
 */
export type LunarLeapPolicy = 'normal-month' | 'leap-only' | 'next-normal';

export const LUNAR_LEAP_POLICIES: LunarLeapPolicy[] = ['normal-month', 'leap-only', 'next-normal'];

export interface LeapPolicyOption {
  key: LunarLeapPolicy;
  label: string;
}

export const LEAP_POLICY_OPTIONS: LeapPolicyOption[] = [
  { key: 'normal-month', label: '按常规月过' },
  { key: 'leap-only', label: '只在闰月过' },
  { key: 'next-normal', label: '顺延到下个平月' }
];

/** 闰月策略归一化：非法值回落默认策略 */
export function normalizeLeapPolicy(v: string | undefined): LunarLeapPolicy {
  if (v === 'leap-only' || v === 'next-normal' || v === 'normal-month') {
    return v;
  }
  return 'normal-month';
}

/** 闰月策略中文文案 */
export function leapPolicyText(v: string | undefined): string {
  const p: LunarLeapPolicy = normalizeLeapPolicy(v);
  const found = LEAP_POLICY_OPTIONS.find((o: LeapPolicyOption) => o.key === p);
  return found !== undefined ? found.label : '按常规月过';
}

/** 农历 y 年是否闰 m 月 */
export function hasLeapMonthInYear(y: number, m: number): boolean {
  return leapMonth(y) === m && m >= 1 && m <= 12;
}

/** 按策略求某个农历月日在指定公历年份里对应的公历日期；无闰月可过时返回空串 */
export function lunarBirthdayInYearWithPolicy(
  lunarMonthNum: number,
  lunarDayNum: number,
  solarYear: number,
  policyValue: string | undefined,
  birthIsLeap: boolean
): string {
  if (solarYear < MIN_YEAR || solarYear > MAX_YEAR || lunarMonthNum < 1 || lunarMonthNum > 12) {
    return '';
  }
  const p: LunarLeapPolicy = normalizeLeapPolicy(policyValue);
  const leapHere: boolean = leapMonth(solarYear) === lunarMonthNum;

  // 只在闰月过：当年不闰该月则跳过；闰该月时取闰月日期
  if (p === 'leap-only') {
    if (!leapHere) {
      return '';
    }
    const maxLeap = leapDays(solarYear);
    const ld = Math.min(Math.max(1, lunarDayNum), maxLeap);
    return lunarToSolar(solarYear, lunarMonthNum, ld, true);
  }

  // 闰月顺延：当年有闰该月时，在闰月后的下一个常规月过（腊月则次年正月）
  if (p === 'next-normal' && leapHere) {
    let ty = solarYear;
    let tm = lunarMonthNum + 1;
    if (tm > 12) {
      tm = 1;
      ty += 1;
    }
    if (ty > MAX_YEAR) {
      return '';
    }
    const maxDay = monthDays(ty, tm);
    const nd = Math.min(Math.max(1, lunarDayNum), maxDay);
    return lunarToSolar(ty, tm, nd, false);
  }

  // 默认：按常规月过（忽略闰月），小月无三十退到月末
  const day = Math.min(Math.max(1, lunarDayNum), monthDays(solarYear, lunarMonthNum));
  return lunarToSolar(solarYear, lunarMonthNum, day, false);
}

export interface LeapPreviewItem {
  year: number;
  solar: string;
  leapYear: boolean;
}

/** 未来若干年的农历生日公历换算表（第 1 项从 fromYear 起） */
export function lunarLeapPreview(
  lunarMonthNum: number,
  lunarDayNum: number,
  policyValue: string | undefined,
  birthIsLeap: boolean,
  fromYear: number,
  count: number
): LeapPreviewItem[] {
  const out: LeapPreviewItem[] = [];
  const years = Math.max(0, Math.min(count, 40));
  for (let i = 0; i < years; i++) {
    const y = fromYear + i;
    const solar = lunarBirthdayInYearWithPolicy(lunarMonthNum, lunarDayNum, y, policyValue, birthIsLeap);
    if (solar.length > 0) {
      const item: LeapPreviewItem = { year: y, solar: solar, leapYear: hasLeapMonthInYear(y, lunarMonthNum) };
      out.push(item);
    }
  }
  return out;
}

/** 农历月中文：正/二/…/十/冬/腊 */
export function lunarMonthText(m: number): string {
  if (m < 1 || m > 12) {
    return '';
  }
  return CN_MONTHS[m - 1];
}

/** 农历日中文：初一…初十、十一…十九、二十、廿一…廿九、三十 */
export function lunarDayText(d: number): string {
  if (d < 1 || d > 30) {
    return '';
  }
  if (d === 10) {
    return '初十';
  }
  if (d < 10) {
    return `初${CN_NUM[d]}`;
  }
  if (d === 20) {
    return '二十';
  }
  if (d < 20) {
    return `十${CN_NUM[d - 10]}`;
  }
  if (d === 30) {
    return '三十';
  }
  return `廿${CN_NUM[d - 20]}`;
}

/** 农历日期完整文案，如「正月初一」「闰六月初五」「八月十五」 */
export function lunarDateText(ld: LunarDate): string {
  const prefix = ld.isLeap ? '闰' : '';
  return `${prefix}${lunarMonthText(ld.month)}月${lunarDayText(ld.day)}`;
}

// ---------------------------------------------------------------------------
// 农历日期选择（界面步进器的纯逻辑，与 DateStepper.stepSelection 语义对齐）
// ---------------------------------------------------------------------------

/** 农历选择三元组：year/month/day 均为农历值 */
export interface LunarSelection {
  year: number;
  month: number; // 1~12（不含闰月：生日只过第一个常规月）
  day: number;   // 1~30
}

/** 农历某月天数，越界返回 0 */
function safeMonthDays(y: number, m: number): number {
  if (y < MIN_YEAR || y > MAX_YEAR || m < 1 || m > 12) {
    return 0;
  }
  return monthDays(y, m);
}

/** 农历选择 → 公历日期（小月无三十时退到月末；非法返回空串） */
export function lunarSelectionToSolar(sel: LunarSelection): string {
  const maxD = safeMonthDays(sel.year, sel.month);
  if (maxD <= 0 || sel.day < 1) {
    return '';
  }
  const d = sel.day > maxD ? maxD : sel.day;
  return lunarToSolar(sel.year, sel.month, d, false);
}

/** 公历日期 → 农历选择（非法日期返回 null） */
export function lunarSelectionFromSolar(y: number, m: number, d: number): LunarSelection | null {
  const ld = solarToLunar(y, m, d);
  if (ld === null) {
    return null;
  }
  const sel: LunarSelection = { year: ld.year, month: ld.month, day: ld.day };
  return sel;
}

/**
 * 农历步进一次。
 * - label: '年' / '月' / '日'；月、日按实际天数循环进位
 * - repeatYearly: true 时年份是"出生/起始年"，允许选过去，但不允许明显晚于今年
 * - repeatYearly: false 时换算成公历后不得早于今天（与公历步进一致）
 * 返回 undefined 表示本次操作无效
 */
export function stepLunarSelection(
  cur: LunarSelection,
  label: string,
  delta: number,
  repeatYearly: boolean,
  today: Date
): LunarSelection | undefined {
  let y = cur.year;
  let m = cur.month;
  let d = cur.day;

  if (label === '年') {
    y += delta;
  } else if (label === '月') {
    m += delta;
    if (m > 12) {
      m = 1;
      y += 1;
    } else if (m < 1) {
      m = 12;
      y -= 1;
    }
  } else {
    const maxD = safeMonthDays(y, m);
    if (maxD <= 0) {
      return undefined;
    }
    d += delta;
    if (d > maxD) {
      d = 1;
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    } else if (d < 1) {
      m -= 1;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
      d = safeMonthDays(y, m);
    }
  }

  if (y < MIN_YEAR || y > MAX_YEAR) {
    return undefined;
  }
  const maxDay = safeMonthDays(y, m);
  if (maxDay <= 0) {
    return undefined;
  }
  if (d > maxDay) {
    d = maxDay;
  }
  if (repeatYearly) {
    // 出生/起始年不能在未来（留一年余量，兼容岁末年初的农历跨年）
    if (y > today.getFullYear() + 1) {
      return undefined;
    }
  } else {
    const ds = lunarToSolar(y, m, d, false);
    if (ds.length === 0) {
      return undefined;
    }
    const today0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    if (new Date(ds + 'T00:00:00').getTime() < today0) {
      return undefined;
    }
  }
  const next: LunarSelection = { year: y, month: m, day: d };
  return next;
}
