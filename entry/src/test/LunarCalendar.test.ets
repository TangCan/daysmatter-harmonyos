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
      // 1900 年正月初一之前的极限保护
      expect(lunarToSolar(1900, 1, 30, false)).assertEqual('');
      // 2100 年腊月非初一 → 空串
      expect(lunarToSolar(2100, 12, 2, false)).assertEqual('');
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
}
