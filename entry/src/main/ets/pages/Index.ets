import {
  CountdownEvent,
  ChecklistItem,
  formatDate,
  effectiveDate,
  daysToEvent,
  elapsedDays,
  milestoneProgress,
  unitBreakdown,
  optionOf,
  CategoryOption,
  CUSTOM_CATEGORY_LIMIT,
  CUSTOM_CATEGORY_NAME_MAX,
  parseCustomCategories,
  newCustomCategory,
  mergeCategories,
  remindTimeText,
  normalizeRemindHour,
  normalizeRemindMinute,
  REMIND_LEAD_OPTIONS,
  RemindLeadOption,
  normalizeRemindLeadDays,
  remindLeadText,
  leadDaysOf,
  normalizeTags,
  RELATION_MILESTONE_DAYS
} from '../model/CountdownEvent';
import {
  HistoryEvent,
  historyForDate,
  historyTitle,
  historyYearText,
  mdOfDate,
  integratedToday,
  TodayItem
} from '../model/HistoryToday';
import {
  filterAndSort,
  summaryText as buildSummaryText,
  dateLine as buildDateLine,
  computeStats,
  EventStats,
  doneCount,
  checklistLabel,
  lastMilestoneText as buildLastMilestoneText,
  nextMilestoneText as buildNextMilestoneText,
  showMilestones as hasMilestones,
  badgeColor as pickBadgeColor,
  todayMemories as pickTodayMemories,
  groupEvents as buildGroups,
  groupModeText,
  EventGroup
} from '../model/EventQuery';
import { DateSelection, stepSelection, calcDateRange } from '../model/DateStepper';
import {
  lunarMonthText,
  lunarDayText,
  lunarBirthdayInYear,
  lunarSelectionToSolar,
  lunarSelectionFromSolar,
  stepLunarSelection,
  LunarSelection,
  LEAP_POLICY_OPTIONS,
  LeapPolicyOption,
  leapPolicyText,
  lunarBirthdayInYearWithPolicy,
  lunarLeapPreview,
  LeapPreviewItem
} from '../model/LunarCalendar';
import { EventStore } from '../common/EventStore';
import {
  PIN_LENGTH,
  PIN_LOCK_SECONDS,
  MAX_PIN_ATTEMPTS,
  isValidPin,
  normalizePin,
  remainingAttempts,
  lockoutUntil,
  lockSecondsLeft
} from '../common/PinLock';
import { DataBackup } from '../common/DataBackup';
import { CardSync } from '../common/CardSync';
import { ReminderScheduler } from '../common/ReminderScheduler';
import { CalendarReminder } from '../common/CalendarReminder';
import { DayTemplate, DAY_TEMPLATES, templateTargetDate } from '../common/FestivalTemplates';
import { common } from '@kit.AbilityKit';
import { componentSnapshot } from '@kit.ArkUI';
import { image } from '@kit.ImageKit';
import { photoAccessHelper } from '@kit.MediaLibraryKit';
import { fileIo, fileUri } from '@kit.CoreFileKit';

interface StepCellParam {
  label: string;
  value: number;
}

interface LunarCellParam {
  display: string;
  label: string;
}

interface ChipParam {
  key: string;
  label: string;
  emoji: string;
}

interface CalcParam {
  dateA: string;
  dateB: string;
  days: string;
}

@Entry
@Component
struct Index {
  @State events: CountdownEvent[] = [];
  @State filter: string = 'all';
  @State keyword: string = '';
  @State showSearch: boolean = false;
  @State sortBy: string = 'date';
  @State showPanel: boolean = false;
  @State editingId: string = '';
  @State formName: string = '';
  @State formNote: string = '';
  @State formCategory: string = 'birthday';
  @State formRepeat: boolean = false;
  @State formRemind: number = 0;
  @State formLeadDays: number = 0;       // v1.5.0：提前提醒天数 0/1/3/7/14/30
  // v1.4.0：自定义提醒时间（默认 09:00）
  @State formRemindHour: number = 9;
  @State formRemindMinute: number = 0;
  @State showStats: boolean = false;
  @State showPrivacy: boolean = false;
  @State showGuide: boolean = false;
  @State detailId: string = '';
  @State detailEv: CountdownEvent = new CountdownEvent();
  @State detailConfirmDelete: boolean = false;
  @State detailItems: ChecklistItem[] = [];
  @State newItemText: string = '';
  @State showSettings: boolean = false;
  @State showCalc: boolean = false;
  @State lockOn: boolean = false;
  // 开关的显示值：与真实存储状态分开，取消设置流程时能可靠回位
  @State lockSwitch: boolean = false;
  @State appLocked: boolean = false;
  @State unlockInput: string = '';
  @State unlockTip: string = '';
  // 隐私锁设置面板：pinMode = enable / change / disable
  // pinStage = 1 验证当前 PIN｜2 设置新 PIN｜3 再次输入确认
  @State showPinSheet: boolean = false;
  @State pinMode: string = 'enable';
  @State pinStage: number = 2;
  @State pinDraft: string = '';
  @State pinField: string = '';
  @State pinTip: string = '';
  @State pinFails: number = 0;
  @State pinLockUntil: number = 0;
  @State pinCountdown: number = 0;
  @State calcDateA: string = formatDate(new Date());
  @State calcDateB: string = formatDate(new Date());
  @State calcDays: string = '30';
  @State calcResult: string = '';
  @State backupMsg: string = '';
  // v1.3.5：自定义分类 + 历史上的今天
  @State customCats: CategoryOption[] = [];
  @State showHistory: boolean = false;
  @State showCatDialog: boolean = false;
  @State newCatName: string = '';
  @State catMsg: string = '';
  @State pickedDate: Date = new Date();
  @State selYear: number = new Date().getFullYear();
  @State selMonth: number = new Date().getMonth() + 1;
  @State selDay: number = new Date().getDate();
  // 农历（v1.3.6）：0=公历 1=农历；农历生日按"只过第一个常规月"换算
  @State formCalendar: number = 0;
  @State selLunarYear: number = new Date().getFullYear() - 30;
  @State selLunarMonth: number = 1;
  @State selLunarDay: number = 1;
  // v1.5.0：闰月策略、关联人、标签、分组与 PC 宽屏断点
  @State formLeapPolicy: string = 'normal-month';
  @State formRelation: string = '';
  @State formTags: string = '';
  @State groupBy: string = 'none';
  @StorageLink('dmWideLayout') wideLayout: boolean = false;
  private context: common.UIAbilityContext = getContext(this) as common.UIAbilityContext;
  private privacyUrl: string = 'https://tangcan.github.io/daysmatter-harmonyos/privacy';
  private pinTimer: number = -1;

  aboutToAppear(): void {
    // 合规要求：首次启动必须在用户同意隐私政策后才进入使用
    this.showPrivacy = !EventStore.isPrivacyAgreed(this.context);
    // 首次使用（已同意隐私但未看过导览）展示功能导览
    this.showGuide = !this.showPrivacy && !EventStore.isGuideSeen(this.context);
    // 隐私锁：启动即锁定（需输入 PIN 解锁）
    this.lockOn = EventStore.isLockEnabled(this.context);
    // 兜底：开启状态却没有任何凭证（缓存被清理等）时不能把用户锁在门外
    const hasCredential = EventStore.getLockHash(this.context).length > 0
      || EventStore.getLegacyPin(this.context).length > 0;
    if (this.lockOn && !hasCredential) {
      EventStore.disableLock(this.context);
      this.lockOn = false;
    }
    this.lockSwitch = this.lockOn;
    this.appLocked = this.lockOn;
    this.reload();
  }

  aboutToDisappear(): void {
    this.stopPinCountdown();
  }

  /**
   * 页面每次显示（含冷启动、从后台回前台）时对账提醒：
   * - 过期一次性事件清理残留提醒（过期即忽略）
   * - 农历每年重复事件按"下一次"公历日重排，避免跨年后仍在旧日期提醒
   * 用 loadSync 取数，避免依赖 reload 的异步时序；隐私未同意时不请求通知授权。
   */
  onPageShow(): void {
    void this.reconcileReminders();
  }

  async reconcileReminders(): Promise<void> {
    try {
      if (!EventStore.isPrivacyAgreed(this.context)) {
        return;
      }
      const list = EventStore.loadSync(this.context);
      const changed = await ReminderScheduler.reconcile(this.context, list);
      if (changed) {
        await EventStore.save(this.context, list);
        // 若当前正在展示同一批数据，同步引用，避免列表 🔔 状态滞后
        this.events = list.slice().sort((a: CountdownEvent, b: CountdownEvent) =>
          a.targetDate.localeCompare(b.targetDate));
      }
    } catch (err) {
      // 对账失败不影响主流程，静默降级
    }
  }

  async reload(): Promise<void> {
    const list = await EventStore.load(this.context);
    list.sort((a: CountdownEvent, b: CountdownEvent) => a.targetDate.localeCompare(b.targetDate));
    this.events = list;
    this.customCats = parseCustomCategories(EventStore.loadCustomCategories(this.context));
    // 兜底：应用每次打开时刷新桌面卡片（覆盖卡片先于数据添加等场景）
    await CardSync.updateAllCards(this.context, list);
  }

  /**
   * 预设 + 自建分类的完整选项（v1.3.5）
   */
  allCats(): CategoryOption[] {
    return mergeCategories(this.customCats);
  }

  /**
   * 某个分类下的事件数（统计页 / 删除校验共用）
   */
  catUsageCount(key: string): number {
    return this.events.filter((e: CountdownEvent) => e.category === key).length;
  }

  /**
   * 新建自定义分类：校验通过后立即持久化
   */
  addCustomCat(): void {
    const opt = newCustomCategory(this.newCatName, this.customCats);
    if (opt === undefined) {
      if (this.customCats.length >= CUSTOM_CATEGORY_LIMIT) {
        this.catMsg = `最多 ${CUSTOM_CATEGORY_LIMIT} 个自建分类`;
      } else if (this.newCatName.trim().length === 0) {
        this.catMsg = '请输入分类名称';
      } else if (this.newCatName.trim().length > CUSTOM_CATEGORY_NAME_MAX) {
        this.catMsg = `名称不超过 ${CUSTOM_CATEGORY_NAME_MAX} 个字`;
      } else {
        this.catMsg = '该名称已存在';
      }
      return;
    }
    const next = this.customCats.concat([opt]);
    this.customCats = next;
    EventStore.saveCustomCategories(this.context, JSON.stringify(next));
    this.newCatName = '';
    this.catMsg = '';
    this.formCategory = opt.key;
  }

  /**
   * 删除自定义分类：仍被事件使用时禁止删除
   */
  deleteCustomCat(key: string): void {
    if (this.catUsageCount(key) > 0) {
      this.catMsg = '有事件正在使用该分类，无法删除';
      return;
    }
    const next = this.customCats.filter((c: CategoryOption) => c.key !== key);
    this.customCats = next;
    EventStore.saveCustomCategories(this.context, JSON.stringify(next));
    this.catMsg = '';
    if (this.formCategory === key) {
      this.formCategory = 'other';
    }
  }

  agreePrivacy(): void {
    EventStore.setPrivacyAgreed(this.context, true);
    this.showPrivacy = false;
    // 首次使用展示功能导览，让用户一眼了解全部能力
    if (!EventStore.isGuideSeen(this.context)) {
      this.showGuide = true;
    }
  }

  refusePrivacy(): void {
    try {
      this.context.terminateSelf();
    } catch (err) {
      // Previewer 环境无法退出，忽略
    }
  }

  openPrivacyLink(): void {
    try {
      this.context.openLink(this.privacyUrl);
    } catch (err) {
      // Previewer 环境无法跳转，忽略
    }
  }

  /**
   * 过滤 + 排序后的展示列表（逻辑见 model/EventQuery）
   */
  visibleEvents(): CountdownEvent[] {
    return filterAndSort(this.events, this.filter, this.keyword, this.sortBy);
  }

  /** 分组视图（v1.5.0）：按分类/标签聚合已过滤排序的事件 */
  eventGroups(): EventGroup[] {
    return buildGroups(this.visibleEvents(), this.groupBy, this.customCats);
  }

  groupLabel(): string {
    return groupModeText(this.groupBy);
  }

