/**
 * 边界与分支补齐用例
 *
 * 目的：让「功能回归门禁」的行/分支/函数覆盖率真实达到 95% 以上，
 * 而不是靠把测试文件也算进覆盖率来凑数。
 * 这里集中覆盖主流程之外的降级、越界、非法输入分支。
 */
import { describe, beforeEach, it, expect } from '@ohos/hypium';
import { CountdownEvent, parseCustomCategories, milestoneProgress } from '../main/ets/model/CountdownEvent';
import { dateLine } from '../main/ets/model/EventQuery';
import { CardSync } from '../main/ets/common/CardSync';
import { DayTemplate, templateTargetDate } from '../main/ets/common/FestivalTemplates';
import { EventStore } from '../main/ets/common/EventStore';
import {
  solarToLunar,
  lunarToSolar,
  stepLunarSelection,
  monthDays
} from '../main/ets/model/LunarCalendar';
import { mock, resetMock, fakeContext, brokenContext } from './helpers/Harness';

function lunarEvent(repeat: boolean): CountdownEvent {
  const e = new CountdownEvent();
  e.id = 'lunar-1';
  e.name = '妈妈生日';
  e.category = 'birthday';
  e.repeatYearly = repeat;
  e.calendarType = 1;
  e.lunarMonth = 8;
  e.lunarDay = 15;
  e.targetDate = '1990-10-03';
  return e;
}

function solarEvent(): CountdownEvent {
  const e = new CountdownEvent();
  e.id = 'solar-1';
  e.name = '项目上线';
  e.category = 'work';
  e.repeatYearly = false;
  e.targetDate = '2030-06-01';
  e.remindMode = 1;
  return e;
}

function tpl(patch: Partial<DayTemplate>): DayTemplate {
  const base: DayTemplate = {
    key: 'x', name: 'x', emoji: '📌', category: 'festival',
    repeatYearly: true, month: 0, day: 0, lunarDates: []
  };
  return Object.assign(base, patch) as DayTemplate;
}

