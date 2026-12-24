/**
 * 本地提醒通知调度
 * - 使用 reminderAgentManager 日历提醒（系统级定时，应用被杀也能触发）
 * - 提醒时间可在编辑面板自定义（默认 09:00），存于事件的 remindHour/remindMinute
 * - 公历每年重复的事件通过 repeatMonths/repeatDays 每年循环
 * - 农历每年重复的事件：公历日期每年不同，不能设固定 repeat，改为每次启动/回前台时
 *   调用 reconcile() 按 effectiveDate 重排到"下一次"公历日期（根治跨年提醒日漂移）
 * - 一次性事件过期后忽略：触发时间已过则不安排，reconcile 时清理残留提醒
 * - 全部为本地通知，不涉及任何网络与个人信息
 * - 双轨：代理提醒受华为管控（错误码 1700002）时，自动降级到 CalendarReminder 日历日程
 */
import { reminderAgentManager } from '@kit.BackgroundTasksKit';
import { notificationManager } from '@kit.NotificationKit';
import { common } from '@kit.AbilityKit';
import type { BusinessError } from '@kit.BasicServicesKit';
import {
  CountdownEvent, effectiveDate, daysToEvent, leadDaysOf, remindLeadText,
  normalizeRemindHour, normalizeRemindMinute
} from '../model/CountdownEvent';
import { CalendarReminder, isAgentReminderRestricted } from './CalendarReminder';

export class ReminderScheduler {
  /** 最近一次 publishReminder 的系统错误码，0=无错误（用于识别系统管控 1700002） */
  static lastErrorCode: number = 0;

  /** 代理提醒是否因系统管控不可用（未开通「后台代理提醒」开放能力权益） */
  static isRestrictedBySystem(): boolean {
    return isAgentReminderRestricted(ReminderScheduler.lastErrorCode);
  }
  /**
   * 事件当前是否"已过期"（一次性事件且目标日已过；每年重复事件永不过期）
   * 抽成独立函数便于单测与策略复用。
   */
  static isExpired(item: CountdownEvent): boolean {
    if (item.repeatYearly) {
      return false;
    }
    return daysToEvent(item) < 0;
  }

  /**
   * 请求通知授权（系统弹窗，仅首次）。返回当前是否已授权。
   */
  static async ensureNotificationEnabled(context: common.UIAbilityContext): Promise<boolean> {
    try {
      const enabled = await notificationManager.isNotificationEnabled();
      if (enabled) {
        return true;
      }
      await notificationManager.requestEnableNotification(context);
      return await notificationManager.isNotificationEnabled();
    } catch (err) {
      // 用户拒绝授权或环境不支持：提醒功能静默降级
      return false;
    }
  }

  /**
   * 为事件安排提醒，返回系统分配的 reminderId（0 = 未安排）
   * 策略：
   * - 不提醒模式 / 过期一次性事件 / 无授权 / 非法日期 → 返回 0，不安排
   * - 公历每年重复 → 用 repeatMonths/repeatDays 按公历月日循环（月日固定，安全）
   * - 农历每年重复 → 不设 repeat（公历日每年变，固定 repeat 会漂移），由 reconcile 每年重排
   */
  static async scheduleFor(context: common.UIAbilityContext, item: CountdownEvent): Promise<number> {
    if (item.remindMode === 0) {
      return 0;
    }
    if (ReminderScheduler.isExpired(item)) {
      // 过期的一次性事件：忽略，不再安排提醒
      return 0;
    }
    const granted = await ReminderScheduler.ensureNotificationEnabled(context);
    if (!granted) {
      return 0;
    }

    const parts = effectiveDate(item).split('-');
    if (parts.length !== 3) {
      return 0;
    }
    let ty = Number(parts[0]);
    let tm = Number(parts[1]);
    let td = Number(parts[2]);
    if (Number.isNaN(ty) || Number.isNaN(tm) || Number.isNaN(td)) {
      return 0;
    }
    // 多档提前提醒（v1.5.0）：0/1/3/7/14/30 天，旧 remindMode=2 推导为 1 天
    const lead = leadDaysOf(item);
    if (lead > 0) {
      const base = new Date(ty, tm - 1, td);
      base.setDate(base.getDate() - lead);
      ty = base.getFullYear();
      tm = base.getMonth() + 1;
      td = base.getDate();
    }

    // 提醒时间取事件自定义值，缺省/越界回落 09:00（兼容旧数据与异常存储）
    const rh = normalizeRemindHour(item.remindHour);
    const rm = normalizeRemindMinute(item.remindMinute);
    const now = new Date();
    const trigger = new Date(ty, tm - 1, td, rh, rm);
    if (trigger.getTime() <= now.getTime()) {
      // 触发时间已过：一次性事件不再安排；重复事件由下方 repeat（公历）或 reconcile（农历）接管
      if (!item.repeatYearly) {
        return 0;
      }
    }

    const request: reminderAgentManager.ReminderRequestCalendar = {
      reminderType: reminderAgentManager.ReminderType.REMINDER_TYPE_CALENDAR,
      dateTime: {
        year: ty,
        month: tm,
        day: td,
        hour: rh,
        minute: rm
      },
      title: `${item.name}`,
      content: lead === 1
        ? `明天就是「${item.name}」了，记得那天`
        : (lead > 0
          ? `${remindLeadText(lead)}就是「${item.name}」，记得那天`
          : `「${item.name}」，记得那天`)
    };
    // 仅公历每年重复使用系统年度 repeat。农历生日每年公历日不同，固定 repeat 会导致
    // 第二年起在错误日期提醒，因此农历重复不设 repeat，改由 reconcile 按年重排。
    const isLunarRepeating = item.calendarType === 1 && item.repeatYearly;
    if (item.repeatYearly && !isLunarRepeating) {
      request.repeatMonths = [tm];
      request.repeatDays = [td];
    }
    try {
      const id = await reminderAgentManager.publishReminder(request);
      ReminderScheduler.lastErrorCode = 0;
      return id;
    } catch (err) {
      const e: BusinessError = err as BusinessError;
      ReminderScheduler.lastErrorCode = typeof e.code === 'number' ? e.code : -1;
      return 0;
    }
  }

