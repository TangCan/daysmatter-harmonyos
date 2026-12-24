/**
 * 日历文件导入导出（v1.5.0）
 * - 导出标准 .ics（RFC 5545），可被系统日历/重要日识别
 * - 导入 .ics / .vcs（系统日历、重要日、其他倒数日应用导出的文件）
 * - 用 X-DAYSMATTER-* 扩展属性保存农历、闰月策略、提醒、标签、关联人，
 *   实现本应用导出后再导入的无损还原；外部文件缺省字段走安全默认值。
 * - 纯函数、零系统依赖，可在 node 单测环境直接运行。
 */
import {
  CountdownEvent,
  normalizeRemindHour,
  normalizeRemindMinute,
  normalizeRemindLeadDays,
  normalizeTags
} from './CountdownEvent';
import { normalizeLeapPolicy } from './LunarCalendar';

/** RFC 5545 文本转义 */
export function escapeIcsText(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch === '\\') {
      out += '\\\\';
    } else if (ch === ';') {
      out += '\\;';
    } else if (ch === ',') {
      out += '\\,';
    } else if (ch === '\n') {
      out += '\\n';
    } else if (ch === '\r') {
      out += '';
    } else {
      out += ch;
    }
  }
  return out;
}

/** RFC 5545 文本反转义 */
export function unescapeIcsText(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch === '\\' && i + 1 < text.length) {
      const next = text.charAt(i + 1);
      if (next === 'n' || next === 'N') {
        out += '\n';
      } else {
        out += next;
      }
      i++;
    } else {
      out += ch;
    }
  }
  return out;
}

/** yyyy-MM-dd → yyyyMMdd */
export function formatIcsDate(dateStr: string): string {
  if (dateStr.length < 10) {
    return '';
  }
  const cleaned = dateStr.replace(/-/g, '');
  return /^\d{8}$/.test(cleaned) ? cleaned : '';
}

/** ICS 日期值 → yyyy-MM-dd；支持 ;VALUE=DATE:20260520 与 20260520T090000Z */
export function parseIcsDate(value: string): string {
  let v = value.trim();
  const colon = v.indexOf(':');
  if (colon >= 0) {
    v = v.substring(colon + 1).trim();
  }
  const digits = v.substring(0, 8);
  if (!/^\d{8}$/.test(digits)) {
    return '';
  }
  const y = Number(digits.substring(0, 4));
  const m = Number(digits.substring(4, 6));
  const d = Number(digits.substring(6, 8));
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return '';
  }
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) {
    return '';
  }
  const mm = m.toString().padStart(2, '0');
  const dd = d.toString().padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

/** 把单行 ICS 折行还原（续行以空格或制表符开头） */
export function unfoldIcsLines(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const raw = normalized.split('\n');
  const lines: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const line = raw[i];
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.substring(1);
    } else if (line.length > 0) {
      lines.push(line);
    }
  }
  return lines;
}

/** 拆分属性名与属性值（兼容 DTSTART;VALUE=DATE:20260520） */
export function splitIcsLine(line: string): string[] {
  const colon = line.indexOf(':');
  if (colon < 0) {
    return [];
  }
  const head = line.substring(0, colon).toUpperCase();
  const semi = head.indexOf(';');
  const name = semi >= 0 ? head.substring(0, semi) : head;
  const params = semi >= 0 ? head.substring(semi + 1) : '';
  const value = line.substring(colon + 1);
  return [name, params, value];
}

/**
 * 导出全部事件为 .ics 文本
 */
