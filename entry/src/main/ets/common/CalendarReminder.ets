/**
 * Calendar Kit 兜底提醒（双轨方案）
 * - 华为对 reminderAgentManager.publishReminder 启用了权限管控：未开通「后台代理提醒」
 *   开放能力权益的普通应用配额为 0，调用直接返回错误码 1700002，提醒不会发布。
 * - 本模块在代理提醒受管控时，用系统日历日程作为兜底：以「记得那天」独立日历账户
 *   写入带 reminderTime 的日程，到达设定时刻由系统日历发布通知。
 * - 全部为本地日程，不涉及网络与个人信息；用户可在系统日历中整体删除本账户。
 */
import { calendarManager } from '@kit.CalendarKit';
import { abilityAccessCtrl, common, Permissions } from '@kit.AbilityKit';
import {
  CountdownEvent, effectiveDate, leadDaysOf,
  normalizeRemindHour, normalizeRemindMinute
} from '../model/CountdownEvent';

export const CALENDAR_ACCOUNT_NAME = 'DaysMatterReminder';
export const CALENDAR_DISPLAY_NAME = '记得那天';
/** 华为官方：未通过代理提醒管控的应用，publishReminder 返回 1700002（配额视为 0） */
export const AGENT_REMINDER_RESTRICTED_CODE = 1700002;

/** 是否为代理提醒系统管控错误码 */
export function isAgentReminderRestricted(code: number): boolean {
  return code === AGENT_REMINDER_RESTRICTED_CODE;
}

/**
 * 计算提醒触发时刻（纯函数，便于单测）：
 * - 目标日取 effectiveDate（农历按当年换算结果）
 * - leadDaysOf(item) 支持 0/1/3/7/14/30 天提前量（旧 remindMode=2 推导为 1 天）
 * - 时分取事件自定义值，缺省/越界回落 09:00
 */
export function reminderTriggerTime(item: CountdownEvent, now: Date = new Date()): Date | undefined {
  if (item.remindMode <= 0) {
    return undefined;
  }
  const parts = effectiveDate(item).split('-');
  if (parts.length !== 3) {
    return undefined;
  }
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) {
    return undefined;
  }
  const date = new Date(y, m - 1, d);
  const lead = leadDaysOf(item);
  if (lead > 0) {
    date.setDate(date.getDate() - lead);
  }
  date.setHours(normalizeRemindHour(item.remindHour), normalizeRemindMinute(item.remindMinute), 0, 0);
  if (date.getTime() <= now.getTime()) {
    return undefined;
  }
  return date;
}

/**
 * 组装日历日程（纯函数，便于单测）：
 * 非全天日程，startTime 即触发时刻，reminderTime=[0] 表示准点提醒，
 * 从而支持任意自定义 HH:mm，而不是全天日程固定的上午 9 点。
 */
export function buildCalendarEvent(item: CountdownEvent, trigger: Date): calendarManager.Event {
  const event: calendarManager.Event = {
    type: calendarManager.EventType.NORMAL,
    title: item.name,
    startTime: trigger.getTime(),
    endTime: trigger.getTime() + 60 * 1000,
    isAllDay: false,
    reminderTime: [0],
    description: '记得那天 · 系统日历提醒'
  };
  return event;
}

export class CalendarReminder {
  /** 请求日历读写授权（已授权时系统直接返回，不重复弹窗） */
  static async ensurePermission(context: common.UIAbilityContext): Promise<boolean> {
    try {
      const at = abilityAccessCtrl.createAtManager();
      const perms: Permissions[] = [
        'ohos.permission.READ_CALENDAR',
        'ohos.permission.WRITE_CALENDAR'
      ];
      const res = await at.requestPermissionsFromUser(context, perms);
      for (let i = 0; i < res.authResults.length; i++) {
        if (res.authResults[i] !== 0) {
          return false;
        }
      }
      return res.authResults.length === perms.length;
    } catch (err) {
      return false;
    }
  }

  /** 获取或创建本应用专属日历账户，并开启日程提醒 */
  static async ensureCalendar(context: common.UIAbilityContext): Promise<calendarManager.Calendar | undefined> {
    try {
      const mgr = calendarManager.getCalendarManager(context);
      const account: calendarManager.CalendarAccount = {
        name: CALENDAR_ACCOUNT_NAME,
        type: calendarManager.CalendarType.LOCAL,
        displayName: CALENDAR_DISPLAY_NAME
      };
      let cal: calendarManager.Calendar | undefined = undefined;
      try {
        cal = await mgr.getCalendar(account);
      } catch (err) {
        cal = undefined;
      }
      if (cal === undefined) {
        cal = await mgr.createCalendar(account);
      }
      await cal.setConfig({ enableReminder: true, color: '#2B6CB0' });
      return cal;
    } catch (err) {
      return undefined;
    }
  }

  /** 写入或更新事件对应的日历日程，返回日程 id（0=未安排） */
  static async upsert(context: common.UIAbilityContext, item: CountdownEvent): Promise<number> {
    const trigger = reminderTriggerTime(item);
    if (trigger === undefined) {
      return 0;
    }
    const granted = await CalendarReminder.ensurePermission(context);
    if (!granted) {
      return 0;
    }
    const cal = await CalendarReminder.ensureCalendar(context);
    if (cal === undefined) {
      return 0;
    }
    const event = buildCalendarEvent(item, trigger);
    try {
      if (item.calendarEventId > 0) {
        event.id = item.calendarEventId;
        await cal.updateEvent(event);
        return item.calendarEventId;
      }
      return await cal.addEvent(event);
    } catch (err) {
      // 日程可能已被用户在系统日历手动删除，尝试重建
      try {
        if (item.calendarEventId > 0) {
          await cal.deleteEvent(item.calendarEventId);
        }
        event.id = undefined;
        return await cal.addEvent(event);
      } catch (err2) {
        return 0;
      }
    }
  }

  /** 删除事件对应的日历日程 */
  static async remove(context: common.UIAbilityContext, eventId: number): Promise<void> {
    if (eventId <= 0) {
      return;
    }
    try {
      const granted = await CalendarReminder.ensurePermission(context);
      if (!granted) {
        return;
      }
      const cal = await CalendarReminder.ensureCalendar(context);
      if (cal !== undefined) {
        await cal.deleteEvent(eventId);
      }
    } catch (err) {
      // 日程可能已被系统清理，忽略
    }
  }
}
