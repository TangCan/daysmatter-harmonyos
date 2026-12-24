import { describe, it, expect } from '@ohos/hypium';
import {
  LEAP_POLICY_OPTIONS,
  leapPolicyText,
  normalizeLeapPolicy,
  hasLeapMonthInYear,
  lunarBirthdayInYearWithPolicy,
  lunarLeapPreview,
  LUNAR_LEAP_POLICIES
} from '../main/ets/model/LunarCalendar';
import {
  CountdownEvent,
  REMIND_LEAD_DAYS,
  REMIND_LEAD_OPTIONS,
  normalizeRemindLeadDays,
  remindLeadText,
  leadDaysOf,
  normalizeTags,
  effectiveDate,
  milestoneList,
  nextMilestone,
  RELATION_MILESTONE_DAYS,
  RELATION_MILESTONE_YEARS
} from '../main/ets/model/CountdownEvent';
import {
  reminderTriggerTime,
  buildCalendarEvent
} from '../main/ets/common/CalendarReminder';
import {
  filterAndSort,
  groupEvents,
  groupModeText,
  dateLine
} from '../main/ets/model/EventQuery';
import {
  escapeIcsText,
  unescapeIcsText,
  formatIcsDate,
  parseIcsDate,
  unfoldIcsLines,
  splitIcsLine,
  serializeEventsToIcs,
  parseIcsText,
  mergeImportedEvents
} from '../main/ets/model/CalendarImportExport';

function mockEvent(name: string, date: string): CountdownEvent {
  const e = new CountdownEvent();
  e.id = `id_${name}_${date}`;
  e.name = name;
  e.targetDate = date;
  e.createdAt = 1700000000000;
  return e;
}