export function serializeEventsToIcs(events: CountdownEvent[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DaysMatter//Remember That Day//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ];
  for (const e of events) {
    const ds = formatIcsDate(e.targetDate);
    if (ds.length === 0) {
      continue;
    }
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(e.id)}@daysmatter.local`);
    lines.push(`DTSTAMP:${formatIcsDate(new Date().toISOString().substring(0, 10))}T000000Z`);
    lines.push(`DTSTART;VALUE=DATE:${ds}`);
    lines.push(`SUMMARY:${escapeIcsText(e.name)}`);
    if (e.note.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(e.note)}`);
    } else {
      lines.push('DESCRIPTION:');
    }
    lines.push(`CATEGORIES:${escapeIcsText(e.category)}`);
    if (e.repeatYearly) {
      lines.push('RRULE:FREQ=YEARLY');
    }
    lines.push(`X-DAYSMATTER-CREATED:${e.createdAt}`);
    lines.push(`X-DAYSMATTER-PINNED:${e.pinned ? '1' : '0'}`);
    lines.push(`X-DAYSMATTER-REMIND:${e.remindMode}`);
    lines.push(`X-DAYSMATTER-LEAD:${e.remindLeadDays}`);
    lines.push(`X-DAYSMATTER-TIME:${normalizeRemindHour(e.remindHour)}:${normalizeRemindMinute(e.remindMinute)}`);
    lines.push(`X-DAYSMATTER-CALTYPE:${e.calendarType}`);
    lines.push(`X-DAYSMATTER-LUNAR:${e.lunarMonth}:${e.lunarDay}:${e.lunarIsLeap ? '1' : '0'}`);
    lines.push(`X-DAYSMATTER-LEAPPOLICY:${e.lunarLeapPolicy}`);
    lines.push(`X-DAYSMATTER-PERSON:${escapeIcsText(e.relationPerson)}`);
    lines.push(`X-DAYSMATTER-TAGS:${escapeIcsText(e.tags.join(','))}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** 解析 .ics / .vcs 文本为事件列表；非法条目静默跳过 */
export function parseIcsText(text: string): CountdownEvent[] {
  const lines = unfoldIcsLines(text);
  const out: CountdownEvent[] = [];
  let cur: CountdownEvent | undefined = undefined;
  let hasSummary = false;
  let hasDtStart = false;
  let uid = '';

  const flush = (): void => {
    if (cur !== undefined && hasSummary && hasDtStart && cur.name.length > 0) {
      cur.id = uid.length > 0 ? uid : `ics_${cur.targetDate}_${cur.name}`;
      out.push(CountdownEvent.fromJson(cur));
    }
    cur = undefined;
    hasSummary = false;
    hasDtStart = false;
    uid = '';
  };

  for (let i = 0; i < lines.length; i++) {
    const parts = splitIcsLine(lines[i]);
    if (parts.length < 3) {
      continue;
    }
    const name = parts[0];
    const params = parts[1];
    const rawValue = parts[2];
    const value = unescapeIcsText(rawValue.trim());

    if (name === 'BEGIN' && rawValue.trim().toUpperCase() === 'VEVENT') {
      cur = new CountdownEvent();
      cur.createdAt = Date.now();
      continue;
    }
    if (name === 'END' && rawValue.trim().toUpperCase() === 'VEVENT') {
      flush();
      continue;
    }
    if (cur === undefined) {
      continue;
    }
    if (name === 'UID') {
      uid = rawValue.trim().replace(/@daysmatter\.local$/, '');
    } else if (name === 'DTSTART' || name === 'DSTART') {
      const ds = parseIcsDate(params.length > 0 ? `${params}:${rawValue}` : rawValue);
      if (ds.length > 0) {
        cur.targetDate = ds;
        hasDtStart = true;
      }
    } else if (name === 'SUMMARY') {
      cur.name = value.slice(0, 60);
      hasSummary = true;
    } else if (name === 'DESCRIPTION') {
      cur.note = value.slice(0, 500);
    } else if (name === 'CATEGORIES') {
      cur.category = value.split(',')[0].trim().slice(0, 24);
    } else if (name === 'RRULE' && value.toUpperCase().indexOf('FREQ=YEARLY') >= 0) {
      cur.repeatYearly = true;
    } else if (name === 'X-DAYSMATTER-CREATED') {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) {
        cur.createdAt = n;
      }
    } else if (name === 'X-DAYSMATTER-PINNED') {
      cur.pinned = value === '1';
    } else if (name === 'X-DAYSMATTER-REMIND') {
      cur.remindMode = Number(value) || 0;
    } else if (name === 'X-DAYSMATTER-LEAD') {
      cur.remindLeadDays = normalizeRemindLeadDays(Number(value));
    } else if (name === 'X-DAYSMATTER-TIME') {
      const tp = value.split(':');
      if (tp.length === 2) {
        cur.remindHour = normalizeRemindHour(Number(tp[0]));
        cur.remindMinute = normalizeRemindMinute(Number(tp[1]));
      }
    } else if (name === 'X-DAYSMATTER-CALTYPE') {
      cur.calendarType = value === '1' ? 1 : 0;
    } else if (name === 'X-DAYSMATTER-LUNAR') {
      const lp = value.split(':');
      if (lp.length === 3) {
        cur.lunarMonth = Number(lp[0]) || 0;
        cur.lunarDay = Number(lp[1]) || 0;
        cur.lunarIsLeap = lp[2] === '1';
      }
    } else if (name === 'X-DAYSMATTER-LEAPPOLICY') {
      cur.lunarLeapPolicy = normalizeLeapPolicy(value);
    } else if (name === 'X-DAYSMATTER-PERSON') {
      cur.relationPerson = value.slice(0, 24);
    } else if (name === 'X-DAYSMATTER-TAGS') {
      cur.tags = normalizeTags(value);
    }
  }
  flush();
  return out;
}

export interface IcsMergeResult {
  events: CountdownEvent[];
  added: number;
  updated: number;
  skipped: number;
}

/**
 * 合并导入事件：按 id 去重；外部事件无可靠 id 时按「名称+日期」二次去重。
 * 不覆盖用户已有同 id 事件的提醒系统 id，避免残留系统提醒无法取消。
 */
export function mergeImportedEvents(current: CountdownEvent[], incoming: CountdownEvent[]): IcsMergeResult {
  const byId = new Map<string, CountdownEvent>();
  const byKey = new Set<string>();
  for (const e of current) {
    byId.set(e.id, e);
    byKey.add(`${e.name}|${e.targetDate}`);
  }
  let added = 0;
  let updated = 0;
  let skipped = 0;
  for (const item of incoming) {
    const key = `${item.name}|${item.targetDate}`;
    const exists = byId.get(item.id);
    if (exists !== undefined) {
      // 同 id：保留提醒系统 id，更新业务字段
      item.reminderId = exists.reminderId;
      item.calendarEventId = exists.calendarEventId;
      byId.set(item.id, item);
      updated++;
    } else if (byKey.has(key)) {
      skipped++;
    } else {
      byId.set(item.id, item);
      byKey.add(key);
      added++;
    }
  }
  const result: IcsMergeResult = {
    events: Array.from(byId.values()),
    added: added,
    updated: updated,
    skipped: skipped
  };
  return result;
}
