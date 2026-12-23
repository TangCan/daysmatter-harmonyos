import { describe, beforeEach, it, expect } from '@ohos/hypium';
import {
  CalendarReminder,
  AGENT_REMINDER_RESTRICTED_CODE,
  isAgentReminderRestricted,
  reminderTriggerTime,
  buildCalendarEvent,
  CALENDAR_ACCOUNT_NAME,
  CALENDAR_DISPLAY_NAME
} from '../main/ets/common/CalendarReminder';
import { ReminderScheduler } from '../main/ets/common/ReminderScheduler';
import { CountdownEvent, formatDate } from '../main/ets/model/CountdownEvent';
import { mock, resetMock, abilityContext } from './helpers/Harness';

function today0(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function isoShift(days: number): string {
  const d = new Date(today0().getTime() + days * 86400000);
  return formatDate(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
}

function ev(name: string, dateStr: string, mode: number, hour: number = 9, minute: number = 0): CountdownEvent {
  const e = new CountdownEvent();
  e.id = 'id-' + name;
  e.name = name;
  e.targetDate = dateStr;
  e.remindMode = mode;
  e.remindHour = hour;
  e.remindMinute = minute;
  return e;
}

export default function calendarReminderTest() {
  describe('CalendarReminder.工具函数', () => {
    it('仅 1700002 识别为代理提醒系统管控', 0, () => {
      expect(AGENT_REMINDER_RESTRICTED_CODE).assertEqual(1700002);
      expect(isAgentReminderRestricted(1700002)).assertTrue();
      expect(isAgentReminderRestricted(1700001)).assertFalse();
      expect(isAgentReminderRestricted(201)).assertFalse();
      expect(isAgentReminderRestricted(0)).assertFalse();
    });

    it('账户常量使用应用专属名称', 0, () => {
      expect(CALENDAR_ACCOUNT_NAME).assertEqual('DaysMatterReminder');
      expect(CALENDAR_DISPLAY_NAME).assertEqual('记得那天');
    });

    it('不提醒或过去的时间不生成触发时刻', 0, () => {
      const now = new Date(2026, 11, 23, 9, 0);
      expect(reminderTriggerTime(ev('无提醒', '2026-12-25', 0), now)).assertUndefined();
      expect(reminderTriggerTime(ev('已过', '2026-12-20', 1), now)).assertUndefined();
      expect(reminderTriggerTime(ev('非法日期', 'bad', 1), now)).assertUndefined();
    });

    it('当天提醒使用事件自定义时分', 0, () => {
      const now = new Date(2026, 11, 23, 9, 0);
      const t = reminderTriggerTime(ev('生日', '2026-12-25', 1, 18, 30), now);
      expect(t !== undefined).assertTrue();
      if (t !== undefined) {
        expect(t.getFullYear()).assertEqual(2026);
        expect(t.getMonth()).assertEqual(11);
        expect(t.getDate()).assertEqual(25);
        expect(t.getHours()).assertEqual(18);
        expect(t.getMinutes()).assertEqual(30);
      }
    });

    it('提前 1 天提醒把触发日回退一天并保持时分', 0, () => {
      const now = new Date(2026, 11, 23, 9, 0);
      const t = reminderTriggerTime(ev('生日', '2026-12-25', 2, 20, 15), now);
      expect(t !== undefined).assertTrue();
      if (t !== undefined) {
        expect(t.getDate()).assertEqual(24);
        expect(t.getHours()).assertEqual(20);
        expect(t.getMinutes()).assertEqual(15);
      }
    });

    it('组装的日程为非全天、准点提醒且时长一分钟', 0, () => {
      const trigger = new Date(2026, 11, 25, 9, 0);
      const e = buildCalendarEvent(ev('生日', '2026-12-25', 1), trigger);
      expect(e.title).assertEqual('生日');
      expect(e.startTime).assertEqual(trigger.getTime());
      expect(e.endTime).assertEqual(trigger.getTime() + 60000);
      expect(e.isAllDay).assertFalse();
      expect(e.reminderTime !== undefined).assertTrue();
      if (e.reminderTime !== undefined) {
        expect(e.reminderTime.length).assertEqual(1);
        expect(e.reminderTime[0]).assertEqual(0);
      }
    });
  });

  describe('CalendarReminder.日程操作', () => {
    beforeEach(() => {
      resetMock();
      mock.notify.enabled = true;
      mock.calendar.granted = true;
    });

    it('日历权限被拒时 ensurePermission 返回 false', 0, async () => {
      mock.calendar.granted = false;
      const ok = await CalendarReminder.ensurePermission(abilityContext());
      expect(ok).assertFalse();
    });

    it('日历权限授权后 ensurePermission 返回 true', 0, async () => {
      const ok = await CalendarReminder.ensurePermission(abilityContext());
      expect(ok).assertTrue();
    });

    it('ensureCalendar 创建专属账户并开启日程提醒', 0, async () => {
      const cal = await CalendarReminder.ensureCalendar(abilityContext());
      expect(cal !== undefined).assertTrue();
      expect(mock.calendar.accounts.length).assertEqual(1);
      expect(mock.calendar.config !== null).assertTrue();
      if (mock.calendar.config !== null) {
        expect((mock.calendar.config as Object)['enableReminder']).assertEqual(true);
      }
    });

    it('upsert 新建日程并写回日程 id', 0, async () => {
      const e = ev('生日', isoShift(3), 1, 14, 0);
      const id = await CalendarReminder.upsert(abilityContext(), e);
      expect(id > 0).assertTrue();
      expect(mock.calendar.events.size).assertEqual(1);
    });

    it('upsert 已有日程时更新而不重复创建', 0, async () => {
      const e = ev('生日', isoShift(3), 1);
      const first = await CalendarReminder.upsert(abilityContext(), e);
      e.calendarEventId = first;
      const second = await CalendarReminder.upsert(abilityContext(), e);
      expect(second).assertEqual(first);
      expect(mock.calendar.events.size).assertEqual(1);
    });

    it('权限被拒或日期已过时 upsert 返回 0', 0, async () => {
      mock.calendar.granted = false;
      expect(await CalendarReminder.upsert(abilityContext(), ev('生日', isoShift(3), 1))).assertEqual(0);
      mock.calendar.granted = true;
      expect(await CalendarReminder.upsert(abilityContext(), ev('过期', isoShift(-2), 1))).assertEqual(0);
    });

    it('日程被手动删除时 upsert 自动重建', 0, async () => {
      const e = ev('生日', isoShift(3), 1);
      const first = await CalendarReminder.upsert(abilityContext(), e);
      mock.calendar.events.delete(first);
      e.calendarEventId = first;
      const second = await CalendarReminder.upsert(abilityContext(), e);
      expect(second > 0).assertTrue();
      expect(mock.calendar.events.size).assertEqual(1);
    });

    it('remove 删除对应日程', 0, async () => {
      const e = ev('生日', isoShift(3), 1);
      const id = await CalendarReminder.upsert(abilityContext(), e);
      await CalendarReminder.remove(abilityContext(), id);
      expect(mock.calendar.events.size).assertEqual(0);
    });
  });

  describe('ReminderScheduler.双轨降级', () => {
    beforeEach(() => {
      resetMock();
      mock.notify.enabled = true;
      mock.calendar.granted = true;
    });

    it('代理提醒成功时不写日历日程', 0, async () => {
      const e = ev('生日', isoShift(3), 1);
      const id = await ReminderScheduler.scheduleWithFallback(abilityContext(), e);
      expect(id > 0).assertTrue();
      expect(e.reminderId).assertEqual(id);
      expect(e.calendarEventId).assertEqual(0);
      expect(mock.calendar.events.size).assertEqual(0);
    });

    it('1700002 系统管控时自动降级到日历并写回 calendarEventId', 0, async () => {
      mock.reminders.restricted = true;
      const e = ev('生日', isoShift(3), 1);
      const id = await ReminderScheduler.scheduleWithFallback(abilityContext(), e);
      expect(id > 0).assertTrue();
      expect(ReminderScheduler.isRestrictedBySystem()).assertTrue();
      expect(e.reminderId).assertEqual(0);
      expect(e.calendarEventId).assertEqual(id);
      expect(mock.calendar.events.size).assertEqual(1);
    });

    it('权益开通后成功会清理历史降级日程，避免重复提醒', 0, async () => {
      const e = ev('生日', isoShift(3), 1);
      e.calendarEventId = await CalendarReminder.upsert(abilityContext(), e);
      mock.reminders.restricted = false;
      const id = await ReminderScheduler.scheduleWithFallback(abilityContext(), e);
      expect(id > 0).assertTrue();
      expect(e.calendarEventId).assertEqual(0);
      expect(mock.calendar.events.size).assertEqual(0);
    });

    it('非管控失败不降级到日历', 0, async () => {
      mock.reminders.failPublish = true;
      const e = ev('生日', isoShift(3), 1);
      const id = await ReminderScheduler.scheduleWithFallback(abilityContext(), e);
      expect(id).assertEqual(0);
      expect(e.calendarEventId).assertEqual(0);
      expect(mock.calendar.events.size).assertEqual(0);
    });

    it('cancelAll 同时清理代理提醒与日历日程', 0, async () => {
      mock.reminders.restricted = true;
      const e = ev('生日', isoShift(3), 1);
      await ReminderScheduler.scheduleWithFallback(abilityContext(), e);
      await ReminderScheduler.cancelAll(abilityContext(), e);
      expect(e.reminderId).assertEqual(0);
      expect(e.calendarEventId).assertEqual(0);
      expect(mock.calendar.events.size).assertEqual(0);
    });

    it('管控下 reconcile 为未安排事件补建日历日程', 0, async () => {
      mock.reminders.restricted = true;
      const e = ev('生日', isoShift(3), 1);
      const changed = await ReminderScheduler.reconcile(abilityContext(), [e]);
      expect(changed).assertTrue();
      expect(e.calendarEventId > 0).assertTrue();
      expect(mock.calendar.events.size).assertEqual(1);
    });
  });
}