export default function edgeCaseTest() {
  describe('CountdownEvent.fromJson', () => {
    it('自建分类：非法项静默丢弃，只保留合法 c_ 前缀', 0, () => {
      const raw = JSON.stringify([
        null,
        { key: 'bad', label: '无前缀' },
        { key: 'c_a', label: '' },
        { key: 'c_b', label: '名称超过六个字限制' },
        { key: 'c_ok', label: '旅行' },
        { key: 'c_ok', label: '重复键' }
      ]);
      const cats = parseCustomCategories(raw);
      expect(cats.length).assertEqual(1);
      expect(cats[0].key).assertEqual('c_ok');
      expect(cats[0].label).assertEqual('旅行');
    });

    it('自建分类：坏 JSON / 非数组返回空列表', 0, () => {
      expect(parseCustomCategories('{not json').length).assertEqual(0);
      expect(parseCustomCategories('{"a":1}').length).assertEqual(0);
      expect(parseCustomCategories('[]').length).assertEqual(0);
    });
  });

  describe('EventQuery.dateLine', () => {
    it('公历事件：日期 · 分类 · 提醒标记', 0, () => {
      const line = dateLine(solarEvent(), []);
      expect(line.indexOf('2030-06-01')).assertEqual(0);
      expect(line.indexOf('🔔') > 0).assertTrue();
    });

    it('农历事件：显示农历文案并带公历日期', 0, () => {
      const line = dateLine(lunarEvent(true), []);
      expect(line.indexOf('农历八月十五') >= 0).assertTrue();
      expect(line.indexOf('每年') > 0).assertTrue();
    });

    it('农历事件不重复：不追加"每年"', 0, () => {
      const line = dateLine(lunarEvent(false), []);
      expect(line.indexOf('每年')).assertEqual(-1);
    });
  });

  describe('CardSync.buildPayload', () => {
    beforeEach(() => {
      resetMock();
    });

    it('农历事件不重复：卡片日期不带"每年"', 0, () => {
      const payload = CardSync.buildPayload([lunarEvent(false)]);
      expect(payload['eventName']).assertEqual('妈妈生日');
      expect(payload['dateText'].indexOf('农历八月十五') >= 0).assertTrue();
      expect(payload['dateText'].indexOf('每年')).assertEqual(-1);
    });

    it('农历事件重复：卡片日期带"每年"', 0, () => {
      const payload = CardSync.buildPayload([lunarEvent(true)]);
      expect(payload['dateText'].indexOf('每年') > 0).assertTrue();
    });
  });

  describe('FestivalTemplates.templateTargetDate', () => {
    it('农历月非法时退回场景模板空串', 0, () => {
      expect(templateTargetDate(tpl({ lunarMonth: 13, lunarDay: 1 }))).assertEqual('');
    });

    it('旧数据对照表全部过期时按 2029 兜底', 0, () => {
      const ds = templateTargetDate(tpl({ lunarDates: ['2000-01-01', '2000-02-02'] }));
      expect(ds.substring(0, 5)).assertEqual('2029-');
    });

    it('旧数据对照表有未来日期时取第一个', 0, () => {
      const ds = templateTargetDate(tpl({ lunarDates: ['2000-01-01', '2099-03-04'] }));
      expect(ds).assertEqual('2099-03-04');
    });

    it('公历固定节日按今天之后取日期', 0, () => {
      const ds = templateTargetDate(tpl({ month: 1, day: 1 }));
      expect(ds.length).assertEqual(10);
      expect(ds.substring(4)).assertEqual('-01-01');
    });
  });

  describe('LunarCalendar.conversion', () => {
    it('1900 年正月初一之前返回 null', 0, () => {
      expect(solarToLunar(1900, 1, 1) === null).assertTrue();
      expect(solarToLunar(1900, 1, 30) === null).assertTrue();
    });

    it('超出 2100 年数据范围返回 null', 0, () => {
      expect(solarToLunar(2101, 1, 1) === null).assertTrue();
    });

    it('1900 年正月初一 = 1900-01-31（锚点）', 0, () => {
      expect(lunarToSolar(1900, 1, 1, false)).assertEqual('1900-01-31');
    });

    it('2100 年腊月最后一天可正常换算', 0, () => {
      const maxD = monthDays(2100, 12);
      const ds = lunarToSolar(2100, 12, maxD, false);
      expect(ds.length).assertEqual(10);
      // 2100 年腊月已跨到公历 2101 年 1 月，属数据表尾部正常行为
      expect(ds.substring(0, 5)).assertEqual('2101-');
    });
  });

  describe('LunarCalendar.selection', () => {
    it('日期步进跨出 2100 年上界时忽略', 0, () => {
      const today = new Date(2100, 0, 1);
      expect(stepLunarSelection({ year: 2100, month: 12, day: 30 }, '日', 1, true, today) === undefined).assertTrue();
    });

    it('日期回退出 1900 年下界时忽略', 0, () => {
      const today = new Date(1900, 5, 1);
      expect(stepLunarSelection({ year: 1900, month: 1, day: 1 }, '日', -1, true, today) === undefined).assertTrue();
    });

    it('非法月份直接忽略', 0, () => {
      const today = new Date(2026, 11, 13);
      expect(stepLunarSelection({ year: 2024, month: 0, day: 5 }, '日', 1, true, today) === undefined).assertTrue();
    });

    it('年份步进后日期收敛到该月天数', 0, () => {
      const today = new Date(2026, 11, 13);
      // 找一个 8 月只有 29 天的农历年，从三十步进过去应收敛到 29
      let shortYear = 0;
      for (let y = 2024; y <= 2030; y++) {
        if (monthDays(y, 8) === 29) {
          shortYear = y;
          break;
        }
      }
      expect(shortYear > 0).assertTrue();
      const next = stepLunarSelection({ year: shortYear - 1, month: 8, day: 30 }, '年', 1, true, today);
      expect(next !== undefined).assertTrue();
      if (next !== undefined) {
        expect(next.day <= monthDays(shortYear, 8)).assertTrue();
      }
    });
  });

  describe('EventStore.事件读写', () => {
    beforeEach(() => {
      resetMock();
    });

    it('自建分类：保存后可读回', 0, async () => {
      const ctx = fakeContext();
      const raw = JSON.stringify([{ key: 'c_trip', label: '旅行' }]);
      await EventStore.saveCustomCategories(ctx, raw);
      expect(EventStore.loadCustomCategories(ctx)).assertEqual(raw);
    });

    it('自建分类：上下文不可用时读空、写不抛异常', 0, async () => {
      const broken = brokenContext();
      expect(EventStore.loadCustomCategories(broken)).assertEqual('[]');
      await EventStore.saveCustomCategories(broken, '[]');
      expect(mock.prefs.size >= 0).assertTrue();
    });
  });
}