  /** 闰月策略未来 20 年公历换算表（农历模式下展示） */
  leapPreviewItems(): LeapPreviewItem[] {
    if (this.formCalendar !== 1 || this.selLunarMonth < 1 || this.selLunarMonth > 12) {
      return [];
    }
    return lunarLeapPreview(this.selLunarMonth, this.selLunarDay, this.formLeapPolicy,
      false, new Date().getFullYear(), 20);
  }

  leapPolicyLabel(): string {
    return leapPolicyText(this.formLeapPolicy);
  }

  summaryText(): string {
    return buildSummaryText(this.events);
  }

  dateLine(item: CountdownEvent): string {
    return buildDateLine(item, this.customCats);
  }

  stats(): EventStats {
    return computeStats(this.events);
  }

  async saveEvent(): Promise<void> {
    const name = this.formName.trim();
    if (name.length === 0) {
      return;
    }
    // 农历：targetDate 存"出生年对应的公历日期"（供年龄/已过天数计算），
    // 同时记录农历月日，effectiveDate 每年按农历换算下一次公历日期。
    const dateStr = this.formCalendar === 1 ? this.resolveLunarTarget() : formatDate(this.pickedDate);
    // 双保险：不重复的农历日期必须今天或之后
    if (this.formCalendar === 1 && !this.formRepeat) {
      const now = new Date();
      const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      if (new Date(dateStr + 'T00:00:00').getTime() < today0) {
        this.getUIContext().getPromptAction().showToast({ message: '农历日期不能早于今天，或打开「每年重复」' });
        return;
      }
    }
    const editing = this.editingId.length > 0;
    let savedId = '';
    // 记下旧提醒 id（含日历兜底日程 id）：编辑时需要先取消旧提醒再重新安排
    let oldReminderId = 0;
    let oldCalendarEventId = 0;
    if (editing) {
      savedId = this.editingId;
      const prev = this.events.find((e: CountdownEvent) => e.id === this.editingId);
      oldReminderId = prev !== undefined ? prev.reminderId : 0;
      oldCalendarEventId = prev !== undefined ? prev.calendarEventId : 0;
    }

    if (editing) {
      this.events = this.events.map((e: CountdownEvent) => {
        if (e.id !== this.editingId) {
          return e;
        }
        const updated = CountdownEvent.fromJson(e);
        updated.name = name;
        updated.targetDate = dateStr;
        updated.category = this.formCategory;
        updated.note = this.formNote.trim();
        updated.repeatYearly = this.formRepeat;
        updated.remindMode = this.formRemind > 0 ? (this.formLeadDays > 0 ? 2 : 1) : 0;
        updated.remindLeadDays = normalizeRemindLeadDays(this.formLeadDays);
        updated.remindHour = normalizeRemindHour(this.formRemindHour);
        updated.remindMinute = normalizeRemindMinute(this.formRemindMinute);
        updated.lunarLeapPolicy = this.formLeapPolicy;
        updated.relationPerson = this.formRelation.trim().slice(0, 24);
        updated.tags = normalizeTags(this.formTags);
        updated.reminderId = 0;
        updated.calendarEventId = 0;
        this.applyCalendarFields(updated);
        return updated;
      });
    } else {
      const e = new CountdownEvent();
      e.id = Date.now().toString();
      e.name = name;
      e.targetDate = dateStr;
      e.category = this.formCategory;
      e.note = this.formNote.trim();
      e.repeatYearly = this.formRepeat;
      e.remindMode = this.formRemind > 0 ? (this.formLeadDays > 0 ? 2 : 1) : 0;
      e.remindLeadDays = normalizeRemindLeadDays(this.formLeadDays);
      e.remindHour = normalizeRemindHour(this.formRemindHour);
      e.remindMinute = normalizeRemindMinute(this.formRemindMinute);
      e.lunarLeapPolicy = this.formLeapPolicy;
      e.relationPerson = this.formRelation.trim().slice(0, 24);
      e.tags = normalizeTags(this.formTags);
      e.pinned = false;
      e.createdAt = Date.now();
      this.applyCalendarFields(e);
      savedId = e.id;
      this.events = this.events.concat(e);
    }
    this.closePanel();

    // 同步系统提醒：取消旧提醒（含日历日程）→ 按新模式重新安排（代理提醒优先，受管控降级日历）
    await ReminderScheduler.cancel(oldReminderId);
    await CalendarReminder.remove(this.context, oldCalendarEventId);
    const saved = this.events.find((e: CountdownEvent) => e.id === savedId);
    if (saved !== undefined && saved.remindMode > 0) {
      const id = await ReminderScheduler.scheduleWithFallback(this.context, saved);
      // 明确告知提醒排到了哪天几点；未排上时也给出提示，避免"静默降级"让用户误以为已设
      const timeLabel = remindTimeText(saved.remindHour, saved.remindMinute);
      const dayLabel = this.remindDateLabel(saved);
      this.getUIContext().getPromptAction().showToast({
        message: id > 0
          ? `已设 ${dayLabel} ${timeLabel} 提醒`
          : '提醒未生效：日期已过或日历/通知权限未授权'
      });
    }
    await EventStore.save(this.context, this.events);
    await CardSync.updateAllCards(this.context, this.events);
  }

  /** 打开系统 24 小时制时间选择器，选定后更新表单里的提醒时间 */
  private pickRemindTime(): void {
    TimePickerDialog.show({
      selected: new Date(2020, 0, 1, this.formRemindHour, this.formRemindMinute),
      useMilitaryTime: true,
      onAccept: (value: TimePickerResult) => {
        this.formRemindHour = normalizeRemindHour(value.hour);
        this.formRemindMinute = normalizeRemindMinute(value.minute);
      }
    });
  }

