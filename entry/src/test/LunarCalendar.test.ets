import { describe, it, expect } from '@ohos/hypium';
import {
  leapMonth,
  leapDays,
  monthDays,
  lunarYearDays,
  solarToLunar,
  lunarToSolar,
  lunarBirthdayInYear,
  lunarMonthText,
  lunarDayText,
  lunarDateText,
  lunarSelectionToSolar,
  lunarSelectionFromSolar,
  stepLunarSelection,
  LunarDate
} from '../main/ets/model/LunarCalendar';

export default function lunarCalendarTest() {
  describe('LunarCalendar.leapAndMonths', () => {
    it('闰月识别：2023 闰二月 / 2024 无闰月', 0, () => {
      expect(leapMonth(2023)).assertEqual(2);
      expect(leapMonth(2024)).assertEqual(0);
      expect(leapDays(2023)).assertEqual(29);
      expect(leapDays(2024)).assertEqual(0);
    });

    it('农历月天数：只返回 29 或 30，非法月返回 -1', 0, () => {
      const d1 = monthDays(2024, 1);
      expect(d1 === 29 || d1 === 30).assertTrue();
      expect(monthDays(2024, 0)).assertEqual(-1);
      expect(monthDays(2024, 13)).assertEqual(-1);
    });

    it('农历年总天数在 353~385 之间', 0, () => {
      const days = lunarYearDays(2023);
      expect(days >= 353 && days <= 385).assertTrue();
    });
  });

  describe('LunarCalendar.conversion', () => {
    it('春节（农历正月初一）公历日期准确', 0, () => {
      // 多源核实的春节公历日期
      expect(lunarToSolar(2024, 1, 1, false)).assertEqual('2024-02-10');
      expect(lunarToSolar(2025, 1, 1, false)).assertEqual('2025-01-29');
      expect(lunarToSolar(2026, 1, 1, false)).assertEqual('2026-02-17');
      expect(lunarToSolar(2027, 1, 1, false)).assertEqual('2027-02-06');
    });

    it('中秋节（农历八月十五）公历日期准确', 0, () => {
      expect(lunarToSolar(2024, 8, 15, false)).assertEqual('2024-09-17');
      expect(lunarToSolar(2025, 8, 15, false)).assertEqual('2025-10-06');
    });

    it('公历转农历：2024-02-10 是正月初一', 0, () => {
      const ld = solarToLunar(2024, 2, 10);
      expect(ld !== null).assertTrue();
      if (ld !== null) {
        expect(ld.month).assertEqual(1);
        expect(ld.day).assertEqual(1);
        expect(ld.isLeap).assertFalse();
      }
    });

    it('公历农历往返一致', 0, () => {
      const samples: string[] = ['2024-02-10', '2025-01-29', '2023-06-18', '2024-09-17', '2020-01-25'];
      for (const s of samples) {
        const y = Number(s.substring(0, 4));
        const m = Number(s.substring(5, 7));
        const d = Number(s.substring(8, 10));
        const ld = solarToLunar(y, m, d);
        expect(ld !== null).assertTrue();
        if (ld !== null) {
          const back = lunarToSolar(ld.year, ld.month, ld.day, ld.isLeap);
          expect(back).assertEqual(s);
        }
      }
    });

    it('闰二月转换：2023 闰二月初一 = 2023-03-22', 0, () => {
      expect(lunarToSolar(2023, 2, 1, true)).assertEqual('2023-03-22');
      const ld = solarToLunar(2023, 3, 22);
      expect(ld !== null).assertTrue();
      if (ld !== null) {
        expect(ld.isLeap).assertTrue();
        expect(ld.month).assertEqual(2);
        expect(ld.day).assertEqual(1);
      }
    });

    it('非法日期返回空串 / null', 0, () => {
      expect(lunarToSolar(2024, 13, 1, false)).assertEqual('');
      expect(lunarToSolar(1899, 1, 1, false)).assertEqual('');
      expect(solarToLunar(1899, 1, 1) === null).assertTrue();
      expect(solarToLunar(2101, 1, 1) === null).assertTrue();
    });

    it('越界闰月与极限年份边界', 0, () => {
      // 越界年份的闰月查询返回 0
      expect(leapMonth(1899)).assertEqual(0);
      expect(leapMonth(2101)).assertEqual(0);
      // 闰月传参与该年真实闰月不符 → 空串
      expect(lunarToSolar(2024, 2, 1, true)).assertEqual('');
      // 1900 年正月只有 29 天 → 三十越界
      expect(lunarToSolar(1900, 1, 30, false)).assertEqual('');
      // 2100 年腊月可正常换算（结果落在公历 2101 年 1 月）
      expect(lunarToSolar(2100, 12, 2, false)).assertEqual('2101-01-01');
      // 日期超过该月天数 → 空串
      expect(lunarToSolar(2024, 1, 31, false)).assertEqual('');
      // 参数越界的月份 / 日期
      expect(lunarToSolar(2024, 0, 1, false)).assertEqual('');
      expect(lunarToSolar(2024, 1, 0, false)).assertEqual('');
    });

    it('公历溢出日期（2 月 30 日）返回 null', 0, () => {
      expect(solarToLunar(2024, 2, 30) === null).assertTrue();
      expect(solarToLunar(2024, 13, 1) === null).assertTrue();
    });

    it('1900 年边界有效日期可转换', 0, () => {
      const ld = solarToLunar(1900, 1, 31);
      expect(ld !== null).assertTrue();
      if (ld !== null) {
        expect(ld.month).assertEqual(1);
        expect(ld.day).assertEqual(1);
      }
    });
  });

  describe('LunarCalendar.birthdayInYear', () => {
    it('农历八月十五 2026 年对应公历', 0, () => {
      expect(lunarBirthdayInYear(8, 15, 2026)).assertEqual('2026-09-25');
    });

    it('小月无三十时退到廿九', 0, () => {
      // 找一个该月只有 29 天的情形，确认不返回空、且能正常转换
      const ds = lunarBirthdayInYear(1, 30, 2024);
      expect(ds.length > 0).assertTrue();
      expect(ds.substring(0, 5)).assertEqual('2024-');
    });

    it('越界年份返回空串', 0, () => {
      expect(lunarBirthdayInYear(8, 15, 1899)).assertEqual('');
    });
  });

  describe('LunarCalendar.text', () => {
    it('月份文案', 0, () => {
      expect(lunarMonthText(1)).assertEqual('正');
      expect(lunarMonthText(12)).assertEqual('腊');
      expect(lunarMonthText(11)).assertEqual('冬');
      expect(lunarMonthText(0)).assertEqual('');
    });

    it('日期文案', 0, () => {
      expect(lunarDayText(1)).assertEqual('初一');
      expect(lunarDayText(10)).assertEqual('初十');
      expect(lunarDayText(15)).assertEqual('十五');
      expect(lunarDayText(20)).assertEqual('二十');
      expect(lunarDayText(21)).assertEqual('廿一');
      expect(lunarDayText(30)).assertEqual('三十');
      expect(lunarDayText(0)).assertEqual('');
    });

    it('完整文案：含闰月标记', 0, () => {
      const normal: LunarDate = { year: 2024, month: 8, day: 15, isLeap: false };
      expect(lunarDateText(normal)).assertEqual('八月十五');
      const leap: LunarDate = { year: 2023, month: 2, day: 1, isLeap: true };
      expect(lunarDateText(leap)).assertEqual('闰二月初一');
    });
  });

  // 界面步进器逻辑：切换不跳变、不能选无效日期
  describe('LunarCalendar.selection', () => {
    it('公历 → 农历 → 公历：同一天，切换不跳变', 0, () => {
      const days = ['2026-12-13', '2026-01-05', '2026-02-17', '2027-09-15', '1990-10-03'];
      for (const ds of days) {
        const y = Number(ds.substring(0, 4));
        const m = Number(ds.substring(5, 7));
        const d = Number(ds.substring(8, 10));
        const sel = lunarSelectionFromSolar(y, m, d);
        expect(sel !== null).assertTrue();
        if (sel !== null) {
          expect(lunarSelectionToSolar(sel)).assertEqual(ds);
        }
      }
    });

    it('非法农历选择返回空串', 0, () => {
      expect(lunarSelectionToSolar({ year: 2024, month: 0, day: 1 })).assertEqual('');
      expect(lunarSelectionToSolar({ year: 2024, month: 8, day: 0 })).assertEqual('');
      expect(lunarSelectionToSolar({ year: 1800, month: 8, day: 1 })).assertEqual('');
      expect(lunarSelectionFromSolar(1800, 1, 1) === null).assertTrue();
    });

    it('小月无三十：选三十退到廿九但仍可保存', 0, () => {
      // 找一个只有 29 天的农历月
      let shortYear = 2024;
      let shortMonth = 1;
      for (let y = 2024; y <= 2026; y++) {
        for (let m = 1; m <= 12; m++) {
          if (monthDays(y, m) === 29) {
            shortYear = y;
            shortMonth = m;
            break;
          }
        }
      }
      const ds = lunarSelectionToSolar({ year: shortYear, month: shortMonth, day: 30 });
      expect(ds.length).assertEqual(10);
      const back = lunarSelectionFromSolar(Number(ds.substring(0, 4)),
        Number(ds.substring(5, 7)), Number(ds.substring(8, 10)));
      expect(back !== null).assertTrue();
      if (back !== null) {
        expect(back.day).assertEqual(29);
      }
    });

    it('每月重复：年份可往前（出生年），但不能晚于今年太多', 0, () => {
      const today = new Date(2026, 11, 13);
      const down = stepLunarSelection({ year: 2026, month: 8, day: 15 }, '年', -1, true, today);
      expect(down !== null && down !== undefined).assertTrue();
      if (down !== undefined) {
        expect(down.year).assertEqual(2025);
      }
      const up = stepLunarSelection({ year: 2026, month: 8, day: 15 }, '年', 5, true, today);
      expect(up === undefined).assertTrue();
      const tooEarly = stepLunarSelection({ year: 1900, month: 8, day: 15 }, '年', -1, true, today);
      expect(tooEarly === undefined).assertTrue();
    });

    it('不重复：早于今天的农历日期不能选', 0, () => {
      const today = new Date(2026, 11, 13);
      const past = stepLunarSelection({ year: 2026, month: 8, day: 15 }, '年', -1, false, today);
      expect(past === undefined).assertTrue();
      const future = stepLunarSelection({ year: 2027, month: 1, day: 1 }, '月', -1, false, today);
      expect(future !== undefined).assertTrue();
    });

    it('月步进跨年：腊月 → 正月，年份 +1', 0, () => {
      const today = new Date(2026, 11, 13);
      const next = stepLunarSelection({ year: 2025, month: 12, day: 1 }, '月', 1, true, today);
      expect(next !== undefined).assertTrue();
      if (next !== undefined) {
        expect(next.month).assertEqual(1);
        expect(next.year).assertEqual(2026);
      }
      const prev = stepLunarSelection({ year: 2026, month: 1, day: 1 }, '月', -1, true, today);
      expect(prev !== undefined).assertTrue();
      if (prev !== undefined) {
        expect(prev.month).assertEqual(12);
        expect(prev.year).assertEqual(2025);
      }
    });

    it('日步进跨月：月末 → 初一并进位；月初回退到上月末日', 0, () => {
      const today = new Date(2026, 11, 13);
      const maxD = monthDays(2024, 8);
      const fwd = stepLunarSelection({ year: 2024, month: 8, day: maxD }, '日', 1, true, today);
      expect(fwd !== undefined).assertTrue();
      if (fwd !== undefined) {
        expect(fwd.day).assertEqual(1);
        expect(fwd.month).assertEqual(9);
      }
      const back = stepLunarSelection({ year: 2024, month: 9, day: 1 }, '日', -1, true, today);
      expect(back !== undefined).assertTrue();
      if (back !== undefined) {
        expect(back.month).assertEqual(8);
        expect(back.day).assertEqual(monthDays(2024, 8));
      }
    });
  });
}