export default function v150FeaturesTest() {
  // ==================== T1 闰月策略 ====================
  describe('LunarCalendar.闰月策略', () => {
    it('策略枚举齐全且非法值回落默认', 0, () => {
      expect(LUNAR_LEAP_POLICIES.length).assertEqual(3);
      expect(LEAP_POLICY_OPTIONS.length).assertEqual(3);
      expect(normalizeLeapPolicy('leap-only')).assertEqual('leap-only');
      expect(normalizeLeapPolicy('next-normal')).assertEqual('next-normal');
      expect(normalizeLeapPolicy('unknown')).assertEqual('normal-month');
      expect(normalizeLeapPolicy(undefined)).assertEqual('normal-month');
      expect(leapPolicyText('leap-only')).assertEqual('只在闰月过');
      expect(leapPolicyText('next-normal')).assertEqual('顺延到下个平月');
      expect(leapPolicyText(undefined)).assertEqual('按常规月过');
    });

    it('闰月识别：2023 闰二月 / 2028 闰五月 / 2024 无闰月', 0, () => {
      expect(hasLeapMonthInYear(2023, 2)).assertTrue();
      expect(hasLeapMonthInYear(2023, 3)).assertFalse();
      expect(hasLeapMonthInYear(2028, 5)).assertTrue();
      expect(hasLeapMonthInYear(2024, 2)).assertFalse();
    });

    it('按常规月过与旧版 lunarBirthdayInYear 一致', 0, () => {
      const a = lunarBirthdayInYearWithPolicy(8, 15, 2025, 'normal-month', true);
      const b = lunarBirthdayInYearWithPolicy(8, 15, 2025, undefined, false);
      expect(a).assertEqual(b);
      expect(a).assertEqual('2025-10-06');
    });

    it('只在闰月过：2023 闰二月初五有日期，2024 无闰二月返回空', 0, () => {
      const ds = lunarBirthdayInYearWithPolicy(2, 5, 2023, 'leap-only', true);
      expect(ds.length > 0).assertTrue();
      expect(lunarBirthdayInYearWithPolicy(2, 5, 2024, 'leap-only', true)).assertEqual('');
      expect(lunarBirthdayInYearWithPolicy(3, 5, 2023, 'leap-only', true)).assertEqual('');
    });

    it('只在闰月过：闰月天数不足时退到月末', 0, () => {
      const a = lunarBirthdayInYearWithPolicy(2, 30, 2023, 'leap-only', true);
      const b = lunarBirthdayInYearWithPolicy(2, 29, 2023, 'leap-only', true);
      expect(a).assertEqual(b);
    });

    it('顺延到下个平月：闰二月顺延到三月，腊月顺延到次年正月', 0, () => {
      const ds = lunarBirthdayInYearWithPolicy(2, 5, 2023, 'next-normal', true);
      const normal = lunarBirthdayInYearWithPolicy(3, 5, 2023, 'normal-month', false);
      expect(ds).assertEqual(normal);
      const dec = lunarBirthdayInYearWithPolicy(12, 5, 2023, 'next-normal', true);
      expect(dec.length > 0).assertTrue();
      expect(dec.substring(0, 4)).assertEqual('2024');
    });

    it('顺延策略在无闰月年份仍按常规月过', 0, () => {
      expect(lunarBirthdayInYearWithPolicy(2, 5, 2024, 'next-normal', true))
        .assertEqual(lunarBirthdayInYearWithPolicy(2, 5, 2024, 'normal-month', false));
    });

    it('非法年月返回空串', 0, () => {
      expect(lunarBirthdayInYearWithPolicy(13, 5, 2025, 'normal-month', false)).assertEqual('');
      expect(lunarBirthdayInYearWithPolicy(2, 5, 1899, 'normal-month', false)).assertEqual('');
      expect(lunarBirthdayInYearWithPolicy(2, 5, 2101, 'normal-month', false)).assertEqual('');
    });

    it('未来 20 年换算表：leap-only 只列出闰月年份', 0, () => {
      const all = lunarLeapPreview(2, 5, 'normal-month', true, 2023, 20);
      const only = lunarLeapPreview(2, 5, 'leap-only', true, 2023, 20);
      expect(all.length).assertEqual(20);
      expect(only.length > 0 && only.length < 20).assertTrue();
      for (const p of only) {
        expect(p.leapYear).assertTrue();
        expect(p.solar.length).assertEqual(10);
      }
    });

    it('effectiveDate 对 leap-only 自动寻找下一个闰月年', 0, () => {
      const e = new CountdownEvent();
      e.targetDate = '2023-03-26';
      e.calendarType = 1;
      e.lunarMonth = 2;
      e.lunarDay = 5;
      e.lunarIsLeap = true;
      e.lunarLeapPolicy = 'leap-only';
      e.repeatYearly = true;
      const ds = effectiveDate(e);
      expect(ds.length).assertEqual(10);
      expect(ds.substring(0, 4).localeCompare('2026') >= 0).assertTrue();
    });
  });

  // ==================== T2 多档提前提醒 ====================
  describe('ReminderScheduler.多档提前', () => {
    it('提前量候选集合与文案', 0, () => {
      expect(REMIND_LEAD_DAYS.length).assertEqual(6);
      expect(REMIND_LEAD_OPTIONS.length).assertEqual(6);
      expect(normalizeRemindLeadDays(7)).assertEqual(7);
      expect(normalizeRemindLeadDays(5)).assertEqual(0);
      expect(normalizeRemindLeadDays(undefined)).assertEqual(0);
      expect(remindLeadText(0)).assertEqual('当天');
      expect(remindLeadText(14)).assertEqual('提前 14 天');
    });

    it('leadDaysOf 兼容旧 remindMode=2 与新字段', 0, () => {
      const old = new CountdownEvent();
      old.remindMode = 2;
      expect(leadDaysOf(old)).assertEqual(1);
      const fresh = CountdownEvent.fromJson(old);
      expect(fresh.remindLeadDays).assertEqual(1);
      const cur = CountdownEvent.fromJson(fresh);
      cur.remindLeadDays = 30;
      expect(leadDaysOf(cur)).assertEqual(30);
    });

    it('提前 7 天把触发日回退一周并保持自定义时分', 0, () => {
      const e = mockEvent('考试', '2027-06-07');
      e.remindMode = 2;
      e.remindLeadDays = 7;
      e.remindHour = 8;
      e.remindMinute = 30;
      const now = new Date(2027, 0, 1);
      const trigger = reminderTriggerTime(e, now);
      expect(trigger !== undefined).assertTrue();
      if (trigger !== undefined) {
        expect(trigger.getFullYear()).assertEqual(2027);
        expect(trigger.getMonth() + 1).assertEqual(5);
        expect(trigger.getDate()).assertEqual(31);
        expect(trigger.getHours()).assertEqual(8);
        expect(trigger.getMinutes()).assertEqual(30);
      }
    });

    it('提前 30 天跨年与跨月回退正确', 0, () => {
      const e = mockEvent('旅行', '2027-01-10');
      e.remindMode = 2;
      e.remindLeadDays = 30;
      const now = new Date(2026, 0, 1);
      const trigger = reminderTriggerTime(e, now);
      expect(trigger !== undefined).assertTrue();
      if (trigger !== undefined) {
        expect(trigger.getFullYear()).assertEqual(2026);
        expect(trigger.getMonth() + 1).assertEqual(12);
        expect(trigger.getDate()).assertEqual(11);
      }
    });

    it('触发时刻已过时返回 undefined', 0, () => {
      const e = mockEvent('过去', '2027-01-10');
      e.remindLeadDays = 3;
      expect(reminderTriggerTime(e, new Date(2027, 5, 1))).assertUndefined();
    });

    it('不提醒模式返回 undefined', 0, () => {
      const e = mockEvent('静默', '2027-01-10');
      e.remindMode = 0;
      expect(reminderTriggerTime(e, new Date(2026, 0, 1))).assertUndefined();
    });

    it('日历日程使用触发时刻准点提醒', 0, () => {
      const e = mockEvent('婚礼', '2027-05-20');
      const trigger = new Date(2027, 4, 16, 9, 0);
      const ev = buildCalendarEvent(e, trigger);
      expect(ev.startTime).assertEqual(trigger.getTime());
      expect(ev.isAllDay).assertFalse();
      expect(ev.reminderTime !== undefined).assertTrue();
    });
  });

  // ==================== T3 .ics / .vcs 导入导出 ====================
  describe('CalendarImportExport.解析与导出', () => {
    it('ICS 文本转义与反转义往返', 0, () => {
      const raw = '妈妈,生日;结婚\n纪念日\\快乐';
      const esc = escapeIcsText(raw);
      expect(esc.indexOf('\\,') >= 0).assertTrue();
      expect(esc.indexOf('\\;') >= 0).assertTrue();
      expect(unescapeIcsText(esc)).assertEqual(raw);
    });

    it('日期格式化与解析', 0, () => {
      expect(formatIcsDate('2026-05-20')).assertEqual('20260520');
      expect(formatIcsDate('bad')).assertEqual('');
      expect(parseIcsDate('DTSTART;VALUE=DATE:20260520')).assertEqual('2026-05-20');
      expect(parseIcsDate('20260520T090000Z')).assertEqual('2026-05-20');
      expect(parseIcsDate('20260230')).assertEqual('');
      expect(parseIcsDate('abcdefgh')).assertEqual('');
    });

    it('折行还原与属性拆分', 0, () => {
      const lines = unfoldIcsLines('SUMMARY:结婚\r\n 纪念日\r\nDTSTART;VALUE=DATE:20260520');
      expect(lines.length).assertEqual(2);
      expect(lines[0]).assertEqual('SUMMARY:结婚纪念日');
      const parts = splitIcsLine('DTSTART;VALUE=DATE:20260520');
      expect(parts[0]).assertEqual('DTSTART');
      expect(parts[1]).assertEqual('VALUE=DATE');
      expect(parts[2]).assertEqual('20260520');
      expect(splitIcsLine('NOCOLON').length).assertEqual(0);
    });

    it('导出再导入无损还原全部 v1.5.0 字段', 0, () => {
      const e = mockEvent('妈妈的生日', '1990-05-20');
      e.category = 'birthday';
      e.note = '买蛋糕,订花;别忘了';
      e.repeatYearly = true;
      e.pinned = true;
      e.remindMode = 2;
      e.remindLeadDays = 7;
      e.remindHour = 8;
      e.remindMinute = 30;
      e.calendarType = 1;
      e.lunarMonth = 4;
      e.lunarDay = 26;
      e.lunarIsLeap = true;
      e.lunarLeapPolicy = 'leap-only';
      e.relationPerson = '妈妈';
      e.tags = ['家人', '生日'];
      const ics = serializeEventsToIcs([e]);
      const parsed = parseIcsText(ics);
      expect(parsed.length).assertEqual(1);
      const p = parsed[0];
      expect(p.name).assertEqual(e.name);
      expect(p.note).assertEqual(e.note);
      expect(p.repeatYearly).assertTrue();
      expect(p.remindLeadDays).assertEqual(7);
      expect(p.remindHour).assertEqual(8);
      expect(p.remindMinute).assertEqual(30);
      expect(p.calendarType).assertEqual(1);
      expect(p.lunarMonth).assertEqual(4);
      expect(p.lunarDay).assertEqual(26);
      expect(p.lunarIsLeap).assertTrue();
      expect(p.lunarLeapPolicy).assertEqual('leap-only');
      expect(p.relationPerson).assertEqual('妈妈');
      expect(p.tags.length).assertEqual(2);
    });

    it('解析系统日历 .vcs / 外部 .ics 兼容 VCALENDAR', 0, () => {
      const vcs = [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT',
        'DTSTART;VALUE=DATE:20261001',
        'SUMMARY:国庆旅行',
        'DESCRIPTION:订好机票',
        'END:VEVENT',
        'END:VCALENDAR'
      ].join('\r\n');
      const parsed = parseIcsText(vcs);
      expect(parsed.length).assertEqual(1);
      expect(parsed[0].name).assertEqual('国庆旅行');
      expect(parsed[0].targetDate).assertEqual('2026-10-01');
      expect(parsed[0].note).assertEqual('订好机票');
      expect(parsed[0].remindMode).assertEqual(0);
    });

    it('RRULE:FREQ=YEARLY 识别为每年重复', 0, () => {
      const ics = 'BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20200520\r\nSUMMARY:结婚纪念日\r\nRRULE:FREQ=YEARLY\r\nEND:VEVENT';
      const parsed = parseIcsText(ics);
      expect(parsed.length).assertEqual(1);
      expect(parsed[0].repeatYearly).assertTrue();
    });

    it('非法条目静默跳过', 0, () => {
      const ics = 'BEGIN:VEVENT\r\nSUMMARY:没有日期\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20260520\r\nEND:VEVENT';
      expect(parseIcsText(ics).length).assertEqual(0);
      expect(parseIcsText('').length).assertEqual(0);
    });

    it('合并导入：按 id 与名称+日期双重去重并保留提醒 id', 0, () => {
      const cur = mockEvent('结婚', '2020-05-20');
      cur.reminderId = 42;
      const sameId = mockEvent('结婚改名', '2020-05-20');
      sameId.id = cur.id;
      const sameKey = mockEvent('结婚', '2020-05-20');
      sameKey.id = 'other_uid';
      const fresh = mockEvent('旅行', '2026-10-01');
      const res = mergeImportedEvents([cur], [sameId, sameKey, fresh]);
      expect(res.added).assertEqual(1);
      expect(res.updated).assertEqual(1);
      expect(res.skipped).assertEqual(1);
      expect(res.events.length).assertEqual(2);
      const updated = res.events.find((e: CountdownEvent) => e.id === cur.id);
      expect(updated !== undefined).assertTrue();
      if (updated !== undefined) {
        expect(updated.reminderId).assertEqual(42);
      }
    });
  });

  // ==================== T4 搜索与标签分组 ====================
  describe('EventQuery.搜索与分组', () => {
    it('搜索命中标题/备注/关联人/标签/分类', 0, () => {
      const a = mockEvent('妈妈生日', '1990-05-20');
      a.note = '买蛋糕';
      a.category = 'birthday';
      a.relationPerson = '妈妈';
      a.tags = ['家人'];
      const b = mockEvent('旅行', '2026-10-01');
      const list = [a, b];
      expect(filterAndSort(list, 'all', '蛋糕', 'date').length).assertEqual(1);
      expect(filterAndSort(list, 'all', '家人', 'date').length).assertEqual(1);
      expect(filterAndSort(list, 'all', '妈妈', 'date').length).assertEqual(1);
      expect(filterAndSort(list, 'all', '生日', 'date').length).assertEqual(1);
      expect(filterAndSort(list, 'all', '  ', 'date').length).assertEqual(2);
    });

    it('按分类分组：空列表与多分类', 0, () => {
      expect(groupEvents([], 'category').length).assertEqual(0);
      const a = mockEvent('生日', '1990-05-20');
      a.category = 'birthday';
      const b = mockEvent('发薪', '2026-12-15');
      b.category = 'work';
      const groups = groupEvents([a, b], 'category');
      expect(groups.length).assertEqual(2);
      expect(groups[0].events.length).assertEqual(1);
    });

    it('按标签分组：多标签事件归档到每个标签且无标签归入未标记', 0, () => {
      const a = mockEvent('妈妈生日', '1990-05-20');
      a.tags = ['家人', '生日'];
      const b = mockEvent('开会', '2026-12-25');
      const groups = groupEvents([a, b], 'tag');
      expect(groups.length).assertEqual(3);
      const untagged = groups.find((g) => g.key === 'untagged');
      expect(untagged !== undefined).assertTrue();
      if (untagged !== undefined) {
        expect(untagged.events[0].name).assertEqual('开会');
      }
      const family = groups.find((g) => g.key === 'tag_家人');
      expect(family !== undefined).assertTrue();
    });

    it('不分组模式与分组文案', 0, () => {
      const a = mockEvent('生日', '1990-05-20');
      expect(groupEvents([a], 'none').length).assertEqual(1);
      expect(groupEvents([a], 'none')[0].events.length).assertEqual(1);
      expect(groupModeText('none')).assertEqual('不分组');
      expect(groupModeText('category')).assertEqual('按分类分组');
      expect(groupModeText('tag')).assertEqual('按标签分组');
    });

    it('日期行仍保持农历与提醒标记语义', 0, () => {
      const e = mockEvent('生日', '2099-05-20');
      e.remindMode = 1;
      expect(dateLine(e).indexOf('🔔') >= 0).assertTrue();
    });
  });

  // ==================== T5 关系维度里程碑 ====================
  describe('CountdownEvent.关系里程碑', () => {
    it('关联人自动派生关系天数与周年里程碑', 0, () => {
      const e = mockEvent('恋爱', '2024-01-01');
      e.relationPerson = '小明';
      const list = milestoneList(e);
      expect(RELATION_MILESTONE_DAYS.length).assertEqual(6);
      expect(RELATION_MILESTONE_YEARS.length).assertEqual(5);
      expect(list.some((m) => m.label.indexOf('和小明 520 天') >= 0)).assertTrue();
      expect(list.some((m) => m.label.indexOf('和小明 1 周年') >= 0)).assertTrue();
      expect(list.some((m) => m.label.indexOf('100 天') >= 0)).assertTrue();
    });

    it('无关联人时不生成关系里程碑（兼容旧事件）', 0, () => {
      const e = mockEvent('恋爱', '2024-01-01');
      const list = milestoneList(e);
      expect(list.some((m) => m.label.indexOf('和小明') >= 0)).assertFalse();
    });

    it('nextMilestone 仍返回按日期升序的最近未来里程碑', 0, () => {
      const e = mockEvent('恋爱', '2020-01-01');
      e.relationPerson = '小红';
      const next = nextMilestone(e);
      expect(next !== undefined).assertTrue();
    });
  });

  // ==================== 数据字段兼容 ====================
  describe('CountdownEvent.字段兼容', () => {
    it('v1.4.2 旧数据补齐全部 v1.5.0 默认值', 0, () => {
      const old = {
        id: '1',
        name: '旧日子',
        targetDate: '2026-05-20',
        category: 'other',
        note: '',
        repeatYearly: true,
        pinned: false,
        createdAt: 1,
        remindMode: 0,
        remindHour: 9,
        remindMinute: 0,
        reminderId: 0,
        calendarEventId: 0,
        items: [],
        background: '',
        calendarType: 0,
        lunarMonth: 0,
        lunarDay: 0,
        lunarIsLeap: false
      };
      const e = CountdownEvent.fromJson(JSON.parse(JSON.stringify(old)) as CountdownEvent);
      expect(e.lunarLeapPolicy).assertEqual('normal-month');
      expect(e.remindLeadDays).assertEqual(0);
      expect(e.relationPerson).assertEqual('');
      expect(e.tags.length).assertEqual(0);
    });

    it('旧 remindMode=2 自动推导提前 1 天', 0, () => {
      const old = { id: '2', name: '旅行', targetDate: '2026-05-20', remindMode: 2 };
      const e = CountdownEvent.fromJson(JSON.parse(JSON.stringify(old)) as CountdownEvent);
      expect(e.remindLeadDays).assertEqual(1);
      expect(leadDaysOf(e)).assertEqual(1);
    });

    it('非法标签与策略输入被安全归一化', 0, () => {
      expect(normalizeTags('家人，家人, 旅行；').length).assertEqual(2);
      expect(normalizeTags(['  ', '生日', '生日', '家人', 'a', 'b', 'c', 'd', 'e', 'f', 'g']).length)
        .assertEqual(8);
      expect(normalizeTags(undefined).length).assertEqual(0);
    });

    it('JSON 往返保留新字段', 0, () => {
      const e = mockEvent('妈妈生日', '1990-05-20');
      e.lunarLeapPolicy = 'next-normal';
      e.remindLeadDays = 14;
      e.relationPerson = '妈妈';
      e.tags = ['家人', '生日'];
      const restored = CountdownEvent.fromJson(JSON.parse(JSON.stringify(e)) as CountdownEvent);
      expect(restored.lunarLeapPolicy).assertEqual('next-normal');
      expect(restored.remindLeadDays).assertEqual(14);
      expect(restored.relationPerson).assertEqual('妈妈');
      expect(restored.tags.length).assertEqual(2);
    });
  });
}