  /** 提醒实际触发日的中文文案（按提前天数回退），供保存提示使用 */
  private remindDateLabel(item: CountdownEvent): string {
    const parts = effectiveDate(item).split('-');
    if (parts.length !== 3) {
      return '目标日';
    }
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    const d = Number(parts[2]);
    const date = new Date(y, m - 1, d);
    const lead = leadDaysOf(item);
    if (lead > 0) {
      date.setDate(date.getDate() - lead);
    }
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  async deleteEvent(item: CountdownEvent): Promise<void> {
    this.events = this.events.filter((e: CountdownEvent) => e.id !== item.id);
    await ReminderScheduler.cancelAll(this.context, item);
    await EventStore.save(this.context, this.events);
    await CardSync.updateAllCards(this.context, this.events);
  }

  async togglePin(item: CountdownEvent): Promise<void> {
    this.events = this.events.map((e: CountdownEvent) => {
      if (e.id !== item.id) {
        return e;
      }
      const updated = CountdownEvent.fromJson(e);
      updated.pinned = !e.pinned;
      return updated;
    });
    await EventStore.save(this.context, this.events);
    await CardSync.updateAllCards(this.context, this.events);
  }

  openCreate(): void {
    this.editingId = '';
    this.formName = '';
    this.formNote = '';
    this.formCategory = 'birthday';
    this.formRepeat = false;
    this.formRemind = 0;
    this.formLeadDays = 0;
    this.formRemindHour = 9;
    this.formRemindMinute = 0;
    this.formLeapPolicy = 'normal-month';
    this.formRelation = '';
    this.formTags = '';
    this.formCalendar = 0;
    this.resetLunarSelToToday();
    this.pickedDate = new Date();
    this.syncStepper();
    this.showPanel = true;
  }

  openEdit(item: CountdownEvent): void {
    this.editingId = item.id;
    this.formName = item.name;
    this.formNote = item.note;
    this.formCategory = item.category;
    this.formRepeat = item.repeatYearly;
    this.formRemind = item.remindMode > 0 ? 1 : 0;
    this.formLeadDays = leadDaysOf(item);
    this.formRemindHour = normalizeRemindHour(item.remindHour);
    this.formRemindMinute = normalizeRemindMinute(item.remindMinute);
    this.formLeapPolicy = item.lunarLeapPolicy;
    this.formRelation = item.relationPerson;
    this.formTags = item.tags.join('，');
    this.formCalendar = item.calendarType === 1 ? 1 : 0;
    if (this.formCalendar === 1 && item.lunarMonth >= 1 && item.lunarDay >= 1) {
      const bornLunar = lunarSelectionFromSolar(Number(item.targetDate.substring(0, 4)),
        Number(item.targetDate.substring(5, 7)), Number(item.targetDate.substring(8, 10)));
      this.selLunarYear = bornLunar !== null ? bornLunar.year : new Date().getFullYear();
      this.selLunarMonth = item.lunarMonth;
      this.selLunarDay = item.lunarDay;
    } else {
      this.resetLunarSelToToday();
    }
    this.pickedDate = new Date(item.targetDate + 'T00:00:00');
    this.syncStepper();
    this.showPanel = true;
  }

  /** 农历选择复位到"今天"对应的农历月日（农历模式默认值，与已选公历一致） */
  resetLunarSelToToday(): void {
    const today = new Date();
    const sel = lunarSelectionFromSolar(today.getFullYear(), today.getMonth() + 1, today.getDate());
    if (sel !== null) {
      this.applyLunarSel(sel);
    } else {
      this.selLunarYear = today.getFullYear();
      this.selLunarMonth = 1;
      this.selLunarDay = 1;
    }
  }

  // ---------- 日子详情：清单 + 里程碑 + 分享图 ----------
  openDetail(item: CountdownEvent): void {
    this.detailId = item.id;
    this.detailEv = item;
    this.detailConfirmDelete = false;
    this.detailItems = item.items.map((it: ChecklistItem): ChecklistItem => {
      const c: ChecklistItem = { text: it.text, done: it.done };
      return c;
    });
    this.newItemText = '';
  }

  closeDetail(): void {
    this.detailId = '';
    this.detailConfirmDelete = false;
    this.detailItems = [];
    this.newItemText = '';
  }

  /** 详情页删除：先弹出二次确认，确认后删除并关闭详情 */
  async deleteFromDetail(): Promise<void> {
    const ev = this.detailEv;
    this.detailConfirmDelete = false;
    this.closeDetail();
    await this.deleteEvent(ev);
    this.getUIContext().getPromptAction().showToast({ message: '已删除「' + ev.name + '」' });
  }

  editFromDetail(): void {
    const ev = this.detailEv;
    if (ev.id.length > 0) {
      this.closeDetail();
      this.openEdit(ev);
    }
  }

  async persistDetailItems(): Promise<void> {
    const items: ChecklistItem[] = this.detailItems.map((it: ChecklistItem): ChecklistItem => {
      const c: ChecklistItem = { text: it.text, done: it.done };
      return c;
    });
    this.events = this.events.map((e: CountdownEvent) => {
      if (e.id !== this.detailId) {
        return e;
      }
      const updated = CountdownEvent.fromJson(e);
      updated.items = items;
      return updated;
    });
    await EventStore.save(this.context, this.events);
    await CardSync.updateAllCards(this.context, this.events);
  }

  toggleItem(index: number): void {
    this.detailItems = this.detailItems.map((it: ChecklistItem, i: number): ChecklistItem => {
      const c: ChecklistItem = { text: it.text, done: i === index ? !it.done : it.done };
      return c;
    });
    this.persistDetailItems();
  }

  removeItem(index: number): void {
    this.detailItems = this.detailItems.filter((_it: ChecklistItem, i: number) => i !== index);
    this.persistDetailItems();
  }

  addItem(): void {
    const text = this.newItemText.trim();
    if (text.length === 0) {
      return;
    }
    const c: ChecklistItem = { text: text, done: false };
    this.detailItems = this.detailItems.concat(c);
    this.newItemText = '';
    this.persistDetailItems();
  }

  itemsDone(): number {
    return doneCount(this.detailItems);
  }

  lastMilestoneText(): string {
    return buildLastMilestoneText(this.detailEv);
  }

  nextMilestoneText(): string {
    return buildNextMilestoneText(this.detailEv);
  }

  showMilestones(): boolean {
    return hasMilestones(this.detailEv);
  }

  // ---------- 分享卡片保存（SaveButton 安全控件内调用，免权限弹窗） ----------
  async saveShareImage(): Promise<void> {
    try {
      const pm: image.PixelMap = await componentSnapshot.get('shareCard');
      const helper: photoAccessHelper.PhotoAccessHelper = photoAccessHelper.getPhotoAccessHelper(this.context);
      const uri: string = await helper.createAsset(photoAccessHelper.PhotoType.IMAGE, 'png');
      const packer: image.ImagePacker = image.createImagePacker();
      const buf: ArrayBuffer = await packer.packToData(pm, { format: 'image/png', quality: 100 });
      const file = fileIo.openSync(uri, fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      fileIo.writeSync(file.fd, buf);
      fileIo.closeSync(file.fd);
      packer.release();
      this.getUIContext().getPromptAction().showToast({ message: '分享图已保存到相册' });
    } catch (err) {
      this.getUIContext().getPromptAction().showToast({ message: '保存失败，请重试' });
    }
  }

  // ---------- 设置：隐私锁 / 数据备份 / 日期计算器 ----------
  openSettings(): void {
    this.lockOn = EventStore.isLockEnabled(this.context);
    this.lockSwitch = this.lockOn;
    this.backupMsg = '';
    this.showSettings = true;
  }

  // ---------- 隐私锁 ----------
  /**
   * 打开 PIN 面板
   * @param mode enable=首次开启｜change=修改 PIN（需先验证原 PIN）｜disable=关闭（需先验证原 PIN）
   */
  openPinSheet(mode: string): void {
    this.pinMode = mode;
    // 开启流程没有旧 PIN，直接进入"设置新 PIN"；修改/关闭必须先验证身份
    this.pinStage = mode === 'enable' ? 2 : 1;
    this.pinDraft = '';
    this.pinField = '';
    this.pinFails = 0;
    this.pinLockUntil = 0;
    this.pinCountdown = 0;
    this.stopPinCountdown();
    this.pinTip = this.pinStage === 1 ? '请输入当前 PIN 以验证身份' : `设置一个 ${PIN_LENGTH} 位数字 PIN`;
    this.showPinSheet = true;
  }

  closePinSheet(): void {
    this.stopPinCountdown();
    this.showPinSheet = false;
    this.pinField = '';
    this.pinDraft = '';
    this.pinTip = '';
    // 开关显示以真实存储状态为准：中途取消时自动回位
    this.lockOn = EventStore.isLockEnabled(this.context);
    this.lockSwitch = this.lockOn;
  }

  startPinCountdown(): void {
    this.stopPinCountdown();
    this.pinCountdown = lockSecondsLeft(Date.now(), this.pinLockUntil);
    this.pinTimer = setInterval(() => {
      const left = lockSecondsLeft(Date.now(), this.pinLockUntil);
      this.pinCountdown = left;
      if (left <= 0) {
        this.stopPinCountdown();
        this.pinTip = '可以重新输入 PIN 了';
        this.unlockTip = '';
        return;
      }
      const tip = `错误次数过多，请 ${left} 秒后再试`;
      this.pinTip = tip;
      if (this.appLocked) {
        this.unlockTip = tip;
      }
    }, 1000);
  }

  stopPinCountdown(): void {
    if (this.pinTimer !== -1) {
      clearInterval(this.pinTimer);
      this.pinTimer = -1;
    }
  }

  /**
   * 提交 PIN：根据当前步骤执行"验证原 PIN / 记录新 PIN / 确认新 PIN"
   */
  submitPin(): void {
    const wait = lockSecondsLeft(Date.now(), this.pinLockUntil);
    if (wait > 0) {
      this.pinTip = `错误次数过多，请 ${wait} 秒后再试`;
      return;
    }
    const pin = this.pinField;
    if (!isValidPin(pin)) {
      this.pinTip = `请输入 ${PIN_LENGTH} 位数字`;
      return;
    }

    if (this.pinStage === 1) {
      const result = EventStore.verifyLockPin(this.context, pin);
      if (!result.ok) {
        this.registerPinFailure('PIN 不正确');
        return;
      }
      this.pinFails = 0;
      if (this.pinMode === 'disable') {
        this.applyDisableLock();
        return;
      }
      this.pinStage = 2;
      this.pinField = '';
      this.pinTip = `设置一个新的 ${PIN_LENGTH} 位数字 PIN`;
      return;
    }

    if (this.pinStage === 2) {
      this.pinDraft = pin;
      this.pinStage = 3;
      this.pinField = '';
      this.pinTip = '再次输入以确认';
      return;
    }

    if (pin !== this.pinDraft) {
      this.pinStage = 2;
      this.pinDraft = '';
      this.pinField = '';
      this.pinTip = '两次输入不一致，请重新设置';
      return;
    }
    this.applySetPin(pin);
  }

  registerPinFailure(prefix: string): void {
    this.pinFails++;
    const left = remainingAttempts(this.pinFails);
    this.pinField = '';
    if (left === 0) {
      // 达到上限：锁定 30 秒，防止被逐个数字穷举
      this.pinFails = 0;
      this.pinLockUntil = lockoutUntil(Date.now());
      this.pinTip = `错误次数过多，请 ${PIN_LOCK_SECONDS} 秒后再试`;
      this.startPinCountdown();
      return;
    }
    this.pinTip = `${prefix}，还可尝试 ${left} 次`;
  }

  async applySetPin(pin: string): Promise<void> {
    await EventStore.saveLockPin(this.context, pin);
    this.stopPinCountdown();
    this.lockOn = EventStore.isLockEnabled(this.context);
    this.lockSwitch = this.lockOn;
    this.showPinSheet = false;
    this.pinField = '';
    this.pinDraft = '';
    this.pinTip = '';
    this.getUIContext().getPromptAction().showToast({
      message: this.pinMode === 'change' ? 'PIN 已更新' : '隐私锁已开启'
    });
  }

  async applyDisableLock(): Promise<void> {
    await EventStore.disableLock(this.context);
    this.stopPinCountdown();
    this.lockOn = false;
    this.lockSwitch = false;
    this.showPinSheet = false;
    this.pinField = '';
    this.pinDraft = '';
    this.pinTip = '';
    this.getUIContext().getPromptAction().showToast({ message: '隐私锁已关闭' });
  }

  tryUnlock(): void {
    const wait = lockSecondsLeft(Date.now(), this.pinLockUntil);
    if (wait > 0) {
      this.unlockTip = `错误次数过多，请 ${wait} 秒后再试`;
      return;
    }
    const pin = normalizePin(this.unlockInput);
    if (!isValidPin(pin)) {
      this.unlockTip = `请输入 ${PIN_LENGTH} 位数字 PIN`;
      return;
    }
    const result = EventStore.verifyLockPin(this.context, pin);
    if (result.ok) {
      this.stopPinCountdown();
      this.appLocked = false;
      this.unlockInput = '';
      this.unlockTip = '';
      this.pinFails = 0;
      this.pinLockUntil = 0;
      return;
    }
    this.unlockInput = '';
    this.pinFails++;
    const left = remainingAttempts(this.pinFails);
    if (left === 0) {
      this.pinFails = 0;
      this.pinLockUntil = lockoutUntil(Date.now());
      this.unlockTip = `错误次数过多，请 ${PIN_LOCK_SECONDS} 秒后再试`;
      this.startPinCountdown();
      return;
    }
    this.unlockTip = `PIN 不正确，还可尝试 ${left} 次`;
  }

  async exportAll(): Promise<void> {
    try {
      this.backupMsg = await DataBackup.exportData(this.context, this.events);
    } catch (err) {
      this.backupMsg = '导出失败，请重试';
    }
  }

  async importAll(): Promise<void> {
    try {
      const msg = await DataBackup.importData(this.context);
      this.backupMsg = msg;
      if (msg.startsWith('导入完成')) {
        await this.reload();
        await this.rescheduleAll();
      }
    } catch (err) {
      this.backupMsg = '导入失败，请重试';
    }
  }

  async exportIcsAll(): Promise<void> {
    try {
      this.backupMsg = await DataBackup.exportIcs(this.context, this.events);
    } catch (err) {
      this.backupMsg = '导出 .ics 失败，请重试';
    }
  }

  async importIcsAll(): Promise<void> {
    try {
      const msg = await DataBackup.importIcs(this.context);
      this.backupMsg = msg;
      if (msg.startsWith('导入完成')) {
        await this.reload();
        await this.rescheduleAll();
      }
    } catch (err) {
      this.backupMsg = '导入 .ics 失败，请重试';
    }
  }

  /** 批量导入后按新数据重排全部提醒（代理提醒优先，受管控降级日历） */
  private async rescheduleAll(): Promise<void> {
    for (const e of this.events) {
      if (e.remindMode > 0) {
        await ReminderScheduler.cancelAll(this.context, e);
        await ReminderScheduler.scheduleWithFallback(this.context, e);
      }
    }
    await EventStore.save(this.context, this.events);
    await CardSync.updateAllCards(this.context, this.events);
  }

  runCalc(): void {
    this.calcResult = calcDateRange(this.calcDateA, this.calcDateB, this.calcDays);
  }

  // ---------- 事件照片背景（系统照片选择器，无需权限） ----------
  async pickBackground(): Promise<void> {
    try {
      const opt = new photoAccessHelper.PhotoSelectOptions();
      opt.MIMEType = photoAccessHelper.PhotoViewMIMETypes.IMAGE_TYPE;
      opt.maxSelectNumber = 1;
      const pv = new photoAccessHelper.PhotoViewPicker();
      const result = await pv.select(opt);
      if (result.photoUris.length === 0) {
        return;
      }
      const destPath = `${this.context.filesDir}/bg_${this.detailId}_${Date.now()}.jpg`;
      const src = fileIo.openSync(result.photoUris[0], fileIo.OpenMode.READ_ONLY);
      const dest = fileIo.openSync(destPath, fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC);
      fileIo.copyFile(src.fd, dest.fd);
      fileIo.closeSync(src.fd);
      fileIo.closeSync(dest.fd);
      await this.saveBackground(destPath);
      this.getUIContext().getPromptAction().showToast({ message: '背景照片已设置' });
    } catch (err) {
      this.getUIContext().getPromptAction().showToast({ message: '设置失败，请重试' });
    }
  }

  async removeBackground(): Promise<void> {
    if (this.detailEv.background.length > 0) {
      try {
        fileIo.unlinkSync(this.detailEv.background);
      } catch (err) {
        // 文件可能已不存在，忽略
      }
    }
    await this.saveBackground('');
    this.getUIContext().getPromptAction().showToast({ message: '已移除背景照片' });
  }

  async saveBackground(path: string): Promise<void> {
    this.events = this.events.map((e: CountdownEvent) => {
      if (e.id !== this.detailId) {
        return e;
      }
      const updated = CountdownEvent.fromJson(e);
      updated.background = path;
      return updated;
    });
    const updatedEv = this.events.find((e: CountdownEvent) => e.id === this.detailId);
    if (updatedEv !== undefined) {
      this.detailEv = updatedEv;
    }
    await EventStore.save(this.context, this.events);
    await CardSync.updateAllCards(this.context, this.events);
  }

  // ---------- 那年今天 ----------
  todayMemories(): CountdownEvent[] {
    return pickTodayMemories(this.events, new Date());
  }

  /**
   * 应用模板：填充名称/分类/重复开关/日期（场景模板保留用户已选日期）
   */
  applyTemplate(t: DayTemplate): void {
    this.formName = t.name;
    this.formCategory = t.category;
    this.formRepeat = t.repeatYearly;
    // 农历节日模板：切到农历模式，记录农历月日，让之后每年按农历自动换算
    if (t.lunarMonth !== undefined && t.lunarDay !== undefined && t.lunarMonth > 0) {
      this.formCalendar = 1;
      this.selLunarMonth = t.lunarMonth;
      this.selLunarDay = t.lunarDay;
      const ds = templateTargetDate(t);
      if (ds.length > 0) {
        this.pickedDate = new Date(ds + 'T00:00:00');
        this.syncStepper();
        const sel = lunarSelectionFromSolar(this.pickedDate.getFullYear(),
          this.pickedDate.getMonth() + 1, this.pickedDate.getDate());
        this.selLunarYear = sel !== null ? sel.year : new Date().getFullYear();
      } else {
        this.selLunarYear = new Date().getFullYear();
      }
      this.formRepeat = true;
      return;
    }
    // 公历 / 场景模板
    this.formCalendar = 0;
    const ds = templateTargetDate(t);
    if (ds.length > 0) {
      this.pickedDate = new Date(ds + 'T00:00:00');
      this.syncStepper();
    }
  }

  closePanel(): void {
    this.showPanel = false;
    this.editingId = '';
    this.formName = '';
    this.formNote = '';
  }

  badgeColor(days: number): string {
    return pickBadgeColor(days);
  }

  syncStepper(): void {
    this.selYear = this.pickedDate.getFullYear();
    this.selMonth = this.pickedDate.getMonth() + 1;
    this.selDay = this.pickedDate.getDate();
  }

  stepDate(label: string, delta: number): void {
    const cur: DateSelection = { year: this.selYear, month: this.selMonth, day: this.selDay };
    const next = stepSelection(cur, label, delta, this.formRepeat, new Date());
    if (next === undefined) {
      return;
    }
    this.selYear = next.year;
    this.selMonth = next.month;
    this.selDay = next.day;
    this.pickedDate = new Date(next.year, next.month - 1, next.day);
  }

  // ---------- 农历选择（v1.3.6） ----------
  /** 当前农历选择三元组 */
  lunarSel(): LunarSelection {
    const sel: LunarSelection = {
      year: this.selLunarYear,
      month: this.selLunarMonth,
      day: this.selLunarDay
    };
    return sel;
  }

  applyLunarSel(sel: LunarSelection): void {
    this.selLunarYear = sel.year;
    this.selLunarMonth = sel.month;
    this.selLunarDay = sel.day;
  }

  /**
   * 农历步进：越界、或（非每年重复时）换算后早于今天的操作直接忽略，
   * 与公历步进器保持同一套约束，避免选出无效日期。
   */
  stepLunar(label: string, delta: number): void {
    const next = stepLunarSelection(this.lunarSel(), label, delta, this.formRepeat, new Date());
    if (next === undefined) {
      return;
    }
    this.applyLunarSel(next);
  }

  /** 当前农历选择的文案，如「农历八月十五」 */
  lunarSelLabel(): string {
    return `农历${lunarMonthText(this.selLunarMonth)}月${lunarDayText(this.selLunarDay)}`;
  }

  /** 预览：该农历选择对应的公历日期；每年重复时再给出「下次」日期 */
  lunarPreview(): string {
    const ds = lunarSelectionToSolar(this.lunarSel());
    if (ds.length === 0) {
      return '日期无效';
    }
    if (!this.formRepeat) {
      return `对应公历 ${ds}`;
    }
    const today = new Date();
    const today0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    let next = lunarBirthdayInYear(this.selLunarMonth, this.selLunarDay, today.getFullYear());
    if (next.length === 0 || new Date(next + 'T00:00:00').getTime() < today0) {
      next = lunarBirthdayInYear(this.selLunarMonth, this.selLunarDay, today.getFullYear() + 1);
    }
    return next.length > 0 ? `对应公历 ${ds} · 下次 ${next}` : `对应公历 ${ds}`;
  }

  /**
   * 切换公历/农历：以"当前已选的这一天"为准做双向换算，
   * 切换前后是同一天，不会跳变。
   */
  switchCalendar(type: number): void {
    if (type === this.formCalendar) {
      return;
    }
    if (type === 1) {
      // 公历 → 农历：取当前公历日期对应的农历月日
      const sel = lunarSelectionFromSolar(this.selYear, this.selMonth, this.selDay);
      if (sel !== null) {
        this.applyLunarSel(sel);
      }
      // 农历生日/纪念日需要"每年"语义，否则无法选出生年
      if (!this.formRepeat) {
        this.formRepeat = true;
      }
    } else {
      // 农历 → 公历：把农历选择换算回公历，保持同一天
      const ds = lunarSelectionToSolar(this.lunarSel());
      if (ds.length > 0) {
        this.pickedDate = new Date(ds + 'T00:00:00');
        this.syncStepper();
      }
    }
    this.formCalendar = type;
  }

  /** 保存时把农历选择换算成公历 targetDate（越界时退回当前公历选择） */
  resolveLunarTarget(): string {
    const ds = lunarSelectionToSolar(this.lunarSel());
    return ds.length > 0 ? ds : formatDate(this.pickedDate);
  }

  /** 把表单里的历法选择写入事件对象：农历事件记录农历月日，公历事件清零 */
  applyCalendarFields(e: CountdownEvent): void {
    if (this.formCalendar === 1) {
      e.calendarType = 1;
      e.lunarMonth = this.selLunarMonth;
      e.lunarDay = this.selLunarDay;
      e.lunarIsLeap = false;
    } else {
      e.calendarType = 0;
      e.lunarMonth = 0;
      e.lunarDay = 0;
      e.lunarIsLeap = false;
    }
  }

  build() {
    Stack({ alignContent: this.wideLayout ? Alignment.Bottom : Alignment.BottomEnd }) {
      Column() {
        // ---------- 顶部标题 + 工具条 ----------
        Row() {
          Column({ space: 2 }) {
            Text('记得那天')
              .fontSize(26)
              .fontWeight(FontWeight.Bold)
              .fontColor('#1F2328')
            Text(this.summaryText())
              .fontSize(12)
              .fontColor('#666666')
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Text('历史')
            .fontSize(13)
            .fontColor('#2B6CB0')
            .padding({ left: 8, right: 8, top: 6, bottom: 6 })
            .onClick(() => {
              this.showHistory = true;
            })
          Text('设置')
            .fontSize(13)
            .fontColor('#2B6CB0')
            .padding({ left: 8, right: 4, top: 6, bottom: 6 })
            .onClick(() => {
              this.openSettings();
            })
          Text('统计')
            .fontSize(13)
            .fontColor('#2B6CB0')
            .padding({ left: 8, right: 8, top: 6, bottom: 6 })
            .onClick(() => {
              this.showStats = true;
            })
          Text(this.showSearch ? '取消' : '搜索')
            .fontSize(13)
            .fontColor('#2B6CB0')
            .padding({ left: 8, right: 8, top: 6, bottom: 6 })
            .onClick(() => {
              this.showSearch = !this.showSearch;
              if (!this.showSearch) {
                this.keyword = '';
              }
            })
          Text(this.sortBy === 'date' ? '按日期' : '按添加')
            .fontSize(13)
            .fontColor('#2B6CB0')
            .padding({ left: 8, right: 4, top: 6, bottom: 6 })
            .onClick(() => {
              this.sortBy = this.sortBy === 'date' ? 'created' : 'date';
            })
          Text(this.groupLabel())
            .fontSize(13)
            .fontColor('#2B6CB0')
            .padding({ left: 8, right: 4, top: 6, bottom: 6 })
            .onClick(() => {
              if (this.groupBy === 'none') {
                this.groupBy = 'category';
              } else if (this.groupBy === 'category') {
                this.groupBy = 'tag';
              } else {
                this.groupBy = 'none';
              }
            })
        }
        .width('100%')
        .padding({ left: 20, right: 12, top: 16, bottom: 4 })

        if (this.showSearch) {
          TextInput({ placeholder: '搜索名称/备注/标签/关联人', text: this.keyword })
            .height(40)
            .placeholderColor('#666666')
            .placeholderFont({ size: 14 })
            .fontColor('#1F2328')
            .backgroundColor('#FFFFFF')
            .borderRadius(10)
            .padding({ left: 12, right: 12 })
            .margin({ left: 16, right: 16, top: 6 })
            .onChange((value: string) => {
              this.keyword = value;
            })
        }

        // ---------- 分类筛选 ----------
        Scroll() {
          Row({ space: 8 }) {
            this.CategoryChip({ key: 'all', label: '全部', emoji: '📋' })
            ForEach(this.allCats(), (c: CategoryOption) => {
              this.CategoryChip({ key: c.key, label: c.label, emoji: c.emoji })
            }, (c: CategoryOption) => c.key)
          }
          .padding({ left: 16, right: 16 })
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .width('100%')
        .height(46)
        .align(Alignment.Start)

        // ---------- 删除入口提示（v1.4.1）----------
        if (this.events.length > 0) {
          Text('💡 左滑卡片可置顶/删除，点卡片查看详情并删除')
            .fontSize(11)
            .fontColor('#8A8F98')
            .padding({ left: 16, right: 16, bottom: 2 })
            .width('100%')
        }

        // ---------- 列表 ----------
        if (this.visibleEvents().length === 0 && !this.showPanel) {
          Column({ space: 10 }) {
            Text(this.events.length === 0 ? '📅' : '🔍').fontSize(52)
            Text(this.events.length === 0 ? '还没有任何倒数日' : '没有符合条件的日子')
              .fontSize(16)
              .fontColor('#444444')
            Text(this.events.length === 0 ? '点击右下角 + 添加第一个重要日子' : '试试换个分类或关键词')
              .fontSize(13)
              .fontColor('#666666')
            if (this.events.length === 0) {
              Column({ space: 6 }) {
                Text('✅ 准备清单    🏅 里程碑    🖼️ 分享卡片')
                  .fontSize(12)
                  .fontColor('#2B6CB0')
                Text('🔔 到点提醒    🧧 节日模板    🧮 日期计算器')
                  .fontSize(12)
                  .fontColor('#2B6CB0')
                Text('📅 历史今天    🏷️ 自定义分类    📊 桌面卡片')
                  .fontSize(12)
                  .fontColor('#2B6CB0')
              }
              .margin({ top: 8 })
            }
          }
          .width('100%')
          .layoutWeight(1)
          .justifyContent(FlexAlign.Center)
        } else if (this.groupBy === 'none') {
          List({ space: 10 }) {
            ForEach(this.visibleEvents(), (item: CountdownEvent) => {
              ListItem() {
                this.EventCard(item)
              }
              .swipeAction({ start: this.PinButton(item), end: this.DeleteButton(item) })
            }, (item: CountdownEvent) => `${item.id}-${item.pinned}-${item.targetDate}-${item.name}-${item.category}-${item.items.length}`)
          }
          .layoutWeight(1)
          .width('100%')
          .padding({ left: 16, right: 16, bottom: 8 })
        } else {
          Scroll() {
            Column({ space: 14 }) {
              ForEach(this.eventGroups(), (g: EventGroup) => {
                Column({ space: 6 }) {
                  Row() {
                    Text(g.label)
                      .fontSize(13)
                      .fontWeight(FontWeight.Medium)
                      .fontColor('#1F2328')
                    Blank()
                    Text(`${g.events.length} 个`)
                      .fontSize(11)
                      .fontColor('#8A8F98')
                  }
                  .width('100%')
                  ForEach(g.events, (item: CountdownEvent) => {
                    this.EventCard(item)
                  }, (item: CountdownEvent) => `${g.key}-${item.id}`)
                }
                .width('100%')
              }, (g: EventGroup) => g.key)
            }
            .padding({ left: 16, right: 16, top: 4, bottom: 8 })
          }
          .layoutWeight(1)
          .width('100%')
        }

        Row() {
          Text('关于与隐私声明')
            .fontSize(12)
            .fontColor('#666666')
            .onClick(() => {
              this.openPrivacyLink();
            })
        }
        .width('100%')
        .justifyContent(FlexAlign.Center)
        .padding({ top: 6, bottom: 10 })
      }
      .width(this.wideLayout ? '72%' : '100%')
      .height('100%')
      .backgroundColor('#F5F6F8')

      Button('+')
        .width(56)
        .height(56)
        .fontSize(28)
        .type(ButtonType.Circle)
        .backgroundColor('#2B6CB0')
        .margin(20)
        .onClick(() => {
          this.openCreate();
        })

      // ---------- 添加 / 编辑面板 ----------
      if (this.showPanel) {
        this.EditPanel()
      }

      // ---------- 数据概览 ----------
      if (this.showStats) {
        this.StatsDialog()
      }

      // ---------- 日子详情（清单 / 里程碑 / 分享图） ----------
      if (this.detailId.length > 0) {
        this.DetailDialog()
      }

      // ---------- 首次启动隐私弹窗 ----------
      if (this.showPrivacy) {
        this.PrivacyDialog()
      }

      // ---------- 首次使用功能导览 ----------
      if (this.showGuide) {
        this.GuideDialog()
      }

      // ---------- 隐私锁（最顶层，锁定时遮挡全部内容） ----------
      if (this.appLocked) {
        this.LockDialog()
      }

      // ---------- 设置 ----------
      if (this.showSettings) {
        this.SettingsDialog()
      }

      // ---------- 隐私锁设置（PIN 设置/修改/关闭） ----------
      if (this.showPinSheet) {
        this.PinSheet()
      }

      // ---------- 日期计算器 ----------
      if (this.showCalc) {
        this.CalcDialog()
      }

      // ---------- 历史上的今天（v1.3.5） ----------
      if (this.showHistory) {
        this.HistoryDialog()
      }

      // ---------- 自定义分类管理（v1.3.5） ----------
      if (this.showCatDialog) {
        this.CatDialog()
      }
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  CategoryChip($$: ChipParam) {
    Row({ space: 4 }) {
      Text($$.emoji).fontSize(13)
      Text($$.label)
        .fontSize(13)
        .fontColor(this.filter === $$.key ? '#FFFFFF' : '#333333')
    }
    .padding({ left: 12, right: 12, top: 7, bottom: 7 })
    .borderRadius(16)
    .backgroundColor(this.filter === $$.key ? '#2B6CB0' : '#FFFFFF')
    .onClick(() => {
      this.filter = $$.key;
    })
  }

  @Builder
  StepCell($$: StepCellParam) {
    Column({ space: 4 }) {
      Button('▲')
        .width(64)
        .height(30)
        .fontSize(14)
        .type(ButtonType.Normal)
        .borderRadius(8)
        .backgroundColor('#E8EAED')
        .fontColor('#222222')
        .onClick(() => {
          this.stepDate($$.label, 1);
        })
      Text(`${$$.value} ${$$.label}`)
        .fontSize(17)
        .fontWeight(FontWeight.Medium)
        .fontColor('#1F2328')
        .backgroundColor('#F1F3F5')
        .borderRadius(8)
        .padding({ left: 10, right: 10, top: 6, bottom: 6 })
        .minFontSize(13)
        .maxFontSize(17)
      Button('▼')
        .width(64)
        .height(30)
        .fontSize(14)
        .type(ButtonType.Normal)
        .borderRadius(8)
        .backgroundColor('#E8EAED')
        .fontColor('#222222')
        .onClick(() => {
          this.stepDate($$.label, -1);
        })
    }
  }

  @Builder
  DateStepper() {
    Row({ space: 10 }) {
      this.StepCell({ label: '年', value: this.selYear })
      this.StepCell({ label: '月', value: this.selMonth })
      this.StepCell({ label: '日', value: this.selDay })
    }
    .width('100%')
    .justifyContent(FlexAlign.Center)
  }

  @Builder
  LunarStepCell($$: LunarCellParam) {
    Column({ space: 4 }) {
      Button('▲')
        .width(64)
        .height(30)
        .fontSize(14)
        .type(ButtonType.Normal)
        .borderRadius(8)
        .backgroundColor('#E8EAED')
        .fontColor('#222222')
        .onClick(() => {
          this.stepLunar($$.label, 1);
        })
      Text($$.display)
        .fontSize(16)
        .fontWeight(FontWeight.Medium)
        .fontColor('#1F2328')
        .backgroundColor('#F1F3F5')
        .borderRadius(8)
        .padding({ left: 10, right: 10, top: 6, bottom: 6 })
        .minFontSize(12)
        .maxFontSize(16)
      Button('▼')
        .width(64)
        .height(30)
        .fontSize(14)
        .type(ButtonType.Normal)
        .borderRadius(8)
        .backgroundColor('#E8EAED')
        .fontColor('#222222')
        .onClick(() => {
          this.stepLunar($$.label, -1);
        })
    }
  }

  @Builder
  LunarStepper() {
    Column({ space: 6 }) {
      Row({ space: 10 }) {
        this.LunarStepCell({ display: `${this.selLunarYear} 年`, label: '年' })
        this.LunarStepCell({ display: `${lunarMonthText(this.selLunarMonth)}月`, label: '月' })
        this.LunarStepCell({ display: lunarDayText(this.selLunarDay), label: '日' })
      }
      .width('100%')
      .justifyContent(FlexAlign.Center)
      Text(`${this.lunarSelLabel()} · ${this.lunarPreview()}`)
        .fontSize(12)
        .fontColor('#2B6CB0')
        .maxLines(1)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
      Text(this.formRepeat ? '年份为出生/起始年，月日每年沿用' : '不重复的农历日期不能早于今天')
        .fontSize(11)
        .fontColor('#8A8F98')
    }
    .width('100%')
    .alignItems(HorizontalAlign.Center)
  }

  @Builder
  EditPanel() {
    Stack({ alignContent: this.wideLayout ? Alignment.Bottom : Alignment.Bottom }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#66000000')
        .onClick(() => {
        })

      Column({ space: 12 }) {
        Row() {
          Text(this.editingId.length > 0 ? '编辑日子' : '添加日子')
            .fontSize(17)
            .fontWeight(FontWeight.Bold)
            .fontColor('#1F2328')
          Blank()
          Text('关闭')
            .fontSize(14)
            .fontColor('#666666')
            .padding(4)
            .onClick(() => {
              this.closePanel();
            })
        }
        .width('100%')

        // ---------- 模板快加 ----------
        Scroll() {
          Row({ space: 8 }) {
            ForEach(DAY_TEMPLATES, (t: DayTemplate) => {
              Row({ space: 4 }) {
                Text(t.emoji).fontSize(13)
                Text(t.name)
                  .fontSize(13)
                  .fontColor('#333333')
              }
              .padding({ left: 10, right: 10, top: 6, bottom: 6 })
              .borderRadius(14)
              .backgroundColor('#F1F3F5')
              .onClick(() => {
                this.applyTemplate(t);
              })
            }, (t: DayTemplate) => t.key)
          }
          .padding({ left: 2, right: 2 })
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .width('100%')
        .height(36)
        .align(Alignment.Start)

        Scroll() {
          Column({ space: 12 }) {
            TextInput({ placeholder: '事件名称，如：妈妈的生日', text: this.formName })
              .height(44)
              .placeholderColor('#666666')
              .placeholderFont({ size: 15 })
              .fontColor('#1F2328')
              .backgroundColor('#F1F3F5')
              .borderRadius(10)
              .padding({ left: 12, right: 12 })
              .onChange((value: string) => {
                this.formName = value;
              })

            Row() {
              Text('分类')
                .fontSize(13)
                .fontColor('#666666')
                .width(48)
              Flex({ wrap: FlexWrap.Wrap }) {
                ForEach(this.allCats(), (c: CategoryOption) => {
                  Text(`${c.emoji} ${c.label}`)
                    .fontSize(12)
                    .fontColor(this.formCategory === c.key ? '#FFFFFF' : '#333333')
                    .backgroundColor(this.formCategory === c.key ? '#2B6CB0' : '#F1F3F5')
                    .padding({ left: 10, right: 10, top: 6, bottom: 6 })
                    .borderRadius(14)
                    .margin({ right: 8, bottom: 6 })
                    .onClick(() => {
                      this.formCategory = c.key;
                    })
                }, (c: CategoryOption) => c.key)
                if (this.customCats.length < CUSTOM_CATEGORY_LIMIT) {
                  Text('＋ 新分类')
                    .fontSize(12)
                    .fontColor('#2B6CB0')
                    .backgroundColor('#E6F0FA')
                    .padding({ left: 10, right: 10, top: 6, bottom: 6 })
                    .borderRadius(14)
                    .margin({ right: 8, bottom: 6 })
                    .onClick(() => {
                      this.newCatName = '';
                      this.catMsg = '';
                      this.showCatDialog = true;
                    })
                }
              }
              .layoutWeight(1)
            }
            .width('100%')
            .alignItems(VerticalAlign.Top)

            // 公历 / 农历 切换
            Row() {
              Text('历法')
                .fontSize(13)
                .fontColor('#666666')
                .width(48)
              Row({ space: 8 }) {
                Text('公历')
                  .fontSize(12)
                  .fontColor(this.formCalendar === 0 ? '#FFFFFF' : '#333333')
                  .backgroundColor(this.formCalendar === 0 ? '#2B6CB0' : '#F1F3F5')
                  .padding({ left: 12, right: 12, top: 6, bottom: 6 })
                  .borderRadius(14)
                  .onClick(() => {
                    this.switchCalendar(0);
                  })
                Text('农历')
                  .fontSize(12)
                  .fontColor(this.formCalendar === 1 ? '#FFFFFF' : '#333333')
                  .backgroundColor(this.formCalendar === 1 ? '#2B6CB0' : '#F1F3F5')
                  .padding({ left: 12, right: 12, top: 6, bottom: 6 })
                  .borderRadius(14)
                  .onClick(() => {
                    this.switchCalendar(1);
                  })
              }
              .layoutWeight(1)
            }
            .width('100%')

            if (this.formCalendar === 1) {
              this.LunarStepper()
            } else {
              this.DateStepper()
            }

            TextInput({ placeholder: '备注（可选），如：记得买蛋糕', text: this.formNote })
              .height(44)
              .placeholderColor('#666666')
              .placeholderFont({ size: 15 })
              .fontColor('#1F2328')
              .backgroundColor('#F1F3F5')
              .borderRadius(10)
              .padding({ left: 12, right: 12 })
              .onChange((value: string) => {
                this.formNote = value;
              })

            // 闰月策略与未来 20 年换算表（v1.5.0，仅农历模式显示）
            if (this.formCalendar === 1) {
              Column({ space: 6 }) {
                Row() {
                  Text('闰月策略')
                    .fontSize(13)
                    .fontColor('#666666')
                    .width(64)
                  Flex({ wrap: FlexWrap.Wrap }) {
                    ForEach(LEAP_POLICY_OPTIONS, (o: LeapPolicyOption) => {
                      Text(o.label)
                        .fontSize(12)
                        .fontColor(o.key === this.formLeapPolicy ? '#FFFFFF' : '#333333')
                        .backgroundColor(o.key === this.formLeapPolicy ? '#2B6CB0' : '#F1F3F5')
                        .padding({ left: 8, right: 8, top: 5, bottom: 5 })
                        .borderRadius(12)
                        .margin({ right: 6, bottom: 4 })
                        .onClick(() => {
                          this.formLeapPolicy = o.key;
                        })
                    }, (o: LeapPolicyOption) => o.key)
                  }
                  .layoutWeight(1)
                }
                .width('100%')
                Text(`未来 20 年（${this.leapPolicyLabel()}）共 ${this.leapPreviewItems().length} 次`)
                  .fontSize(11)
                  .fontColor('#8A8F98')
                Scroll() {
                  Row({ space: 6 }) {
                    ForEach(this.leapPreviewItems(), (p: LeapPreviewItem) => {
                      Text(`${p.year} · ${p.solar.substring(5)}${p.leapYear ? ' 闰' : ''}`)
                        .fontSize(11)
                        .fontColor('#2B6CB0')
                        .backgroundColor('#E6F0FA')
                        .padding({ left: 8, right: 8, top: 4, bottom: 4 })
                        .borderRadius(10)
                    }, (p: LeapPreviewItem) => p.year.toString())
                  }
                }
                .scrollable(ScrollDirection.Horizontal)
                .scrollBar(BarState.Off)
                .width('100%')
                .height(32)
              }
              .width('100%')
              .alignItems(HorizontalAlign.Start)
            }

            // 关联人与标签（v1.5.0）
            TextInput({ placeholder: '关联人（可选），如：妈妈 / 小明，自动派生里程碑', text: this.formRelation })
              .height(44)
              .placeholderColor('#666666')
              .placeholderFont({ size: 14 })
              .fontColor('#1F2328')
              .backgroundColor('#F1F3F5')
              .borderRadius(10)
              .padding({ left: 12, right: 12 })
              .onChange((value: string) => {
                this.formRelation = value;
              })

            TextInput({ placeholder: '标签（可选），多个用逗号分隔，如：家人，旅行', text: this.formTags })
              .height(44)
              .placeholderColor('#666666')
              .placeholderFont({ size: 14 })
              .fontColor('#1F2328')
              .backgroundColor('#F1F3F5')
              .borderRadius(10)
              .padding({ left: 12, right: 12 })
              .onChange((value: string) => {
                this.formTags = value;
              })
          }
          .width('100%')
        }
        .constraintSize({ maxHeight: 360 })
        .scrollBar(BarState.Off)
        .width('100%')

        // ---------- 固定区：每年重复 / 提醒（不随历法切换或滚动被挤出可视区） ----------
        Row() {
          Column({ space: 2 }) {
            Text('每年重复')
              .fontSize(14)
              .fontColor('#1F2328')
            Text('生日、纪念日过完自动滚到明年')
              .fontSize(11)
              .fontColor('#666666')
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Toggle({ type: ToggleType.Switch, isOn: this.formRepeat })
            .selectedColor('#2B6CB0')
            .onChange((isOn: boolean) => {
              this.formRepeat = isOn;
            })
        }
        .width('100%')

        Column({ space: 8 }) {
          Row() {
            Column({ space: 2 }) {
              Text('提醒')
                .fontSize(14)
                .fontColor('#1F2328')
              Text('系统本地通知，可自定义送达时间')
                .fontSize(11)
                .fontColor('#666666')
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)

            Toggle({ type: ToggleType.Switch, isOn: this.formRemind > 0 })
              .selectedColor('#2B6CB0')
              .onChange((isOn: boolean) => {
                this.formRemind = isOn ? 1 : 0;
              })
          }
          .width('100%')

          // 提前提醒档位（v1.5.0）与自定义时间：仅开启提醒时显示
          if (this.formRemind > 0) {
            Scroll() {
              Row({ space: 6 }) {
                ForEach(REMIND_LEAD_OPTIONS, (o: RemindLeadOption) => {
                  Text(o.label)
                    .fontSize(12)
                    .fontColor(this.formLeadDays === o.days ? '#FFFFFF' : '#333333')
                    .backgroundColor(this.formLeadDays === o.days ? '#2B6CB0' : '#F1F3F5')
                    .padding({ left: 9, right: 9, top: 5, bottom: 5 })
                    .borderRadius(12)
                    .onClick(() => {
                      this.formLeadDays = o.days;
                    })
                }, (o: RemindLeadOption) => o.days.toString())
              }
            }
            .scrollable(ScrollDirection.Horizontal)
            .scrollBar(BarState.Off)
            .width('100%')
            .align(Alignment.Start)

            Row() {
              Text('提醒时间')
                .fontSize(13)
                .fontColor('#666666')
                .layoutWeight(1)
              Row({ space: 6 }) {
                Text(remindTimeText(this.formRemindHour, this.formRemindMinute))
                  .fontSize(15)
                  .fontWeight(FontWeight.Medium)
                  .fontColor('#2B6CB0')
                Text('修改')
                  .fontSize(12)
                  .fontColor('#FFFFFF')
                  .backgroundColor('#2B6CB0')
                  .padding({ left: 10, right: 10, top: 4, bottom: 4 })
                  .borderRadius(10)
              }
            }
            .width('100%')
            .onClick(() => {
              this.pickRemindTime();
            })
          }
        }
        .width('100%')

        Button(this.editingId.length > 0 ? '保存修改' : '保存倒数日')
          .width('100%')
          .height(44)
          .backgroundColor('#2B6CB0')
          .enabled(this.formName.trim().length > 0)
          .opacity(this.formName.trim().length > 0 ? 1 : 0.45)
          .onClick(() => {
            this.saveEvent();
          })
      }
      .width(this.wideLayout ? '68%' : '100%')
      .padding({ left: 16, right: 16, top: 16, bottom: 24 })
      .backgroundColor(Color.White)
      .borderRadius({ topLeft: 18, topRight: 18 })
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  PrivacyLine(text: string) {
    Row({ space: 6 }) {
      Text('·')
        .fontSize(14)
        .fontColor('#444444')
      Text(text)
        .fontSize(13)
        .fontColor('#444444')
        .layoutWeight(1)
    }
    .width('100%')
    .alignItems(VerticalAlign.Top)
  }

  @Builder
  StatsRow(label: string, value: number, accent: string) {
    Row() {
      Text(label)
        .fontSize(13)
        .fontColor('#444444')
      Blank()
      Text(`${value}`)
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor(accent)
    }
    .width('100%')
  }

  @Builder
  StatsDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          this.showStats = false;
        })

      Column({ space: 12 }) {
        Text('数据概览')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')

        if (this.events.length === 0) {
          Text('还没有记录，先添加一个重要日子吧')
            .fontSize(13)
            .fontColor('#666666')
        } else {
          Column({ space: 10 }) {
            this.StatsRow('进行中（含今天）', this.stats().ongoing, '#185FA5')
            this.StatsRow('30 天内到来', this.stats().within30, '#8F5A00')
            this.StatsRow('已过期', this.stats().overdue, '#666666')
            this.StatsRow('已开启提醒', this.stats().withReminder, '#2B6CB0')
          }
          .width('100%')
          .padding(12)
          .backgroundColor('#F5F6F8')
          .borderRadius(10)

          Divider().color('#E8EAED')

          Column({ space: 8 }) {
            ForEach(this.allCats(), (c: CategoryOption) => {
              Row({ space: 6 }) {
                Text(c.emoji).fontSize(13)
                Text(c.label)
                  .fontSize(13)
                  .fontColor('#444444')
                Blank()
                Text(`${this.catUsageCount(c.key)} 个`)
                  .fontSize(13)
                  .fontColor('#666666')
              }
              .width('100%')
            }, (c: CategoryOption) => c.key)
          }
          .width('100%')
          .alignItems(HorizontalAlign.Start)
        }

        // 那年今天：过去的这一天发生过什么
        if (this.todayMemories().length > 0) {
          Divider().color('#E8EAED')

          Column({ space: 6 }) {
            Text('那年今天')
              .fontSize(14)
              .fontWeight(FontWeight.Medium)
              .fontColor('#1F2328')
            ForEach(this.todayMemories(), (e: CountdownEvent) => {
              Row({ space: 6 }) {
                Text(optionOf(e.category, this.customCats).emoji).fontSize(13)
                Text(e.name)
                  .fontSize(13)
                  .fontColor('#444444')
                  .layoutWeight(1)
                  .maxLines(1)
                  .textOverflow({ overflow: TextOverflow.Ellipsis })
                Text(`${elapsedDays(e)} 天前`)
                  .fontSize(12)
                  .fontColor('#8F5A00')
              }
              .width('100%')
            }, (e: CountdownEvent) => e.id)
          }
          .width('100%')
          .alignItems(HorizontalAlign.Start)
        }

        Button('关闭')
          .width('100%')
          .height(40)
          .backgroundColor('#E8EAED')
          .fontColor('#333333')
          .onClick(() => {
            this.showStats = false;
          })
      }
      .width('88%')
      .padding(20)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  /**
   * 历史上的今天（v1.3.5）：内置事件库按今天日期展示
   */
  todayHistory(): HistoryEvent[] {
    return historyForDate(mdOfDate(new Date()));
  }

  /**
   * 整合时间轴：我的那天 + 历史上的今天（v1.3.5）
   */
  todayTimeline(): TodayItem[] {
    return integratedToday(this.events, mdOfDate(new Date()), this.customCats);
  }

  /**
   * 点击「我的」条目跳转事件详情
   */
  openTimelineDetail(refId: string): void {
    const found = this.events.find((e: CountdownEvent) => e.id === refId);
    if (found !== undefined) {
      this.showHistory = false;
      this.openDetail(found);
    }
  }

  @Builder
  HistoryDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          this.showHistory = false;
        })

      Column({ space: 12 }) {
        Text(`历史上的今天 · ${historyTitle(new Date())}`)
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')
        Text('你的记忆与人类历史，在同一天交汇')
          .fontSize(12)
          .fontColor('#666666')

        Scroll() {
          Column({ space: 8 }) {
            ForEach(this.todayTimeline(), (t: TodayItem) => {
              Row({ space: 10 }) {
                Text(historyYearText(t.year))
                  .fontSize(13)
                  .fontWeight(FontWeight.Medium)
                  .fontColor('#2B6CB0')
                  .width(72)
                if (t.kind === 0) {
                  Column({ space: 3 }) {
                    Row({ space: 6 }) {
                      Text('我的')
                        .fontSize(10)
                        .fontColor('#185FA5')
                        .backgroundColor('#FFFFFF')
                        .border({ width: 0.5, color: '#185FA5' })
                        .borderRadius(4)
                        .padding({ left: 5, right: 5, top: 1, bottom: 1 })
                      Text(t.title)
                        .fontSize(13)
                        .fontWeight(FontWeight.Medium)
                        .fontColor('#1F2328')
                        .maxLines(1)
                        .textOverflow({ overflow: TextOverflow.Ellipsis })
                    }
                    Text(t.sub)
                      .fontSize(11)
                      .fontColor('#666666')
                      .maxLines(1)
                      .textOverflow({ overflow: TextOverflow.Ellipsis })
                  }
                  .alignItems(HorizontalAlign.Start)
                  .layoutWeight(1)
                  .backgroundColor('#E6F0FA')
                  .borderRadius(10)
                  .border({ width: 0.5, color: '#2B6CB0' })
                  .padding({ left: 10, right: 10, top: 8, bottom: 8 })
                  .onClick(() => {
                    this.openTimelineDetail(t.refId);
                  })
                } else {
                  Text(t.title)
                    .fontSize(13)
                    .fontColor('#444444')
                    .layoutWeight(1)
                    .backgroundColor('#F5F6F8')
                    .borderRadius(10)
                    .padding({ left: 10, right: 10, top: 8, bottom: 8 })
                }
              }
              .width('100%')
              .alignItems(VerticalAlign.Top)
            }, (t: TodayItem) => `${t.kind}-${t.refId}-${t.year}-${t.title}`)
          }
          .width('100%')
        }
        .scrollBar(BarState.Off)
        .align(Alignment.TopStart)
        .constraintSize({ maxHeight: 340 })

        if (this.todayTimeline().length === 0) {
          Text('这一天还没有故事。添加过去的日子后，这里会浮现你的回忆')
            .fontSize(13)
            .fontColor('#666666')
        }

        Button('关闭')
          .width('100%')
          .height(40)
          .backgroundColor('#E8EAED')
          .fontColor('#333333')
          .onClick(() => {
            this.showHistory = false;
          })
      }
      .width('88%')
      .padding(20)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  /**
   * 自定义分类管理（v1.3.5）：新建 / 删除自建分类
   */
  @Builder
  CatDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          this.showCatDialog = false;
        })

      Column({ space: 12 }) {
        Text('自定义分类')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')

        TextInput({ placeholder: `分类名称（${CUSTOM_CATEGORY_NAME_MAX} 字以内）`, text: this.newCatName })
          .height(42)
          .placeholderColor('#666666')
          .fontColor('#1F2328')
          .backgroundColor('#F1F3F5')
          .borderRadius(10)
          .padding({ left: 12, right: 12 })
          .onChange((value: string) => {
            this.newCatName = value;
          })

        if (this.catMsg.length > 0) {
          Text(this.catMsg)
            .fontSize(12)
            .fontColor('#C0392B')
        }

        if (this.customCats.length > 0) {
          Column({ space: 6 }) {
            ForEach(this.customCats, (c: CategoryOption) => {
              Row({ space: 6 }) {
                Text(`${c.emoji} ${c.label}`)
                  .fontSize(13)
                  .fontColor('#444444')
                  .layoutWeight(1)
                Text('✕')
                  .fontSize(14)
                  .fontColor('#C0392B')
                  .padding(6)
                  .onClick(() => {
                    this.deleteCustomCat(c.key);
                  })
              }
              .width('100%')
            }, (c: CategoryOption) => c.key)
          }
          .width('100%')
          .alignItems(HorizontalAlign.Start)
        } else {
          Text('还没有自建分类。创建后可在筛选和添加事件时使用')
            .fontSize(12)
            .fontColor('#666666')
        }

        Row({ space: 10 }) {
          Button('取消')
            .layoutWeight(1)
            .height(40)
            .backgroundColor('#E8EAED')
            .fontColor('#333333')
            .onClick(() => {
              this.showCatDialog = false;
            })
          Button('保存')
            .layoutWeight(1)
            .height(40)
            .backgroundColor('#2B6CB0')
            .fontColor(Color.White)
            .onClick(() => {
              this.addCustomCat();
            })
        }
        .width('100%')
      }
      .width('88%')
      .padding(20)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  pinTitle(): string {
    if (this.pinMode === 'disable') {
      return '关闭隐私锁';
    }
    if (this.pinMode === 'change') {
      return this.pinStage === 1 ? '验证当前 PIN' : '修改 PIN';
    }
    return this.pinStage === 3 ? '确认 PIN' : '开启隐私锁';
  }

  pinSubtitle(): string {
    if (this.pinMode === 'disable') {
      return '关闭后启动应用不再要求输入 PIN，已设置的 PIN 将被清除';
    }
    if (this.pinMode === 'change' && this.pinStage === 1) {
      return '修改前需验证当前 PIN，避免被他人直接改掉';
    }
    return `设置 ${PIN_LENGTH} 位数字，仅在本机以加盐摘要保存，遗忘后无法找回`;
  }

  @Builder
  PinSheet() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          this.closePinSheet();
        })

      Column({ space: 12 }) {
        Text(this.pinTitle())
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')
          .width('100%')

        Text(this.pinSubtitle())
          .fontSize(12)
          .fontColor('#666666')
          .width('100%')

        TextInput({ placeholder: '输入 4 位数字', text: this.pinField })
          .type(InputType.Password)
          .showPasswordIcon(false)
          .maxLength(PIN_LENGTH)
          .inputFilter('[0-9]')
          .textAlign(TextAlign.Center)
          .letterSpacing(10)
          .height(46)
          .width('100%')
          .fontColor('#1F2328')
          .backgroundColor('#F1F3F5')
          .borderRadius(10)
          .padding({ left: 12, right: 12 })
          .onChange((value: string) => {
            this.pinField = normalizePin(value);
          })
          .onSubmit(() => {
            this.submitPin();
          })

        if (this.pinTip.length > 0) {
          Text(this.pinTip)
            .fontSize(12)
            .fontColor(this.pinCountdown > 0 ? '#A32D2D' : '#8F5A00')
            .width('100%')
        }

        Button(this.pinCountdown > 0 ? `${this.pinCountdown} 秒后可重试`
          : (this.pinStage === 3 ? '确认' : '下一步'))
          .width('100%')
          .height(44)
          .backgroundColor(this.pinCountdown > 0 ? '#B8C2CC' : '#2B6CB0')
          .enabled(this.pinCountdown === 0)
          .onClick(() => {
            this.submitPin();
          })

        Button('取消')
          .width('100%')
          .height(38)
          .backgroundColor('#E8EAED')
          .fontColor('#333333')
          .onClick(() => {
            this.closePinSheet();
          })
      }
      .width('84%')
      .padding(20)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  SettingsDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          this.showSettings = false;
        })