  /**
   * 安排提醒（代理提醒优先，受管控时自动降级到日历日程）。
   * 返回 >0 表示已安排成功（代理提醒 id 或日历日程 id），0=未安排。
   * 会写回 item.reminderId / item.calendarEventId 供持久化与取消使用。
   */
  static async scheduleWithFallback(context: common.UIAbilityContext, item: CountdownEvent): Promise<number> {
    const rid = await ReminderScheduler.scheduleFor(context, item);
    if (rid > 0) {
      // 权益已开通：清理历史上降级写入的日历日程，避免重复提醒
      if (item.calendarEventId > 0) {
        await CalendarReminder.remove(context, item.calendarEventId);
        item.calendarEventId = 0;
      }
      item.reminderId = rid;
      return rid;
    }
    if (!ReminderScheduler.isRestrictedBySystem()) {
      // 非管控原因（过期、未授权、非法日期）：不走日历兜底
      return 0;
    }
    const eid = await CalendarReminder.upsert(context, item);
    if (eid > 0) {
      item.calendarEventId = eid;
      item.reminderId = 0;
      return eid;
    }
    return 0;
  }

  /**
   * 取消已安排的提醒（id <= 0 表示没有安排过，直接跳过）
   */
  static async cancel(reminderId: number): Promise<void> {
    if (reminderId <= 0) {
      return;
    }
    try {
      await reminderAgentManager.cancelReminder(reminderId);
    } catch (err) {
      // 提醒可能已被系统清理，忽略
    }
  }

  /** 同时取消代理提醒与日历兜底日程 */
  static async cancelAll(context: common.UIAbilityContext, item: CountdownEvent): Promise<void> {
    await ReminderScheduler.cancel(item.reminderId);
    item.reminderId = 0;
    if (item.calendarEventId > 0) {
      await CalendarReminder.remove(context, item.calendarEventId);
      item.calendarEventId = 0;
    }
  }

  /**
   * 对账重排：应用启动/回前台时调用，修正所有提醒安排。
   * - 过期的一次性事件：取消残留提醒并清零 id（过期即忽略）
   * - 农历每年重复：先取消旧提醒，再按最新 effectiveDate 安排到"下一次"公历日
   *   （这是根治农历生日跨年提醒日期漂移的关键步骤）
   * - 其余事件：若尚未安排则补排；已安排且未过期则保持不动
   * - 代理提醒受管控时统一降级到 CalendarReminder 日历日程
   * 返回是否有事件的提醒 id 发生变化（调用方据此决定是否持久化）。
   */
  static async reconcile(context: common.UIAbilityContext, events: CountdownEvent[]): Promise<boolean> {
    let changed = false;
    for (const item of events) {
      // 不提醒模式：清掉可能残留的提醒
      if (item.remindMode === 0) {
        if (item.reminderId > 0 || item.calendarEventId > 0) {
          await ReminderScheduler.cancelAll(context, item);
          changed = true;
        }
        continue;
      }

      // 过期一次性事件：忽略并清理
      if (ReminderScheduler.isExpired(item)) {
        if (item.reminderId > 0 || item.calendarEventId > 0) {
          await ReminderScheduler.cancelAll(context, item);
          changed = true;
        }
        continue;
      }

      // 农历每年重复：无系统 repeat 兜底，每次对账都按"下一次"重排，避免日期漂移
      if (item.calendarType === 1 && item.repeatYearly) {
        await ReminderScheduler.cancelAll(context, item);
        const id = await ReminderScheduler.scheduleWithFallback(context, item);
        if (id > 0) {
          changed = true;
        }
        continue;
      }

      // 公历重复 / 一次性未过期：已有有效提醒则保持，未安排则补排
      if (item.reminderId <= 0 && item.calendarEventId <= 0) {
        const id = await ReminderScheduler.scheduleWithFallback(context, item);
        if (id > 0) {
          changed = true;
        }
      }
    }
    return changed;
  }
}