      Column({ space: 12 }) {
        Text('设置')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')

        // 隐私锁
        Row() {
          Column({ space: 2 }) {
            Text('隐私锁')
              .fontSize(14)
              .fontColor('#1F2328')
            Text(`启动需输入 ${PIN_LENGTH} 位数字 PIN，仅在本机以加盐摘要保存`)
              .fontSize(11)
              .fontColor('#666666')
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Toggle({ type: ToggleType.Switch, isOn: this.lockSwitch })
            .selectedColor('#2B6CB0')
            .onChange((isOn: boolean) => {
              this.lockSwitch = isOn;
              if (isOn === this.lockOn) {
                return;
              }
              // 开启需先设置 PIN、关闭需先验证原 PIN，成功后才真正写入状态
              this.openPinSheet(isOn ? 'enable' : 'disable');
            })
        }
        .width('100%')

        if (this.lockOn) {
          Row({ space: 8 }) {
            Text(`连续输错 ${MAX_PIN_ATTEMPTS} 次将锁定 ${PIN_LOCK_SECONDS} 秒；设置中修改 PIN 需先验证原 PIN`)
              .fontSize(11)
              .fontColor('#666666')
              .layoutWeight(1)
            Button('修改 PIN')
              .height(30)
              .padding({ left: 12, right: 12 })
              .fontSize(12)
              .backgroundColor('#E8EAED')
              .fontColor('#2B6CB0')
              .onClick(() => {
                this.openPinSheet('change');
              })
          }
          .width('100%')
        }

        Divider().color('#E8EAED')

        // 数据备份
        Row({ space: 10 }) {
          Button('导出数据')
            .layoutWeight(1)
            .height(40)
            .backgroundColor('#2B6CB0')
            .onClick(() => {
              this.exportAll();
            })
          Button('导入数据')
            .layoutWeight(1)
            .height(40)
            .backgroundColor('#E8EAED')
            .fontColor('#333333')
            .onClick(() => {
              this.importAll();
            })
        }
        .width('100%')

        // 系统日历互通（v1.5.0）
        Row({ space: 10 }) {
          Button('导出 .ics')
            .layoutWeight(1)
            .height(40)
            .backgroundColor('#E6F0FA')
            .fontColor('#2B6CB0')
            .onClick(() => {
              this.exportIcsAll();
            })
          Button('导入 .ics / .vcs')
            .layoutWeight(1)
            .height(40)
            .backgroundColor('#E6F0FA')
            .fontColor('#2B6CB0')
            .onClick(() => {
              this.importIcsAll();
            })
        }
        .width('100%')

        if (this.backupMsg.length > 0) {
          Text(this.backupMsg)
            .fontSize(12)
            .fontColor('#2B6CB0')
        }

        Text('备份文件保存在你自己选择的位置，全程不上传任何服务器')
          .fontSize(11)
          .fontColor('#999999')

        Divider().color('#E8EAED')

        // 日期计算器
        Button('日期计算器')
          .width('100%')
          .height(40)
          .backgroundColor('#E8EAED')
          .fontColor('#333333')
          .onClick(() => {
            this.showSettings = false;
            this.calcResult = '';
            this.showCalc = true;
          })

        Button('完成')
          .width('100%')
          .height(40)
          .backgroundColor('#E8EAED')
          .fontColor('#333333')
          .onClick(() => {
            this.showSettings = false;
          })
      }
      .width('88%')
      .padding(20)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  CalcDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          this.showCalc = false;
        })

      Column({ space: 12 }) {
        Text('日期计算器')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')

        TextInput({ placeholder: '起始日期，如 2026-05-20', text: this.calcDateA })
          .height(40)
          .fontColor('#1F2328')
          .backgroundColor('#F1F3F5')
          .borderRadius(10)
          .padding({ left: 12, right: 12 })
          .onChange((value: string) => {
            this.calcDateA = value;
          })

        TextInput({ placeholder: '结束日期，如 2026-10-01', text: this.calcDateB })
          .height(40)
          .fontColor('#1F2328')
          .backgroundColor('#F1F3F5')
          .borderRadius(10)
          .padding({ left: 12, right: 12 })
          .onChange((value: string) => {
            this.calcDateB = value;
          })

        TextInput({ placeholder: '推算天数（可选，正=之后，负=之前）', text: this.calcDays })
          .type(InputType.Number)
          .height(40)
          .fontColor('#1F2328')
          .backgroundColor('#F1F3F5')
          .borderRadius(10)
          .padding({ left: 12, right: 12 })
          .onChange((value: string) => {
            this.calcDays = value;
          })

        Button('计算')
          .width('100%')
          .height(40)
          .backgroundColor('#2B6CB0')
          .onClick(() => {
            this.runCalc();
          })

        if (this.calcResult.length > 0) {
          Text(this.calcResult)
            .fontSize(13)
            .fontColor('#444444')
            .width('100%')
        }

        Button('关闭')
          .width('100%')
          .height(40)
          .backgroundColor('#E8EAED')
          .fontColor('#333333')
          .onClick(() => {
            this.showCalc = false;
          })
      }
      .width('88%')
      .padding(20)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  LockDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#F5F6F8')

      Column({ space: 14 }) {
        Text('🔒')
          .fontSize(48)
        Text('记得那天已锁定')
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')

        Text(`输入 ${PIN_LENGTH} 位数字 PIN 继续`)
          .fontSize(12)
          .fontColor('#666666')

        TextInput({ placeholder: '输入 4 位数字', text: this.unlockInput })
          .type(InputType.Password)
          .showPasswordIcon(false)
          .maxLength(PIN_LENGTH)
          .inputFilter('[0-9]')
          .textAlign(TextAlign.Center)
          .letterSpacing(10)
          .width('70%')
          .height(44)
          .fontColor('#1F2328')
          .backgroundColor('#FFFFFF')
          .borderRadius(10)
          .padding({ left: 12, right: 12 })
          .onChange((value: string) => {
            this.unlockInput = normalizePin(value);
          })
          .onSubmit(() => {
            this.tryUnlock();
          })

        if (this.unlockTip.length > 0) {
          Text(this.unlockTip)
            .fontSize(12)
            .fontColor('#A32D2D')
        }

        Button(this.pinCountdown > 0 ? `${this.pinCountdown} 秒后可重试` : '解锁')
          .width('70%')
          .height(44)
          .backgroundColor(this.pinCountdown > 0 ? '#B8C2CC' : '#2B6CB0')
          .enabled(this.pinCountdown === 0)
          .onClick(() => {
            this.tryUnlock();
          })

        Text('PIN 仅保存在本机，忘记后无法找回；卸载重装可重置，但会清空全部数据')
          .fontSize(11)
          .fontColor('#999999')
          .width('80%')
          .textAlign(TextAlign.Center)
      }
      .width('100%')
      .alignItems(HorizontalAlign.Center)
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  GuideRow(emoji: string, title: string, desc: string) {
    Row({ space: 12 }) {
      Text(emoji)
        .fontSize(22)
      Column({ space: 2 }) {
        Text(title)
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor('#1F2328')
        Text(desc)
          .fontSize(12)
          .fontColor('#666666')
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
    }
    .width('100%')
    .padding(10)
    .borderRadius(10)
    .backgroundColor('#F6F7F9')
  }

  @Builder
  GuideDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          // 点击遮罩不关闭：必须点按钮，保证用户看过功能介绍
        })

      Column({ space: 14 }) {
        Text('欢迎使用「记得那天」')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')
        Text('不只是倒数日，还是你的日子管家')
          .fontSize(13)
          .fontColor('#666666')

        Scroll() {
          Column({ space: 8 }) {
            this.GuideRow('✅', '事件准备清单', '给日子挂待办，勾选看准备进度')
            this.GuideRow('🏅', '里程碑时间轴', '恋爱 100 天、周年、宝宝满岁自动生成')
            this.GuideRow('🖼️', '分享纪念卡片', '一键生成精美图片保存到相册')
            this.GuideRow('🔔', '系统级提醒', '当天或提前 1 天通知，每年自动循环')
            this.GuideRow('🧧', '节日模板', '内置农历节日，点一下即完成填写')
            this.GuideRow('🖼️', '照片背景', '给日子配一张照片，更有仪式感')
            this.GuideRow('🧮', '日期计算器', '两日期间隔、工作日、加减推算')
            this.GuideRow('💾', '备份与隐私锁', 'JSON 导出导入，PIN 锁保护隐私')
            this.GuideRow('📊', '桌面卡片', '2×2 与 2×4 卡片，负一屏直达')
            this.GuideRow('📅', '历史上的今天', '每天打开看一眼历史上的这一天')
            this.GuideRow('🏷️', '自定义分类', '建自己的分组，筛选更顺手')
          }
          .width('100%')
        }
        .scrollBar(BarState.Off)
        .width('100%')
        .constraintSize({ maxHeight: 380 })

        Button('开始使用')
          .width('100%')
          .height(44)
          .backgroundColor('#2B6CB0')
          .onClick(() => {
            EventStore.setGuideSeen(this.context, true);
            this.showGuide = false;
          })
      }
      .width('86%')
      .padding(18)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  PrivacyDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')

      Column({ space: 12 }) {
        Text('隐私政策与数据说明')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor('#1F2328')

        Text('欢迎使用「记得那天」。开始使用前，请阅读并同意我们的隐私政策。')
          .fontSize(14)
          .fontColor('#333333')

        Column({ space: 8 }) {
          this.PrivacyLine('本应用不收集、不上传任何个人信息，无需注册或登录')
          this.PrivacyLine('你添加的日期与备注仅保存在本机，卸载应用即删除')
          this.PrivacyLine('应用不含广告，不申请通讯录、位置、相机等任何敏感权限')
          this.PrivacyLine('你可随时在「关于与隐私声明」中查看完整政策')
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor('#F5F6F8')
        .borderRadius(10)

        Text('查看完整《隐私政策》')
          .fontSize(14)
          .fontColor('#2B6CB0')
          .onClick(() => {
            this.openPrivacyLink();
          })

        Row({ space: 10 }) {
          Button('不同意')
            .layoutWeight(1)
            .height(42)
            .backgroundColor('#E8EAED')
            .fontColor('#333333')
            .onClick(() => {
              this.refusePrivacy();
            })
          Button('同意并继续')
            .layoutWeight(1)
            .height(42)
            .backgroundColor('#2B6CB0')
            .fontColor(Color.White)
            .onClick(() => {
              this.agreePrivacy();
            })
        }
        .width('100%')
        .margin({ top: 4 })
      }
      .width('88%')
      .padding(20)
      .borderRadius(16)
      .backgroundColor(Color.White)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  EventCard(item: CountdownEvent) {
    Row({ space: 12 }) {
      Column({ space: 5 }) {
        Row({ space: 6 }) {
          Text(optionOf(item.category, this.customCats).emoji)
            .fontSize(15)
          Text(item.name)
            .fontSize(17)
            .fontWeight(FontWeight.Medium)
            .fontColor('#1F2328')
            .maxLines(1)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
            .layoutWeight(1)
          if (item.pinned) {
            Text('置顶')
              .fontSize(10)
              .fontColor('#8F5A00')
              .backgroundColor('#FFF1DC')
              .padding({ left: 5, right: 5, top: 1, bottom: 1 })
              .borderRadius(4)
          }
        }
        .width('100%')

        Text(this.dateLine(item))
          .fontSize(12)
          .fontColor('#666666')
          .maxLines(1)

        if (item.note.length > 0) {
          Text(item.note)
            .fontSize(12)
            .fontColor('#666666')
            .maxLines(1)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }

        if (item.items.length > 0) {
          Row({ space: 8 }) {
            Progress({
              value: doneCount(item.items),
              total: item.items.length,
              style: ProgressStyle.Linear
            })
              .color('#2B6CB0')
              .backgroundColor('#E8EAED')
              .borderRadius(4)
              .layoutWeight(1)
            Text(checklistLabel(item.items))
              .fontSize(11)
              .fontColor('#2B6CB0')
          }
          .width('100%')
        }
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      this.DaysBadge(daysToEvent(item))
    }
    .width('100%')
    .padding(16)
    .borderRadius(12)
    .backgroundColor(Color.White)
    .onClick(() => {
      this.openDetail(item);
    })
  }

  @Builder
  DaysBadge(days: number) {
    Column({ space: 2 }) {
      if (days === 0) {
        Text('今天')
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.badgeColor(0))
      } else if (days < 0) {
        Text(`已过 ${-days}`)
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.badgeColor(days))
        Text('天')
          .fontSize(11)
          .fontColor('#666666')
      } else {
        Text(`${days}`)
          .fontSize(24)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.badgeColor(days))
        Text('天')
          .fontSize(11)
          .fontColor('#666666')
      }
    }
    .alignItems(HorizontalAlign.End)
  }

  @Builder
  DetailContent() {
    Stack() {
      if (this.detailEv.background.length > 0) {
        Image(fileUri.getUriFromPath(this.detailEv.background))
          .width('100%')
          .height('100%')
          .objectFit(ImageFit.Cover)
          .borderRadius(12)
      }
      Column({ space: 10 }) {
        Row({ space: 8 }) {
          Text(optionOf(this.detailEv.category, this.customCats).emoji)
            .fontSize(22)
          Text(this.detailEv.name)
            .fontSize(20)
            .fontWeight(FontWeight.Bold)
            .fontColor('#1F2328')
            .layoutWeight(1)
            .maxLines(2)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }
        .width('100%')

        Text(this.dateLine(this.detailEv))
          .fontSize(12)
          .fontColor('#666666')

        Row() {
          this.DaysBadge(daysToEvent(this.detailEv))
        }
        .width('100%')
        .justifyContent(FlexAlign.Center)

        // 多单位换算：周数 / 总小时 / 工作日
        Text(unitBreakdown(this.detailEv))
          .fontSize(11)
          .fontColor('#666666')
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })

        // 里程碑时间轴（仅对已开始计时的日子显示，如恋爱天数、宝宝成长）
        if (this.showMilestones()) {
          Column({ space: 6 }) {
            Row() {
              Text('里程碑')
                .fontSize(13)
                .fontWeight(FontWeight.Medium)
                .fontColor('#1F2328')
              Blank()
              if (this.lastMilestoneText().length > 0) {
                Text(this.lastMilestoneText())
                  .fontSize(11)
                  .fontColor('#8F5A00')
              }
            }
            .width('100%')

            Progress({ value: milestoneProgress(this.detailEv), total: 100, style: ProgressStyle.Linear })
              .color('#D4A017')
              .backgroundColor('#F1E7CF')
              .borderRadius(4)

            if (this.nextMilestoneText().length > 0) {
              Text(this.nextMilestoneText())
                .fontSize(11)
                .fontColor('#666666')
            }
          }
          .width('100%')
          .padding(10)
          .backgroundColor('#FFF9EE')
          .borderRadius(10)
        }

        if (this.detailEv.note.length > 0) {
          Text(this.detailEv.note)
            .fontSize(13)
            .fontColor('#444444')
            .width('100%')
        }
      }
      .width('100%')
      .padding(14)
      .backgroundColor(this.detailEv.background.length > 0 ? '#E8FFFFFF' : Color.Transparent)
      .borderRadius(12)
    }
    .id('shareCard')
    .width('100%')
    .borderRadius(12)
    .backgroundColor(Color.White)
    .border({ width: 1, color: '#E8EAED' })
  }

  @Builder
  DetailPhotoRow() {
    Row({ space: 10 }) {
      Button(this.detailEv.background.length > 0 ? '更换照片' : '设置照片背景')
        .fontSize(13)
        .height(34)
        .backgroundColor('#E8EAED')
        .fontColor('#333333')
        .onClick(() => {
          this.pickBackground();
        })
      if (this.detailEv.background.length > 0) {
        Button('移除照片')
          .fontSize(13)
          .height(34)
          .backgroundColor('#E8EAED')
          .fontColor('#C0392B')
          .onClick(() => {
            this.removeBackground();
          })
      }
      Text('仅保存在本机')
        .fontSize(11)
        .fontColor('#999999')
    }
    .width('100%')
    .padding({ left: 14, right: 14, top: 4, bottom: 4 })
    .borderRadius(12)
    .backgroundColor(Color.White)
  }

  @Builder
  DetailChecklist() {
    Column({ space: 8 }) {
      Row() {
        Text('准备清单')
          .fontSize(15)
          .fontWeight(FontWeight.Medium)
          .fontColor('#1F2328')
        Blank()
        if (this.detailItems.length > 0) {
          Text(`${this.itemsDone()}/${this.detailItems.length} 已完成`)
            .fontSize(12)
            .fontColor('#2B6CB0')
        }
      }
      .width('100%')

      if (this.detailItems.length > 0) {
        Progress({ value: this.itemsDone(), total: this.detailItems.length, style: ProgressStyle.Linear })
          .color('#2B6CB0')
          .backgroundColor('#E8EAED')
          .borderRadius(4)

        ForEach(this.detailItems, (it: ChecklistItem, index: number) => {
          Row({ space: 8 }) {
            Text(it.done ? '☑' : '☐')
              .fontSize(18)
              .fontColor(it.done ? '#2B6CB0' : '#999999')
              .onClick(() => {
                this.toggleItem(index);
              })
            Text(it.text)
              .fontSize(14)
              .fontColor(it.done ? '#999999' : '#1F2328')
              .decoration({ type: it.done ? TextDecorationType.LineThrough : TextDecorationType.None })
              .layoutWeight(1)
              .maxLines(2)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
              .onClick(() => {
                this.toggleItem(index);
              })
            Text('✕')
              .fontSize(13)
              .fontColor('#999999')
              .padding(4)
              .onClick(() => {
                this.removeItem(index);
              })
          }
          .width('100%')
        }, (it: ChecklistItem, index: number) => `${index}-${it.text}-${it.done}`)
      }

      Row({ space: 8 }) {
        TextInput({ placeholder: '添加准备事项，如：订蛋糕、买礼物', text: this.newItemText })
          .height(38)
          .layoutWeight(1)
          .placeholderColor('#999999')
          .placeholderFont({ size: 13 })
          .fontColor('#1F2328')
          .backgroundColor('#F1F3F5')
          .borderRadius(8)
          .padding({ left: 10, right: 10 })
          .onChange((value: string) => {
            this.newItemText = value;
          })
        Button('添加')
          .height(38)
          .fontSize(14)
          .backgroundColor('#2B6CB0')
          .onClick(() => {
            this.addItem();
          })
      }
      .width('100%')
    }
    .width('100%')
    .padding(14)
    .borderRadius(12)
    .backgroundColor(Color.White)
  }

  @Builder
  DetailDialog() {
    Stack({ alignContent: Alignment.Center }) {
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#99000000')
        .onClick(() => {
          this.closeDetail();
        })

      Scroll() {
        Column({ space: 12 }) {
          this.DetailContent()
          this.DetailPhotoRow()
          this.DetailChecklist()

          Row({ space: 10 }) {
            Button('编辑')
              .layoutWeight(1)
              .height(42)
              .backgroundColor('#E8EAED')
              .fontColor('#333333')
              .onClick(() => {
                this.editFromDetail();
              })
            Row() {
              SaveButton({ icon: SaveIconStyle.FULL_FILLED, text: SaveDescription.SAVE_IMAGE, buttonType: ButtonType.Capsule })
                .height(42)
                .onClick((event: ClickEvent, result: SaveButtonOnClickResult) => {
                  if (result === SaveButtonOnClickResult.SUCCESS) {
                    this.saveShareImage();
                  } else {
                    this.getUIContext().getPromptAction().showToast({ message: '请允许保存后再试' });
                  }
                })
            }
            .layoutWeight(1)
            .justifyContent(FlexAlign.Center)
          }
          .width('100%')

          if (this.detailConfirmDelete) {
            Column({ space: 8 }) {
              Text('确定删除「' + this.detailEv.name + '」吗？删除后无法恢复。')
                .fontSize(12)
                .fontColor('#C0392B')
              Row({ space: 10 }) {
                Button('取消')
                  .layoutWeight(1)
                  .height(40)
                  .backgroundColor('#E8EAED')
                  .fontColor('#333333')
                  .onClick(() => {
                    this.detailConfirmDelete = false;
                  })
                Button('确认删除')
                  .layoutWeight(1)
                  .height(40)
                  .backgroundColor('#C0392B')
                  .fontColor(Color.White)
                  .onClick(() => {
                    this.deleteFromDetail();
                  })
              }
              .width('100%')
            }
            .width('100%')
          } else {
            Button('删除这个日子')
              .width('100%')
              .height(40)
              .backgroundColor('#FDEDEC')
              .fontColor('#C0392B')
              .onClick(() => {
                this.detailConfirmDelete = true;
              })
          }
        }
        .width('92%')
        .padding(16)
        .backgroundColor('#F5F6F8')
        .borderRadius(16)
      }
      .constraintSize({ maxHeight: 600 })
      .scrollBar(BarState.Off)
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  DeleteButton(item: CountdownEvent) {
    Button('删除')
      .width(64)
      .height('100%')
      .type(ButtonType.Normal)
      .borderRadius(12)
      .backgroundColor('#C0392B')
      .fontColor(Color.White)
      .margin({ left: 8 })
      .onClick(() => {
        this.deleteEvent(item);
      })
  }

  @Builder
  PinButton(item: CountdownEvent) {
    Button(item.pinned ? '取消置顶' : '置顶')
      .width(72)
      .height('100%')
      .type(ButtonType.Normal)
      .borderRadius(12)
      .backgroundColor('#8F5A00')
      .fontColor(Color.White)
      .fontSize(13)
      .margin({ right: 8 })
      .onClick(() => {
        this.togglePin(item);
      })
  }
}
