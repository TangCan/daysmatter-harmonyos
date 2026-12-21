if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface Index_Params {
    events?: CountdownEvent[];
    filter?: string;
    keyword?: string;
    showSearch?: boolean;
    sortBy?: string;
    showPanel?: boolean;
    editingId?: string;
    formName?: string;
    formNote?: string;
    formCategory?: string;
    formRepeat?: boolean;
    formRemind?: number;
    showStats?: boolean;
    showPrivacy?: boolean;
    showGuide?: boolean;
    detailId?: string;
    detailEv?: CountdownEvent;
    detailItems?: ChecklistItem[];
    newItemText?: string;
    showSettings?: boolean;
    showCalc?: boolean;
    lockOn?: boolean;
    lockSwitch?: boolean;
    appLocked?: boolean;
    unlockInput?: string;
    unlockTip?: string;
    showPinSheet?: boolean;
    pinMode?: string;
    pinStage?: number;
    pinDraft?: string;
    pinField?: string;
    pinTip?: string;
    pinFails?: number;
    pinLockUntil?: number;
    pinCountdown?: number;
    calcDateA?: string;
    calcDateB?: string;
    calcDays?: string;
    calcResult?: string;
    backupMsg?: string;
    customCats?: CategoryOption[];
    showHistory?: boolean;
    showCatDialog?: boolean;
    newCatName?: string;
    catMsg?: string;
    pickedDate?: Date;
    selYear?: number;
    selMonth?: number;
    selDay?: number;
    formCalendar?: number;
    selLunarYear?: number;
    selLunarMonth?: number;
    selLunarDay?: number;
    context?: common.UIAbilityContext;
    privacyUrl?: string;
    pinTimer?: number;
}
import { CountdownEvent, formatDate, daysToEvent, elapsedDays, milestoneProgress, unitBreakdown, optionOf, CUSTOM_CATEGORY_LIMIT, CUSTOM_CATEGORY_NAME_MAX, parseCustomCategories, newCustomCategory, mergeCategories } from "@normalized:N&&&entry/src/main/ets/model/CountdownEvent&";
import type { ChecklistItem, CategoryOption } from "@normalized:N&&&entry/src/main/ets/model/CountdownEvent&";
import { historyForDate, historyTitle, historyYearText, mdOfDate, integratedToday } from "@normalized:N&&&entry/src/main/ets/model/HistoryToday&";
import type { HistoryEvent, TodayItem } from "@normalized:N&&&entry/src/main/ets/model/HistoryToday&";
import { filterAndSort, summaryText as buildSummaryText, dateLine as buildDateLine, computeStats, doneCount, checklistLabel, lastMilestoneText as buildLastMilestoneText, nextMilestoneText as buildNextMilestoneText, showMilestones as hasMilestones, badgeColor as pickBadgeColor, todayMemories as pickTodayMemories } from "@normalized:N&&&entry/src/main/ets/model/EventQuery&";
import type { EventStats } from "@normalized:N&&&entry/src/main/ets/model/EventQuery&";
import { stepSelection, calcDateRange } from "@normalized:N&&&entry/src/main/ets/model/DateStepper&";
import type { DateSelection } from "@normalized:N&&&entry/src/main/ets/model/DateStepper&";
import { lunarMonthText, lunarDayText, lunarBirthdayInYear, lunarSelectionToSolar, lunarSelectionFromSolar, stepLunarSelection } from "@normalized:N&&&entry/src/main/ets/model/LunarCalendar&";
import type { LunarSelection } from "@normalized:N&&&entry/src/main/ets/model/LunarCalendar&";
import { EventStore } from "@normalized:N&&&entry/src/main/ets/common/EventStore&";
import { PIN_LENGTH, PIN_LOCK_SECONDS, MAX_PIN_ATTEMPTS, isValidPin, normalizePin, remainingAttempts, lockoutUntil, lockSecondsLeft } from "@normalized:N&&&entry/src/main/ets/common/PinLock&";
import { DataBackup } from "@normalized:N&&&entry/src/main/ets/common/DataBackup&";
import { CardSync } from "@normalized:N&&&entry/src/main/ets/common/CardSync&";
import { ReminderScheduler } from "@normalized:N&&&entry/src/main/ets/common/ReminderScheduler&";
import { DAY_TEMPLATES, templateTargetDate } from "@normalized:N&&&entry/src/main/ets/common/FestivalTemplates&";
import type { DayTemplate } from "@normalized:N&&&entry/src/main/ets/common/FestivalTemplates&";
import type common from "@ohos:app.ability.common";
import componentSnapshot from "@ohos:arkui.componentSnapshot";
import image from "@ohos:multimedia.image";
import photoAccessHelper from "@ohos:file.photoAccessHelper";
import fileIo from "@ohos:file.fs";
import fileUri from "@ohos:file.fileuri";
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
interface RemindOption {
    key: number;
    label: string;
}
interface CalcParam {
    dateA: string;
    dateB: string;
    days: string;
}
const REMIND_OPTIONS: RemindOption[] = [
    { key: 0, label: '不提醒' },
    { key: 1, label: '当天提醒' },
    { key: 2, label: '提前1天' }
];
class Index extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.__events = new ObservedPropertyObjectPU([], this, "events");
        this.__filter = new ObservedPropertySimplePU('all', this, "filter");
        this.__keyword = new ObservedPropertySimplePU('', this, "keyword");
        this.__showSearch = new ObservedPropertySimplePU(false, this, "showSearch");
        this.__sortBy = new ObservedPropertySimplePU('date', this, "sortBy");
        this.__showPanel = new ObservedPropertySimplePU(false, this, "showPanel");
        this.__editingId = new ObservedPropertySimplePU('', this, "editingId");
        this.__formName = new ObservedPropertySimplePU('', this, "formName");
        this.__formNote = new ObservedPropertySimplePU('', this, "formNote");
        this.__formCategory = new ObservedPropertySimplePU('birthday', this, "formCategory");
        this.__formRepeat = new ObservedPropertySimplePU(false, this, "formRepeat");
        this.__formRemind = new ObservedPropertySimplePU(0, this, "formRemind");
        this.__showStats = new ObservedPropertySimplePU(false, this, "showStats");
        this.__showPrivacy = new ObservedPropertySimplePU(false, this, "showPrivacy");
        this.__showGuide = new ObservedPropertySimplePU(false, this, "showGuide");
        this.__detailId = new ObservedPropertySimplePU('', this, "detailId");
        this.__detailEv = new ObservedPropertyObjectPU(new CountdownEvent(), this, "detailEv");
        this.__detailItems = new ObservedPropertyObjectPU([], this, "detailItems");
        this.__newItemText = new ObservedPropertySimplePU('', this, "newItemText");
        this.__showSettings = new ObservedPropertySimplePU(false, this, "showSettings");
        this.__showCalc = new ObservedPropertySimplePU(false, this, "showCalc");
        this.__lockOn = new ObservedPropertySimplePU(false, this, "lockOn");
        this.__lockSwitch = new ObservedPropertySimplePU(false, this, "lockSwitch");
        this.__appLocked = new ObservedPropertySimplePU(false, this, "appLocked");
        this.__unlockInput = new ObservedPropertySimplePU('', this, "unlockInput");
        this.__unlockTip = new ObservedPropertySimplePU('', this, "unlockTip");
        this.__showPinSheet = new ObservedPropertySimplePU(false, this, "showPinSheet");
        this.__pinMode = new ObservedPropertySimplePU('enable', this, "pinMode");
        this.__pinStage = new ObservedPropertySimplePU(2, this, "pinStage");
        this.__pinDraft = new ObservedPropertySimplePU('', this, "pinDraft");
        this.__pinField = new ObservedPropertySimplePU('', this, "pinField");
        this.__pinTip = new ObservedPropertySimplePU('', this, "pinTip");
        this.__pinFails = new ObservedPropertySimplePU(0, this, "pinFails");
        this.__pinLockUntil = new ObservedPropertySimplePU(0, this, "pinLockUntil");
        this.__pinCountdown = new ObservedPropertySimplePU(0, this, "pinCountdown");
        this.__calcDateA = new ObservedPropertySimplePU(formatDate(new Date()), this, "calcDateA");
        this.__calcDateB = new ObservedPropertySimplePU(formatDate(new Date()), this, "calcDateB");
        this.__calcDays = new ObservedPropertySimplePU('30', this, "calcDays");
        this.__calcResult = new ObservedPropertySimplePU('', this, "calcResult");
        this.__backupMsg = new ObservedPropertySimplePU('', this, "backupMsg");
        this.__customCats = new ObservedPropertyObjectPU([], this, "customCats");
        this.__showHistory = new ObservedPropertySimplePU(false, this, "showHistory");
        this.__showCatDialog = new ObservedPropertySimplePU(false, this, "showCatDialog");
        this.__newCatName = new ObservedPropertySimplePU('', this, "newCatName");
        this.__catMsg = new ObservedPropertySimplePU('', this, "catMsg");
        this.__pickedDate = new ObservedPropertyObjectPU(new Date(), this, "pickedDate");
        this.__selYear = new ObservedPropertySimplePU(new Date().getFullYear(), this, "selYear");
        this.__selMonth = new ObservedPropertySimplePU(new Date().getMonth() + 1, this, "selMonth");
        this.__selDay = new ObservedPropertySimplePU(new Date().getDate(), this, "selDay");
        this.__formCalendar = new ObservedPropertySimplePU(0, this, "formCalendar");
        this.__selLunarYear = new ObservedPropertySimplePU(new Date().getFullYear() - 30, this, "selLunarYear");
        this.__selLunarMonth = new ObservedPropertySimplePU(1, this, "selLunarMonth");
        this.__selLunarDay = new ObservedPropertySimplePU(1, this, "selLunarDay");
        this.context = getContext(this) as common.UIAbilityContext;
        this.privacyUrl = 'https://tangcan.github.io/daysmatter-harmonyos/privacy';
        this.pinTimer = -1;
        this.setInitiallyProvidedValue(params);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: Index_Params) {
        if (params.events !== undefined) {
            this.events = params.events;
        }
        if (params.filter !== undefined) {
            this.filter = params.filter;
        }
        if (params.keyword !== undefined) {
            this.keyword = params.keyword;
        }
        if (params.showSearch !== undefined) {
            this.showSearch = params.showSearch;
        }
        if (params.sortBy !== undefined) {
            this.sortBy = params.sortBy;
        }
        if (params.showPanel !== undefined) {
            this.showPanel = params.showPanel;
        }
        if (params.editingId !== undefined) {
            this.editingId = params.editingId;
        }
        if (params.formName !== undefined) {
            this.formName = params.formName;
        }
        if (params.formNote !== undefined) {
            this.formNote = params.formNote;
        }
        if (params.formCategory !== undefined) {
            this.formCategory = params.formCategory;
        }
        if (params.formRepeat !== undefined) {
            this.formRepeat = params.formRepeat;
        }
        if (params.formRemind !== undefined) {
            this.formRemind = params.formRemind;
        }
        if (params.showStats !== undefined) {
            this.showStats = params.showStats;
        }
        if (params.showPrivacy !== undefined) {
            this.showPrivacy = params.showPrivacy;
        }
        if (params.showGuide !== undefined) {
            this.showGuide = params.showGuide;
        }
        if (params.detailId !== undefined) {
            this.detailId = params.detailId;
        }
        if (params.detailEv !== undefined) {
            this.detailEv = params.detailEv;
        }
        if (params.detailItems !== undefined) {
            this.detailItems = params.detailItems;
        }
        if (params.newItemText !== undefined) {
            this.newItemText = params.newItemText;
        }
        if (params.showSettings !== undefined) {
            this.showSettings = params.showSettings;
        }
        if (params.showCalc !== undefined) {
            this.showCalc = params.showCalc;
        }
        if (params.lockOn !== undefined) {
            this.lockOn = params.lockOn;
        }
        if (params.lockSwitch !== undefined) {
            this.lockSwitch = params.lockSwitch;
        }
        if (params.appLocked !== undefined) {
            this.appLocked = params.appLocked;
        }
        if (params.unlockInput !== undefined) {
            this.unlockInput = params.unlockInput;
        }
        if (params.unlockTip !== undefined) {
            this.unlockTip = params.unlockTip;
        }
        if (params.showPinSheet !== undefined) {
            this.showPinSheet = params.showPinSheet;
        }
        if (params.pinMode !== undefined) {
            this.pinMode = params.pinMode;
        }
        if (params.pinStage !== undefined) {
            this.pinStage = params.pinStage;
        }
        if (params.pinDraft !== undefined) {
            this.pinDraft = params.pinDraft;
        }
        if (params.pinField !== undefined) {
            this.pinField = params.pinField;
        }
        if (params.pinTip !== undefined) {
            this.pinTip = params.pinTip;
        }
        if (params.pinFails !== undefined) {
            this.pinFails = params.pinFails;
        }
        if (params.pinLockUntil !== undefined) {
            this.pinLockUntil = params.pinLockUntil;
        }
        if (params.pinCountdown !== undefined) {
            this.pinCountdown = params.pinCountdown;
        }
        if (params.calcDateA !== undefined) {
            this.calcDateA = params.calcDateA;
        }
        if (params.calcDateB !== undefined) {
            this.calcDateB = params.calcDateB;
        }
        if (params.calcDays !== undefined) {
            this.calcDays = params.calcDays;
        }
        if (params.calcResult !== undefined) {
            this.calcResult = params.calcResult;
        }
        if (params.backupMsg !== undefined) {
            this.backupMsg = params.backupMsg;
        }
        if (params.customCats !== undefined) {
            this.customCats = params.customCats;
        }
        if (params.showHistory !== undefined) {
            this.showHistory = params.showHistory;
        }
        if (params.showCatDialog !== undefined) {
            this.showCatDialog = params.showCatDialog;
        }
        if (params.newCatName !== undefined) {
            this.newCatName = params.newCatName;
        }
        if (params.catMsg !== undefined) {
            this.catMsg = params.catMsg;
        }
        if (params.pickedDate !== undefined) {
            this.pickedDate = params.pickedDate;
        }
        if (params.selYear !== undefined) {
            this.selYear = params.selYear;
        }
        if (params.selMonth !== undefined) {
            this.selMonth = params.selMonth;
        }
        if (params.selDay !== undefined) {
            this.selDay = params.selDay;
        }
        if (params.formCalendar !== undefined) {
            this.formCalendar = params.formCalendar;
        }
        if (params.selLunarYear !== undefined) {
            this.selLunarYear = params.selLunarYear;
        }
        if (params.selLunarMonth !== undefined) {
            this.selLunarMonth = params.selLunarMonth;
        }
        if (params.selLunarDay !== undefined) {
            this.selLunarDay = params.selLunarDay;
        }
        if (params.context !== undefined) {
            this.context = params.context;
        }
        if (params.privacyUrl !== undefined) {
            this.privacyUrl = params.privacyUrl;
        }
        if (params.pinTimer !== undefined) {
            this.pinTimer = params.pinTimer;
        }
    }
    updateStateVars(params: Index_Params) {
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__events.purgeDependencyOnElmtId(rmElmtId);
        this.__filter.purgeDependencyOnElmtId(rmElmtId);
        this.__keyword.purgeDependencyOnElmtId(rmElmtId);
        this.__showSearch.purgeDependencyOnElmtId(rmElmtId);
        this.__sortBy.purgeDependencyOnElmtId(rmElmtId);
        this.__showPanel.purgeDependencyOnElmtId(rmElmtId);
        this.__editingId.purgeDependencyOnElmtId(rmElmtId);
        this.__formName.purgeDependencyOnElmtId(rmElmtId);
        this.__formNote.purgeDependencyOnElmtId(rmElmtId);
        this.__formCategory.purgeDependencyOnElmtId(rmElmtId);
        this.__formRepeat.purgeDependencyOnElmtId(rmElmtId);
        this.__formRemind.purgeDependencyOnElmtId(rmElmtId);
        this.__showStats.purgeDependencyOnElmtId(rmElmtId);
        this.__showPrivacy.purgeDependencyOnElmtId(rmElmtId);
        this.__showGuide.purgeDependencyOnElmtId(rmElmtId);
        this.__detailId.purgeDependencyOnElmtId(rmElmtId);
        this.__detailEv.purgeDependencyOnElmtId(rmElmtId);
        this.__detailItems.purgeDependencyOnElmtId(rmElmtId);
        this.__newItemText.purgeDependencyOnElmtId(rmElmtId);
        this.__showSettings.purgeDependencyOnElmtId(rmElmtId);
        this.__showCalc.purgeDependencyOnElmtId(rmElmtId);
        this.__lockOn.purgeDependencyOnElmtId(rmElmtId);
        this.__lockSwitch.purgeDependencyOnElmtId(rmElmtId);
        this.__appLocked.purgeDependencyOnElmtId(rmElmtId);
        this.__unlockInput.purgeDependencyOnElmtId(rmElmtId);
        this.__unlockTip.purgeDependencyOnElmtId(rmElmtId);
        this.__showPinSheet.purgeDependencyOnElmtId(rmElmtId);
        this.__pinMode.purgeDependencyOnElmtId(rmElmtId);
        this.__pinStage.purgeDependencyOnElmtId(rmElmtId);
        this.__pinDraft.purgeDependencyOnElmtId(rmElmtId);
        this.__pinField.purgeDependencyOnElmtId(rmElmtId);
        this.__pinTip.purgeDependencyOnElmtId(rmElmtId);
        this.__pinFails.purgeDependencyOnElmtId(rmElmtId);
        this.__pinLockUntil.purgeDependencyOnElmtId(rmElmtId);
        this.__pinCountdown.purgeDependencyOnElmtId(rmElmtId);
        this.__calcDateA.purgeDependencyOnElmtId(rmElmtId);
        this.__calcDateB.purgeDependencyOnElmtId(rmElmtId);
        this.__calcDays.purgeDependencyOnElmtId(rmElmtId);
        this.__calcResult.purgeDependencyOnElmtId(rmElmtId);
        this.__backupMsg.purgeDependencyOnElmtId(rmElmtId);
        this.__customCats.purgeDependencyOnElmtId(rmElmtId);
        this.__showHistory.purgeDependencyOnElmtId(rmElmtId);
        this.__showCatDialog.purgeDependencyOnElmtId(rmElmtId);
        this.__newCatName.purgeDependencyOnElmtId(rmElmtId);
        this.__catMsg.purgeDependencyOnElmtId(rmElmtId);
        this.__pickedDate.purgeDependencyOnElmtId(rmElmtId);
        this.__selYear.purgeDependencyOnElmtId(rmElmtId);
        this.__selMonth.purgeDependencyOnElmtId(rmElmtId);
        this.__selDay.purgeDependencyOnElmtId(rmElmtId);
        this.__formCalendar.purgeDependencyOnElmtId(rmElmtId);
        this.__selLunarYear.purgeDependencyOnElmtId(rmElmtId);
        this.__selLunarMonth.purgeDependencyOnElmtId(rmElmtId);
        this.__selLunarDay.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__events.aboutToBeDeleted();
        this.__filter.aboutToBeDeleted();
        this.__keyword.aboutToBeDeleted();
        this.__showSearch.aboutToBeDeleted();
        this.__sortBy.aboutToBeDeleted();
        this.__showPanel.aboutToBeDeleted();
        this.__editingId.aboutToBeDeleted();
        this.__formName.aboutToBeDeleted();
        this.__formNote.aboutToBeDeleted();
        this.__formCategory.aboutToBeDeleted();
        this.__formRepeat.aboutToBeDeleted();
        this.__formRemind.aboutToBeDeleted();
        this.__showStats.aboutToBeDeleted();
        this.__showPrivacy.aboutToBeDeleted();
        this.__showGuide.aboutToBeDeleted();
        this.__detailId.aboutToBeDeleted();
        this.__detailEv.aboutToBeDeleted();
        this.__detailItems.aboutToBeDeleted();
        this.__newItemText.aboutToBeDeleted();
        this.__showSettings.aboutToBeDeleted();
        this.__showCalc.aboutToBeDeleted();
        this.__lockOn.aboutToBeDeleted();
        this.__lockSwitch.aboutToBeDeleted();
        this.__appLocked.aboutToBeDeleted();
        this.__unlockInput.aboutToBeDeleted();
        this.__unlockTip.aboutToBeDeleted();
        this.__showPinSheet.aboutToBeDeleted();
        this.__pinMode.aboutToBeDeleted();
        this.__pinStage.aboutToBeDeleted();
        this.__pinDraft.aboutToBeDeleted();
        this.__pinField.aboutToBeDeleted();
        this.__pinTip.aboutToBeDeleted();
        this.__pinFails.aboutToBeDeleted();
        this.__pinLockUntil.aboutToBeDeleted();
        this.__pinCountdown.aboutToBeDeleted();
        this.__calcDateA.aboutToBeDeleted();
        this.__calcDateB.aboutToBeDeleted();
        this.__calcDays.aboutToBeDeleted();
        this.__calcResult.aboutToBeDeleted();
        this.__backupMsg.aboutToBeDeleted();
        this.__customCats.aboutToBeDeleted();
        this.__showHistory.aboutToBeDeleted();
        this.__showCatDialog.aboutToBeDeleted();
        this.__newCatName.aboutToBeDeleted();
        this.__catMsg.aboutToBeDeleted();
        this.__pickedDate.aboutToBeDeleted();
        this.__selYear.aboutToBeDeleted();
        this.__selMonth.aboutToBeDeleted();
        this.__selDay.aboutToBeDeleted();
        this.__formCalendar.aboutToBeDeleted();
        this.__selLunarYear.aboutToBeDeleted();
        this.__selLunarMonth.aboutToBeDeleted();
        this.__selLunarDay.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    private __events: ObservedPropertyObjectPU<CountdownEvent[]>;
    get events() {
        return this.__events.get();
    }
    set events(newValue: CountdownEvent[]) {
        this.__events.set(newValue);
    }
    private __filter: ObservedPropertySimplePU<string>;
    get filter() {
        return this.__filter.get();
    }
    set filter(newValue: string) {
        this.__filter.set(newValue);
    }
    private __keyword: ObservedPropertySimplePU<string>;
    get keyword() {
        return this.__keyword.get();
    }
    set keyword(newValue: string) {
        this.__keyword.set(newValue);
    }
    private __showSearch: ObservedPropertySimplePU<boolean>;
    get showSearch() {
        return this.__showSearch.get();
    }
    set showSearch(newValue: boolean) {
        this.__showSearch.set(newValue);
    }
    private __sortBy: ObservedPropertySimplePU<string>;
    get sortBy() {
        return this.__sortBy.get();
    }
    set sortBy(newValue: string) {
        this.__sortBy.set(newValue);
    }
    private __showPanel: ObservedPropertySimplePU<boolean>;
    get showPanel() {
        return this.__showPanel.get();
    }
    set showPanel(newValue: boolean) {
        this.__showPanel.set(newValue);
    }
    private __editingId: ObservedPropertySimplePU<string>;
    get editingId() {
        return this.__editingId.get();
    }
    set editingId(newValue: string) {
        this.__editingId.set(newValue);
    }
    private __formName: ObservedPropertySimplePU<string>;
    get formName() {
        return this.__formName.get();
    }
    set formName(newValue: string) {
        this.__formName.set(newValue);
    }
    private __formNote: ObservedPropertySimplePU<string>;
    get formNote() {
        return this.__formNote.get();
    }
    set formNote(newValue: string) {
        this.__formNote.set(newValue);
    }
    private __formCategory: ObservedPropertySimplePU<string>;
    get formCategory() {
        return this.__formCategory.get();
    }
    set formCategory(newValue: string) {
        this.__formCategory.set(newValue);
    }
    private __formRepeat: ObservedPropertySimplePU<boolean>;
    get formRepeat() {
        return this.__formRepeat.get();
    }
    set formRepeat(newValue: boolean) {
        this.__formRepeat.set(newValue);
    }
    private __formRemind: ObservedPropertySimplePU<number>;
    get formRemind() {
        return this.__formRemind.get();
    }
    set formRemind(newValue: number) {
        this.__formRemind.set(newValue);
    }
    private __showStats: ObservedPropertySimplePU<boolean>;
    get showStats() {
        return this.__showStats.get();
    }
    set showStats(newValue: boolean) {
        this.__showStats.set(newValue);
    }
    private __showPrivacy: ObservedPropertySimplePU<boolean>;
    get showPrivacy() {
        return this.__showPrivacy.get();
    }
    set showPrivacy(newValue: boolean) {
        this.__showPrivacy.set(newValue);
    }
    private __showGuide: ObservedPropertySimplePU<boolean>;
    get showGuide() {
        return this.__showGuide.get();
    }
    set showGuide(newValue: boolean) {
        this.__showGuide.set(newValue);
    }
    private __detailId: ObservedPropertySimplePU<string>;
    get detailId() {
        return this.__detailId.get();
    }
    set detailId(newValue: string) {
        this.__detailId.set(newValue);
    }
    private __detailEv: ObservedPropertyObjectPU<CountdownEvent>;
    get detailEv() {
        return this.__detailEv.get();
    }
    set detailEv(newValue: CountdownEvent) {
        this.__detailEv.set(newValue);
    }
    private __detailItems: ObservedPropertyObjectPU<ChecklistItem[]>;
    get detailItems() {
        return this.__detailItems.get();
    }
    set detailItems(newValue: ChecklistItem[]) {
        this.__detailItems.set(newValue);
    }
    private __newItemText: ObservedPropertySimplePU<string>;
    get newItemText() {
        return this.__newItemText.get();
    }
    set newItemText(newValue: string) {
        this.__newItemText.set(newValue);
    }
    private __showSettings: ObservedPropertySimplePU<boolean>;
    get showSettings() {
        return this.__showSettings.get();
    }
    set showSettings(newValue: boolean) {
        this.__showSettings.set(newValue);
    }
    private __showCalc: ObservedPropertySimplePU<boolean>;
    get showCalc() {
        return this.__showCalc.get();
    }
    set showCalc(newValue: boolean) {
        this.__showCalc.set(newValue);
    }
    private __lockOn: ObservedPropertySimplePU<boolean>;
    get lockOn() {
        return this.__lockOn.get();
    }
    set lockOn(newValue: boolean) {
        this.__lockOn.set(newValue);
    }
    // 开关的显示值：与真实存储状态分开，取消设置流程时能可靠回位
    private __lockSwitch: ObservedPropertySimplePU<boolean>;
    get lockSwitch() {
        return this.__lockSwitch.get();
    }
    set lockSwitch(newValue: boolean) {
        this.__lockSwitch.set(newValue);
    }
    private __appLocked: ObservedPropertySimplePU<boolean>;
    get appLocked() {
        return this.__appLocked.get();
    }
    set appLocked(newValue: boolean) {
        this.__appLocked.set(newValue);
    }
    private __unlockInput: ObservedPropertySimplePU<string>;
    get unlockInput() {
        return this.__unlockInput.get();
    }
    set unlockInput(newValue: string) {
        this.__unlockInput.set(newValue);
    }
    private __unlockTip: ObservedPropertySimplePU<string>;
    get unlockTip() {
        return this.__unlockTip.get();
    }
    set unlockTip(newValue: string) {
        this.__unlockTip.set(newValue);
    }
    // 隐私锁设置面板：pinMode = enable / change / disable
    // pinStage = 1 验证当前 PIN｜2 设置新 PIN｜3 再次输入确认
    private __showPinSheet: ObservedPropertySimplePU<boolean>;
    get showPinSheet() {
        return this.__showPinSheet.get();
    }
    set showPinSheet(newValue: boolean) {
        this.__showPinSheet.set(newValue);
    }
    private __pinMode: ObservedPropertySimplePU<string>;
    get pinMode() {
        return this.__pinMode.get();
    }
    set pinMode(newValue: string) {
        this.__pinMode.set(newValue);
    }
    private __pinStage: ObservedPropertySimplePU<number>;
    get pinStage() {
        return this.__pinStage.get();
    }
    set pinStage(newValue: number) {
        this.__pinStage.set(newValue);
    }
    private __pinDraft: ObservedPropertySimplePU<string>;
    get pinDraft() {
        return this.__pinDraft.get();
    }
    set pinDraft(newValue: string) {
        this.__pinDraft.set(newValue);
    }
    private __pinField: ObservedPropertySimplePU<string>;
    get pinField() {
        return this.__pinField.get();
    }
    set pinField(newValue: string) {
        this.__pinField.set(newValue);
    }
    private __pinTip: ObservedPropertySimplePU<string>;
    get pinTip() {
        return this.__pinTip.get();
    }
    set pinTip(newValue: string) {
        this.__pinTip.set(newValue);
    }
    private __pinFails: ObservedPropertySimplePU<number>;
    get pinFails() {
        return this.__pinFails.get();
    }
    set pinFails(newValue: number) {
        this.__pinFails.set(newValue);
    }
    private __pinLockUntil: ObservedPropertySimplePU<number>;
    get pinLockUntil() {
        return this.__pinLockUntil.get();
    }
    set pinLockUntil(newValue: number) {
        this.__pinLockUntil.set(newValue);
    }
    private __pinCountdown: ObservedPropertySimplePU<number>;
    get pinCountdown() {
        return this.__pinCountdown.get();
    }
    set pinCountdown(newValue: number) {
        this.__pinCountdown.set(newValue);
    }
    private __calcDateA: ObservedPropertySimplePU<string>;
    get calcDateA() {
        return this.__calcDateA.get();
    }
    set calcDateA(newValue: string) {
        this.__calcDateA.set(newValue);
    }
    private __calcDateB: ObservedPropertySimplePU<string>;
    get calcDateB() {
        return this.__calcDateB.get();
    }
    set calcDateB(newValue: string) {
        this.__calcDateB.set(newValue);
    }
    private __calcDays: ObservedPropertySimplePU<string>;
    get calcDays() {
        return this.__calcDays.get();
    }
    set calcDays(newValue: string) {
        this.__calcDays.set(newValue);
    }
    private __calcResult: ObservedPropertySimplePU<string>;
    get calcResult() {
        return this.__calcResult.get();
    }
    set calcResult(newValue: string) {
        this.__calcResult.set(newValue);
    }
    private __backupMsg: ObservedPropertySimplePU<string>;
    get backupMsg() {
        return this.__backupMsg.get();
    }
    set backupMsg(newValue: string) {
        this.__backupMsg.set(newValue);
    }
    // v1.3.5：自定义分类 + 历史上的今天
    private __customCats: ObservedPropertyObjectPU<CategoryOption[]>;
    get customCats() {
        return this.__customCats.get();
    }
    set customCats(newValue: CategoryOption[]) {
        this.__customCats.set(newValue);
    }
    private __showHistory: ObservedPropertySimplePU<boolean>;
    get showHistory() {
        return this.__showHistory.get();
    }
    set showHistory(newValue: boolean) {
        this.__showHistory.set(newValue);
    }
    private __showCatDialog: ObservedPropertySimplePU<boolean>;
    get showCatDialog() {
        return this.__showCatDialog.get();
    }
    set showCatDialog(newValue: boolean) {
        this.__showCatDialog.set(newValue);
    }
    private __newCatName: ObservedPropertySimplePU<string>;
    get newCatName() {
        return this.__newCatName.get();
    }
    set newCatName(newValue: string) {
        this.__newCatName.set(newValue);
    }
    private __catMsg: ObservedPropertySimplePU<string>;
    get catMsg() {
        return this.__catMsg.get();
    }
    set catMsg(newValue: string) {
        this.__catMsg.set(newValue);
    }
    private __pickedDate: ObservedPropertyObjectPU<Date>;
    get pickedDate() {
        return this.__pickedDate.get();
    }
    set pickedDate(newValue: Date) {
        this.__pickedDate.set(newValue);
    }
    private __selYear: ObservedPropertySimplePU<number>;
    get selYear() {
        return this.__selYear.get();
    }
    set selYear(newValue: number) {
        this.__selYear.set(newValue);
    }
    private __selMonth: ObservedPropertySimplePU<number>;
    get selMonth() {
        return this.__selMonth.get();
    }
    set selMonth(newValue: number) {
        this.__selMonth.set(newValue);
    }
    private __selDay: ObservedPropertySimplePU<number>;
    get selDay() {
        return this.__selDay.get();
    }
    set selDay(newValue: number) {
        this.__selDay.set(newValue);
    }
    // 农历（v1.3.6）：0=公历 1=农历；农历生日按"只过第一个常规月"换算
    private __formCalendar: ObservedPropertySimplePU<number>;
    get formCalendar() {
        return this.__formCalendar.get();
    }
    set formCalendar(newValue: number) {
        this.__formCalendar.set(newValue);
    }
    private __selLunarYear: ObservedPropertySimplePU<number>;
    get selLunarYear() {
        return this.__selLunarYear.get();
    }
    set selLunarYear(newValue: number) {
        this.__selLunarYear.set(newValue);
    }
    private __selLunarMonth: ObservedPropertySimplePU<number>;
    get selLunarMonth() {
        return this.__selLunarMonth.get();
    }
    set selLunarMonth(newValue: number) {
        this.__selLunarMonth.set(newValue);
    }
    private __selLunarDay: ObservedPropertySimplePU<number>;
    get selLunarDay() {
        return this.__selLunarDay.get();
    }
    set selLunarDay(newValue: number) {
        this.__selLunarDay.set(newValue);
    }
    private context: common.UIAbilityContext;
    private privacyUrl: string;
    private pinTimer: number;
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
                this.events = list.slice().sort((a: CountdownEvent, b: CountdownEvent) => a.targetDate.localeCompare(b.targetDate));
            }
        }
        catch (err) {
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
            }
            else if (this.newCatName.trim().length === 0) {
                this.catMsg = '请输入分类名称';
            }
            else if (this.newCatName.trim().length > CUSTOM_CATEGORY_NAME_MAX) {
                this.catMsg = `名称不超过 ${CUSTOM_CATEGORY_NAME_MAX} 个字`;
            }
            else {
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
        }
        catch (err) {
            // Previewer 环境无法退出，忽略
        }
    }
    openPrivacyLink(): void {
        try {
            this.context.openLink(this.privacyUrl);
        }
        catch (err) {
            // Previewer 环境无法跳转，忽略
        }
    }
    /**
     * 过滤 + 排序后的展示列表（逻辑见 model/EventQuery）
     */
    visibleEvents(): CountdownEvent[] {
        return filterAndSort(this.events, this.filter, this.keyword, this.sortBy);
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
        // 记下旧提醒 id：编辑时需要先取消旧提醒再重新安排
        let oldReminderId = 0;
        if (editing) {
            savedId = this.editingId;
            const prev = this.events.find((e: CountdownEvent) => e.id === this.editingId);
            oldReminderId = prev !== undefined ? prev.reminderId : 0;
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
                updated.remindMode = this.formRemind;
                updated.reminderId = 0;
                this.applyCalendarFields(updated);
                return updated;
            });
        }
        else {
            const e = new CountdownEvent();
            e.id = Date.now().toString();
            e.name = name;
            e.targetDate = dateStr;
            e.category = this.formCategory;
            e.note = this.formNote.trim();
            e.repeatYearly = this.formRepeat;
            e.remindMode = this.formRemind;
            e.pinned = false;
            e.createdAt = Date.now();
            this.applyCalendarFields(e);
            savedId = e.id;
            this.events = this.events.concat(e);
        }
        this.closePanel();
        // 同步系统提醒：取消旧提醒 → 按新模式重新安排
        await ReminderScheduler.cancel(oldReminderId);
        const saved = this.events.find((e: CountdownEvent) => e.id === savedId);
        if (saved !== undefined && saved.remindMode > 0) {
            const rid = await ReminderScheduler.scheduleFor(this.context, saved);
            saved.reminderId = rid;
        }
        await EventStore.save(this.context, this.events);
        await CardSync.updateAllCards(this.context, this.events);
    }
    async deleteEvent(item: CountdownEvent): Promise<void> {
        this.events = this.events.filter((e: CountdownEvent) => e.id !== item.id);
        await ReminderScheduler.cancel(item.reminderId);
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
        this.formRemind = item.remindMode;
        this.formCalendar = item.calendarType === 1 ? 1 : 0;
        if (this.formCalendar === 1 && item.lunarMonth >= 1 && item.lunarDay >= 1) {
            const bornLunar = lunarSelectionFromSolar(Number(item.targetDate.substring(0, 4)), Number(item.targetDate.substring(5, 7)), Number(item.targetDate.substring(8, 10)));
            this.selLunarYear = bornLunar !== null ? bornLunar.year : new Date().getFullYear();
            this.selLunarMonth = item.lunarMonth;
            this.selLunarDay = item.lunarDay;
        }
        else {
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
        }
        else {
            this.selLunarYear = today.getFullYear();
            this.selLunarMonth = 1;
            this.selLunarDay = 1;
        }
    }
    // ---------- 日子详情：清单 + 里程碑 + 分享图 ----------
    openDetail(item: CountdownEvent): void {
        this.detailId = item.id;
        this.detailEv = item;
        this.detailItems = item.items.map((it: ChecklistItem): ChecklistItem => {
            const c: ChecklistItem = { text: it.text, done: it.done };
            return c;
        });
        this.newItemText = '';
    }
    closeDetail(): void {
        this.detailId = '';
        this.detailItems = [];
        this.newItemText = '';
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
        }
        catch (err) {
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
        }
        catch (err) {
            this.backupMsg = '导出失败，请重试';
        }
    }
    async importAll(): Promise<void> {
        try {
            const msg = await DataBackup.importData(this.context);
            this.backupMsg = msg;
            if (msg.startsWith('导入完成')) {
                await this.reload();
                // 导入后按新模式重排全部提醒
                for (const e of this.events) {
                    if (e.remindMode > 0) {
                        const rid = await ReminderScheduler.scheduleFor(this.context, e);
                        e.reminderId = rid;
                    }
                }
                await EventStore.save(this.context, this.events);
            }
        }
        catch (err) {
            this.backupMsg = '导入失败，请重试';
        }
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
        }
        catch (err) {
            this.getUIContext().getPromptAction().showToast({ message: '设置失败，请重试' });
        }
    }
    async removeBackground(): Promise<void> {
        if (this.detailEv.background.length > 0) {
            try {
                fileIo.unlinkSync(this.detailEv.background);
            }
            catch (err) {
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
                const sel = lunarSelectionFromSolar(this.pickedDate.getFullYear(), this.pickedDate.getMonth() + 1, this.pickedDate.getDate());
                this.selLunarYear = sel !== null ? sel.year : new Date().getFullYear();
            }
            else {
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
        }
        else {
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
        }
        else {
            e.calendarType = 0;
            e.lunarMonth = 0;
            e.lunarDay = 0;
            e.lunarIsLeap = false;
        }
    }
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.BottomEnd });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#F5F6F8');
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 顶部标题 + 工具条 ----------
            Row.create();
            // ---------- 顶部标题 + 工具条 ----------
            Row.width('100%');
            // ---------- 顶部标题 + 工具条 ----------
            Row.padding({ left: 20, right: 12, top: 16, bottom: 4 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 2 });
            Column.alignItems(HorizontalAlign.Start);
            Column.layoutWeight(1);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('记得那天');
            Text.fontSize(26);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.summaryText());
            Text.fontSize(12);
            Text.fontColor('#666666');
            Text.maxLines(1);
            Text.textOverflow({ overflow: TextOverflow.Ellipsis });
        }, Text);
        Text.pop();
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('历史');
            Text.fontSize(13);
            Text.fontColor('#2B6CB0');
            Text.padding({ left: 8, right: 8, top: 6, bottom: 6 });
            Text.onClick(() => {
                this.showHistory = true;
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('设置');
            Text.fontSize(13);
            Text.fontColor('#2B6CB0');
            Text.padding({ left: 8, right: 4, top: 6, bottom: 6 });
            Text.onClick(() => {
                this.openSettings();
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('统计');
            Text.fontSize(13);
            Text.fontColor('#2B6CB0');
            Text.padding({ left: 8, right: 8, top: 6, bottom: 6 });
            Text.onClick(() => {
                this.showStats = true;
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.showSearch ? '取消' : '搜索');
            Text.fontSize(13);
            Text.fontColor('#2B6CB0');
            Text.padding({ left: 8, right: 8, top: 6, bottom: 6 });
            Text.onClick(() => {
                this.showSearch = !this.showSearch;
                if (!this.showSearch) {
                    this.keyword = '';
                }
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.sortBy === 'date' ? '按日期' : '按添加');
            Text.fontSize(13);
            Text.fontColor('#2B6CB0');
            Text.padding({ left: 8, right: 4, top: 6, bottom: 6 });
            Text.onClick(() => {
                this.sortBy = this.sortBy === 'date' ? 'created' : 'date';
            });
        }, Text);
        Text.pop();
        // ---------- 顶部标题 + 工具条 ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.showSearch) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        TextInput.create({ placeholder: '搜索名称或备注', text: this.keyword });
                        TextInput.height(40);
                        TextInput.placeholderColor('#666666');
                        TextInput.placeholderFont({ size: 14 });
                        TextInput.fontColor('#1F2328');
                        TextInput.backgroundColor('#FFFFFF');
                        TextInput.borderRadius(10);
                        TextInput.padding({ left: 12, right: 12 });
                        TextInput.margin({ left: 16, right: 16, top: 6 });
                        TextInput.onChange((value: string) => {
                            this.keyword = value;
                        });
                    }, TextInput);
                });
            }
            // ---------- 分类筛选 ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 分类筛选 ----------
            Scroll.create();
            // ---------- 分类筛选 ----------
            Scroll.scrollable(ScrollDirection.Horizontal);
            // ---------- 分类筛选 ----------
            Scroll.scrollBar(BarState.Off);
            // ---------- 分类筛选 ----------
            Scroll.width('100%');
            // ---------- 分类筛选 ----------
            Scroll.height(46);
            // ---------- 分类筛选 ----------
            Scroll.align(Alignment.Start);
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 8 });
            Row.padding({ left: 16, right: 16 });
        }, Row);
        this.CategoryChip.bind(this)(makeBuilderParameterProxy("CategoryChip", { key: () => 'all', label: () => '全部', emoji: () => '📋' }));
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const c = _item;
                this.CategoryChip.bind(this)(makeBuilderParameterProxy("CategoryChip", { key: () => c.key, label: () => c.label, emoji: () => c.emoji }));
            };
            this.forEachUpdateFunction(elmtId, this.allCats(), forEachItemGenFunction, (c: CategoryOption) => c.key, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        // ---------- 分类筛选 ----------
        Scroll.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 列表 ----------
            if (this.visibleEvents().length === 0 && !this.showPanel) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Column.create({ space: 10 });
                        Column.width('100%');
                        Column.layoutWeight(1);
                        Column.justifyContent(FlexAlign.Center);
                    }, Column);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.events.length === 0 ? '📅' : '🔍');
                        Text.fontSize(52);
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.events.length === 0 ? '还没有任何倒数日' : '没有符合条件的日子');
                        Text.fontSize(16);
                        Text.fontColor('#444444');
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.events.length === 0 ? '点击右下角 + 添加第一个重要日子' : '试试换个分类或关键词');
                        Text.fontSize(13);
                        Text.fontColor('#666666');
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        If.create();
                        if (this.events.length === 0) {
                            this.ifElseBranchUpdateFunction(0, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Column.create({ space: 6 });
                                    Column.margin({ top: 8 });
                                }, Column);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('✅ 准备清单    🏅 里程碑    🖼️ 分享卡片');
                                    Text.fontSize(12);
                                    Text.fontColor('#2B6CB0');
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('🔔 到点提醒    🧧 节日模板    🧮 日期计算器');
                                    Text.fontSize(12);
                                    Text.fontColor('#2B6CB0');
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('📅 历史今天    🏷️ 自定义分类    📊 桌面卡片');
                                    Text.fontSize(12);
                                    Text.fontColor('#2B6CB0');
                                }, Text);
                                Text.pop();
                                Column.pop();
                            });
                        }
                        else {
                            this.ifElseBranchUpdateFunction(1, () => {
                            });
                        }
                    }, If);
                    If.pop();
                    Column.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        List.create({ space: 10 });
                        List.layoutWeight(1);
                        List.width('100%');
                        List.padding({ left: 16, right: 16, bottom: 8 });
                    }, List);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        ForEach.create();
                        const forEachItemGenFunction = _item => {
                            const item = _item;
                            {
                                const itemCreation = (elmtId, isInitialRender) => {
                                    ViewStackProcessor.StartGetAccessRecordingFor(elmtId);
                                    itemCreation2(elmtId, isInitialRender);
                                    if (!isInitialRender) {
                                        ListItem.pop();
                                    }
                                    ViewStackProcessor.StopGetAccessRecording();
                                };
                                const itemCreation2 = (elmtId, isInitialRender) => {
                                    ListItem.create(deepRenderFunction, true);
                                    ListItem.swipeAction({ start: this.PinButton.bind(this, item), end: this.DeleteButton.bind(this, item) });
                                };
                                const deepRenderFunction = (elmtId, isInitialRender) => {
                                    itemCreation(elmtId, isInitialRender);
                                    this.EventCard.bind(this)(item);
                                    ListItem.pop();
                                };
                                this.observeComponentCreation2(itemCreation2, ListItem);
                                ListItem.pop();
                            }
                        };
                        this.forEachUpdateFunction(elmtId, this.visibleEvents(), forEachItemGenFunction, (item: CountdownEvent) => `${item.id}-${item.pinned}-${item.targetDate}-${item.name}-${item.category}-${item.items.length}`, false, false);
                    }, ForEach);
                    ForEach.pop();
                    List.pop();
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
            Row.justifyContent(FlexAlign.Center);
            Row.padding({ top: 6, bottom: 10 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('关于与隐私声明');
            Text.fontSize(12);
            Text.fontColor('#666666');
            Text.onClick(() => {
                this.openPrivacyLink();
            });
        }, Text);
        Text.pop();
        Row.pop();
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('+');
            Button.width(56);
            Button.height(56);
            Button.fontSize(28);
            Button.type(ButtonType.Circle);
            Button.backgroundColor('#2B6CB0');
            Button.margin(20);
            Button.onClick(() => {
                this.openCreate();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 添加 / 编辑面板 ----------
            if (this.showPanel) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.EditPanel.bind(this)();
                });
            }
            // ---------- 数据概览 ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 数据概览 ----------
            if (this.showStats) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.StatsDialog.bind(this)();
                });
            }
            // ---------- 日子详情（清单 / 里程碑 / 分享图） ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 日子详情（清单 / 里程碑 / 分享图） ----------
            if (this.detailId.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.DetailDialog.bind(this)();
                });
            }
            // ---------- 首次启动隐私弹窗 ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 首次启动隐私弹窗 ----------
            if (this.showPrivacy) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.PrivacyDialog.bind(this)();
                });
            }
            // ---------- 首次使用功能导览 ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 首次使用功能导览 ----------
            if (this.showGuide) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.GuideDialog.bind(this)();
                });
            }
            // ---------- 隐私锁（最顶层，锁定时遮挡全部内容） ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 隐私锁（最顶层，锁定时遮挡全部内容） ----------
            if (this.appLocked) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.LockDialog.bind(this)();
                });
            }
            // ---------- 设置 ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 设置 ----------
            if (this.showSettings) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.SettingsDialog.bind(this)();
                });
            }
            // ---------- 隐私锁设置（PIN 设置/修改/关闭） ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 隐私锁设置（PIN 设置/修改/关闭） ----------
            if (this.showPinSheet) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.PinSheet.bind(this)();
                });
            }
            // ---------- 日期计算器 ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 日期计算器 ----------
            if (this.showCalc) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.CalcDialog.bind(this)();
                });
            }
            // ---------- 历史上的今天（v1.3.5） ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 历史上的今天（v1.3.5） ----------
            if (this.showHistory) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.HistoryDialog.bind(this)();
                });
            }
            // ---------- 自定义分类管理（v1.3.5） ----------
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // ---------- 自定义分类管理（v1.3.5） ----------
            if (this.showCatDialog) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.CatDialog.bind(this)();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        Stack.pop();
    }
    CategoryChip($$: ChipParam, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 4 });
            Row.padding({ left: 12, right: 12, top: 7, bottom: 7 });
            Row.borderRadius(16);
            Row.backgroundColor(this.filter === $$.key ? '#2B6CB0' : '#FFFFFF');
            Row.onClick(() => {
                this.filter = $$.key;
            });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create($$.emoji);
            Text.fontSize(13);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create($$.label);
            Text.fontSize(13);
            Text.fontColor(this.filter === $$.key ? '#FFFFFF' : '#333333');
        }, Text);
        Text.pop();
        Row.pop();
    }
    StepCell($$: StepCellParam, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 4 });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('▲');
            Button.width(64);
            Button.height(30);
            Button.fontSize(14);
            Button.type(ButtonType.Normal);
            Button.borderRadius(8);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#222222');
            Button.onClick(() => {
                this.stepDate($$.label, 1);
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`${$$.value} ${$$.label}`);
            Text.fontSize(17);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor('#1F2328');
            Text.backgroundColor('#F1F3F5');
            Text.borderRadius(8);
            Text.padding({ left: 10, right: 10, top: 6, bottom: 6 });
            Text.minFontSize(13);
            Text.maxFontSize(17);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('▼');
            Button.width(64);
            Button.height(30);
            Button.fontSize(14);
            Button.type(ButtonType.Normal);
            Button.borderRadius(8);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#222222');
            Button.onClick(() => {
                this.stepDate($$.label, -1);
            });
        }, Button);
        Button.pop();
        Column.pop();
    }
    DateStepper(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 10 });
            Row.width('100%');
            Row.justifyContent(FlexAlign.Center);
        }, Row);
        this.StepCell.bind(this)(makeBuilderParameterProxy("StepCell", { label: () => '年', value: () => (this["__selYear"] ? this["__selYear"] : this["selYear"]) }));
        this.StepCell.bind(this)(makeBuilderParameterProxy("StepCell", { label: () => '月', value: () => (this["__selMonth"] ? this["__selMonth"] : this["selMonth"]) }));
        this.StepCell.bind(this)(makeBuilderParameterProxy("StepCell", { label: () => '日', value: () => (this["__selDay"] ? this["__selDay"] : this["selDay"]) }));
        Row.pop();
    }
    LunarStepCell($$: LunarCellParam, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 4 });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('▲');
            Button.width(64);
            Button.height(30);
            Button.fontSize(14);
            Button.type(ButtonType.Normal);
            Button.borderRadius(8);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#222222');
            Button.onClick(() => {
                this.stepLunar($$.label, 1);
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create($$.display);
            Text.fontSize(16);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor('#1F2328');
            Text.backgroundColor('#F1F3F5');
            Text.borderRadius(8);
            Text.padding({ left: 10, right: 10, top: 6, bottom: 6 });
            Text.minFontSize(12);
            Text.maxFontSize(16);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('▼');
            Button.width(64);
            Button.height(30);
            Button.fontSize(14);
            Button.type(ButtonType.Normal);
            Button.borderRadius(8);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#222222');
            Button.onClick(() => {
                this.stepLunar($$.label, -1);
            });
        }, Button);
        Button.pop();
        Column.pop();
    }
    LunarStepper(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 6 });
            Column.width('100%');
            Column.alignItems(HorizontalAlign.Center);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 10 });
            Row.width('100%');
            Row.justifyContent(FlexAlign.Center);
        }, Row);
        this.LunarStepCell.bind(this)(makeBuilderParameterProxy("LunarStepCell", { display: () => `${this.selLunarYear} 年`, label: () => '年' }));
        this.LunarStepCell.bind(this)(makeBuilderParameterProxy("LunarStepCell", { display: () => `${lunarMonthText(this.selLunarMonth)}月`, label: () => '月' }));
        this.LunarStepCell.bind(this)(makeBuilderParameterProxy("LunarStepCell", { display: () => lunarDayText(this.selLunarDay), label: () => '日' }));
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`${this.lunarSelLabel()} · ${this.lunarPreview()}`);
            Text.fontSize(12);
            Text.fontColor('#2B6CB0');
            Text.maxLines(1);
            Text.textOverflow({ overflow: TextOverflow.Ellipsis });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.formRepeat ? '年份为出生/起始年，月日每年沿用' : '不重复的农历日期不能早于今天');
            Text.fontSize(11);
            Text.fontColor('#8A8F98');
        }, Text);
        Text.pop();
        Column.pop();
    }
    EditPanel(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Bottom });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#66000000');
            Column.onClick(() => {
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('100%');
            Column.padding({ left: 16, right: 16, top: 16, bottom: 24 });
            Column.backgroundColor(Color.White);
            Column.borderRadius({ topLeft: 18, topRight: 18 });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.editingId.length > 0 ? '编辑日子' : '添加日子');
            Text.fontSize(17);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('关闭');
            Text.fontSize(14);
            Text.fontColor('#666666');
            Text.padding(4);
            Text.onClick(() => {
                this.closePanel();
            });
        }, Text);
        Text.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 模板快加 ----------
            Scroll.create();
            // ---------- 模板快加 ----------
            Scroll.scrollable(ScrollDirection.Horizontal);
            // ---------- 模板快加 ----------
            Scroll.scrollBar(BarState.Off);
            // ---------- 模板快加 ----------
            Scroll.width('100%');
            // ---------- 模板快加 ----------
            Scroll.height(36);
            // ---------- 模板快加 ----------
            Scroll.align(Alignment.Start);
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 8 });
            Row.padding({ left: 2, right: 2 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const t = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Row.create({ space: 4 });
                    Row.padding({ left: 10, right: 10, top: 6, bottom: 6 });
                    Row.borderRadius(14);
                    Row.backgroundColor('#F1F3F5');
                    Row.onClick(() => {
                        this.applyTemplate(t);
                    });
                }, Row);
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(t.emoji);
                    Text.fontSize(13);
                }, Text);
                Text.pop();
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(t.name);
                    Text.fontSize(13);
                    Text.fontColor('#333333');
                }, Text);
                Text.pop();
                Row.pop();
            };
            this.forEachUpdateFunction(elmtId, DAY_TEMPLATES, forEachItemGenFunction, (t: DayTemplate) => t.key, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        // ---------- 模板快加 ----------
        Scroll.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Scroll.create();
            Scroll.constraintSize({ maxHeight: 360 });
            Scroll.scrollBar(BarState.Off);
            Scroll.width('100%');
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('100%');
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '事件名称，如：妈妈的生日', text: this.formName });
            TextInput.height(44);
            TextInput.placeholderColor('#666666');
            TextInput.placeholderFont({ size: 15 });
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.formName = value;
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
            Row.alignItems(VerticalAlign.Top);
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('分类');
            Text.fontSize(13);
            Text.fontColor('#666666');
            Text.width(48);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Flex.create({ wrap: FlexWrap.Wrap });
            Flex.layoutWeight(1);
        }, Flex);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const c = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(`${c.emoji} ${c.label}`);
                    Text.fontSize(12);
                    Text.fontColor(this.formCategory === c.key ? '#FFFFFF' : '#333333');
                    Text.backgroundColor(this.formCategory === c.key ? '#2B6CB0' : '#F1F3F5');
                    Text.padding({ left: 10, right: 10, top: 6, bottom: 6 });
                    Text.borderRadius(14);
                    Text.margin({ right: 8, bottom: 6 });
                    Text.onClick(() => {
                        this.formCategory = c.key;
                    });
                }, Text);
                Text.pop();
            };
            this.forEachUpdateFunction(elmtId, this.allCats(), forEachItemGenFunction, (c: CategoryOption) => c.key, false, false);
        }, ForEach);
        ForEach.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.customCats.length < CUSTOM_CATEGORY_LIMIT) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('＋ 新分类');
                        Text.fontSize(12);
                        Text.fontColor('#2B6CB0');
                        Text.backgroundColor('#E6F0FA');
                        Text.padding({ left: 10, right: 10, top: 6, bottom: 6 });
                        Text.borderRadius(14);
                        Text.margin({ right: 8, bottom: 6 });
                        Text.onClick(() => {
                            this.newCatName = '';
                            this.catMsg = '';
                            this.showCatDialog = true;
                        });
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        Flex.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 公历 / 农历 切换
            Row.create();
            // 公历 / 农历 切换
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('历法');
            Text.fontSize(13);
            Text.fontColor('#666666');
            Text.width(48);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 8 });
            Row.layoutWeight(1);
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('公历');
            Text.fontSize(12);
            Text.fontColor(this.formCalendar === 0 ? '#FFFFFF' : '#333333');
            Text.backgroundColor(this.formCalendar === 0 ? '#2B6CB0' : '#F1F3F5');
            Text.padding({ left: 12, right: 12, top: 6, bottom: 6 });
            Text.borderRadius(14);
            Text.onClick(() => {
                this.switchCalendar(0);
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('农历');
            Text.fontSize(12);
            Text.fontColor(this.formCalendar === 1 ? '#FFFFFF' : '#333333');
            Text.backgroundColor(this.formCalendar === 1 ? '#2B6CB0' : '#F1F3F5');
            Text.padding({ left: 12, right: 12, top: 6, bottom: 6 });
            Text.borderRadius(14);
            Text.onClick(() => {
                this.switchCalendar(1);
            });
        }, Text);
        Text.pop();
        Row.pop();
        // 公历 / 农历 切换
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.formCalendar === 1) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.LunarStepper.bind(this)();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                    this.DateStepper.bind(this)();
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '备注（可选），如：记得买蛋糕', text: this.formNote });
            TextInput.height(44);
            TextInput.placeholderColor('#666666');
            TextInput.placeholderFont({ size: 15 });
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.formNote = value;
            });
        }, TextInput);
        Column.pop();
        Scroll.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 固定区：每年重复 / 提醒（不随历法切换或滚动被挤出可视区） ----------
            Row.create();
            // ---------- 固定区：每年重复 / 提醒（不随历法切换或滚动被挤出可视区） ----------
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 2 });
            Column.alignItems(HorizontalAlign.Start);
            Column.layoutWeight(1);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('每年重复');
            Text.fontSize(14);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('生日、纪念日过完自动滚到明年');
            Text.fontSize(11);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Toggle.create({ type: ToggleType.Switch, isOn: this.formRepeat });
            Toggle.selectedColor('#2B6CB0');
            Toggle.onChange((isOn: boolean) => {
                this.formRepeat = isOn;
            });
        }, Toggle);
        Toggle.pop();
        // ---------- 固定区：每年重复 / 提醒（不随历法切换或滚动被挤出可视区） ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 2 });
            Column.alignItems(HorizontalAlign.Start);
            Column.layoutWeight(1);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('提醒');
            Text.fontSize(14);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('系统本地通知，当天上午 9 点送达');
            Text.fontSize(11);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const o = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(o.label);
                    Text.fontSize(12);
                    Text.fontColor(this.formRemind === o.key ? '#FFFFFF' : '#333333');
                    Text.backgroundColor(this.formRemind === o.key ? '#2B6CB0' : '#F1F3F5');
                    Text.padding({ left: 8, right: 8, top: 5, bottom: 5 });
                    Text.borderRadius(12);
                    Text.onClick(() => {
                        this.formRemind = o.key;
                    });
                }, Text);
                Text.pop();
            };
            this.forEachUpdateFunction(elmtId, REMIND_OPTIONS, forEachItemGenFunction, (o: RemindOption) => o.key.toString(), false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(this.editingId.length > 0 ? '保存修改' : '保存倒数日');
            Button.width('100%');
            Button.height(44);
            Button.backgroundColor('#2B6CB0');
            Button.enabled(this.formName.trim().length > 0);
            Button.opacity(this.formName.trim().length > 0 ? 1 : 0.45);
            Button.onClick(() => {
                this.saveEvent();
            });
        }, Button);
        Button.pop();
        Column.pop();
        Stack.pop();
    }
    PrivacyLine(text: string, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
            Row.alignItems(VerticalAlign.Top);
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('·');
            Text.fontSize(14);
            Text.fontColor('#444444');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(text);
            Text.fontSize(13);
            Text.fontColor('#444444');
            Text.layoutWeight(1);
        }, Text);
        Text.pop();
        Row.pop();
    }
    StatsRow(label: string, value: number, accent: string, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(label);
            Text.fontSize(13);
            Text.fontColor('#444444');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`${value}`);
            Text.fontSize(20);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor(accent);
        }, Text);
        Text.pop();
        Row.pop();
    }
    StatsDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                this.showStats = false;
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('88%');
            Column.padding(20);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('数据概览');
            Text.fontSize(18);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.events.length === 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('还没有记录，先添加一个重要日子吧');
                        Text.fontSize(13);
                        Text.fontColor('#666666');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Column.create({ space: 10 });
                        Column.width('100%');
                        Column.padding(12);
                        Column.backgroundColor('#F5F6F8');
                        Column.borderRadius(10);
                    }, Column);
                    this.StatsRow.bind(this)('进行中（含今天）', this.stats().ongoing, '#185FA5');
                    this.StatsRow.bind(this)('30 天内到来', this.stats().within30, '#8F5A00');
                    this.StatsRow.bind(this)('已过期', this.stats().overdue, '#666666');
                    this.StatsRow.bind(this)('已开启提醒', this.stats().withReminder, '#2B6CB0');
                    Column.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Divider.create();
                        Divider.color('#E8EAED');
                    }, Divider);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Column.create({ space: 8 });
                        Column.width('100%');
                        Column.alignItems(HorizontalAlign.Start);
                    }, Column);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        ForEach.create();
                        const forEachItemGenFunction = _item => {
                            const c = _item;
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Row.create({ space: 6 });
                                Row.width('100%');
                            }, Row);
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(c.emoji);
                                Text.fontSize(13);
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(c.label);
                                Text.fontSize(13);
                                Text.fontColor('#444444');
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Blank.create();
                            }, Blank);
                            Blank.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(`${this.catUsageCount(c.key)} 个`);
                                Text.fontSize(13);
                                Text.fontColor('#666666');
                            }, Text);
                            Text.pop();
                            Row.pop();
                        };
                        this.forEachUpdateFunction(elmtId, this.allCats(), forEachItemGenFunction, (c: CategoryOption) => c.key, false, false);
                    }, ForEach);
                    ForEach.pop();
                    Column.pop();
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // 那年今天：过去的这一天发生过什么
            if (this.todayMemories().length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Divider.create();
                        Divider.color('#E8EAED');
                    }, Divider);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Column.create({ space: 6 });
                        Column.width('100%');
                        Column.alignItems(HorizontalAlign.Start);
                    }, Column);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('那年今天');
                        Text.fontSize(14);
                        Text.fontWeight(FontWeight.Medium);
                        Text.fontColor('#1F2328');
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        ForEach.create();
                        const forEachItemGenFunction = _item => {
                            const e = _item;
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Row.create({ space: 6 });
                                Row.width('100%');
                            }, Row);
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(optionOf(e.category, this.customCats).emoji);
                                Text.fontSize(13);
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(e.name);
                                Text.fontSize(13);
                                Text.fontColor('#444444');
                                Text.layoutWeight(1);
                                Text.maxLines(1);
                                Text.textOverflow({ overflow: TextOverflow.Ellipsis });
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(`${elapsedDays(e)} 天前`);
                                Text.fontSize(12);
                                Text.fontColor('#8F5A00');
                            }, Text);
                            Text.pop();
                            Row.pop();
                        };
                        this.forEachUpdateFunction(elmtId, this.todayMemories(), forEachItemGenFunction, (e: CountdownEvent) => e.id, false, false);
                    }, ForEach);
                    ForEach.pop();
                    Column.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('关闭');
            Button.width('100%');
            Button.height(40);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.showStats = false;
            });
        }, Button);
        Button.pop();
        Column.pop();
        Stack.pop();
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
    HistoryDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                this.showHistory = false;
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('88%');
            Column.padding(20);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`历史上的今天 · ${historyTitle(new Date())}`);
            Text.fontSize(18);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('你的记忆与人类历史，在同一天交汇');
            Text.fontSize(12);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Scroll.create();
            Scroll.scrollBar(BarState.Off);
            Scroll.align(Alignment.TopStart);
            Scroll.constraintSize({ maxHeight: 340 });
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 8 });
            Column.width('100%');
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const t = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Row.create({ space: 10 });
                    Row.width('100%');
                    Row.alignItems(VerticalAlign.Top);
                }, Row);
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(historyYearText(t.year));
                    Text.fontSize(13);
                    Text.fontWeight(FontWeight.Medium);
                    Text.fontColor('#2B6CB0');
                    Text.width(72);
                }, Text);
                Text.pop();
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    If.create();
                    if (t.kind === 0) {
                        this.ifElseBranchUpdateFunction(0, () => {
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Column.create({ space: 3 });
                                Column.alignItems(HorizontalAlign.Start);
                                Column.layoutWeight(1);
                                Column.backgroundColor('#E6F0FA');
                                Column.borderRadius(10);
                                Column.border({ width: 0.5, color: '#2B6CB0' });
                                Column.padding({ left: 10, right: 10, top: 8, bottom: 8 });
                                Column.onClick(() => {
                                    this.openTimelineDetail(t.refId);
                                });
                            }, Column);
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Row.create({ space: 6 });
                            }, Row);
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create('我的');
                                Text.fontSize(10);
                                Text.fontColor('#185FA5');
                                Text.backgroundColor('#FFFFFF');
                                Text.border({ width: 0.5, color: '#185FA5' });
                                Text.borderRadius(4);
                                Text.padding({ left: 5, right: 5, top: 1, bottom: 1 });
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(t.title);
                                Text.fontSize(13);
                                Text.fontWeight(FontWeight.Medium);
                                Text.fontColor('#1F2328');
                                Text.maxLines(1);
                                Text.textOverflow({ overflow: TextOverflow.Ellipsis });
                            }, Text);
                            Text.pop();
                            Row.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(t.sub);
                                Text.fontSize(11);
                                Text.fontColor('#666666');
                                Text.maxLines(1);
                                Text.textOverflow({ overflow: TextOverflow.Ellipsis });
                            }, Text);
                            Text.pop();
                            Column.pop();
                        });
                    }
                    else {
                        this.ifElseBranchUpdateFunction(1, () => {
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(t.title);
                                Text.fontSize(13);
                                Text.fontColor('#444444');
                                Text.layoutWeight(1);
                                Text.backgroundColor('#F5F6F8');
                                Text.borderRadius(10);
                                Text.padding({ left: 10, right: 10, top: 8, bottom: 8 });
                            }, Text);
                            Text.pop();
                        });
                    }
                }, If);
                If.pop();
                Row.pop();
            };
            this.forEachUpdateFunction(elmtId, this.todayTimeline(), forEachItemGenFunction, (t: TodayItem) => `${t.kind}-${t.refId}-${t.year}-${t.title}`, false, false);
        }, ForEach);
        ForEach.pop();
        Column.pop();
        Scroll.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.todayTimeline().length === 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('这一天还没有故事。添加过去的日子后，这里会浮现你的回忆');
                        Text.fontSize(13);
                        Text.fontColor('#666666');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('关闭');
            Button.width('100%');
            Button.height(40);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.showHistory = false;
            });
        }, Button);
        Button.pop();
        Column.pop();
        Stack.pop();
    }
    /**
     * 自定义分类管理（v1.3.5）：新建 / 删除自建分类
     */
    CatDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                this.showCatDialog = false;
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('88%');
            Column.padding(20);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('自定义分类');
            Text.fontSize(18);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: `分类名称（${CUSTOM_CATEGORY_NAME_MAX} 字以内）`, text: this.newCatName });
            TextInput.height(42);
            TextInput.placeholderColor('#666666');
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.newCatName = value;
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.catMsg.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.catMsg);
                        Text.fontSize(12);
                        Text.fontColor('#C0392B');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.customCats.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Column.create({ space: 6 });
                        Column.width('100%');
                        Column.alignItems(HorizontalAlign.Start);
                    }, Column);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        ForEach.create();
                        const forEachItemGenFunction = _item => {
                            const c = _item;
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Row.create({ space: 6 });
                                Row.width('100%');
                            }, Row);
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(`${c.emoji} ${c.label}`);
                                Text.fontSize(13);
                                Text.fontColor('#444444');
                                Text.layoutWeight(1);
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create('✕');
                                Text.fontSize(14);
                                Text.fontColor('#C0392B');
                                Text.padding(6);
                                Text.onClick(() => {
                                    this.deleteCustomCat(c.key);
                                });
                            }, Text);
                            Text.pop();
                            Row.pop();
                        };
                        this.forEachUpdateFunction(elmtId, this.customCats, forEachItemGenFunction, (c: CategoryOption) => c.key, false, false);
                    }, ForEach);
                    ForEach.pop();
                    Column.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('还没有自建分类。创建后可在筛选和添加事件时使用');
                        Text.fontSize(12);
                        Text.fontColor('#666666');
                    }, Text);
                    Text.pop();
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 10 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('取消');
            Button.layoutWeight(1);
            Button.height(40);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.showCatDialog = false;
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('保存');
            Button.layoutWeight(1);
            Button.height(40);
            Button.backgroundColor('#2B6CB0');
            Button.fontColor(Color.White);
            Button.onClick(() => {
                this.addCustomCat();
            });
        }, Button);
        Button.pop();
        Row.pop();
        Column.pop();
        Stack.pop();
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
    PinSheet(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                this.closePinSheet();
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('84%');
            Column.padding(20);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.pinTitle());
            Text.fontSize(17);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.pinSubtitle());
            Text.fontSize(12);
            Text.fontColor('#666666');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '输入 4 位数字', text: this.pinField });
            TextInput.type(InputType.Password);
            TextInput.showPasswordIcon(false);
            TextInput.maxLength(PIN_LENGTH);
            TextInput.inputFilter('[0-9]');
            TextInput.textAlign(TextAlign.Center);
            TextInput.letterSpacing(10);
            TextInput.height(46);
            TextInput.width('100%');
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.pinField = normalizePin(value);
            });
            TextInput.onSubmit(() => {
                this.submitPin();
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.pinTip.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.pinTip);
                        Text.fontSize(12);
                        Text.fontColor(this.pinCountdown > 0 ? '#A32D2D' : '#8F5A00');
                        Text.width('100%');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(this.pinCountdown > 0 ? `${this.pinCountdown} 秒后可重试`
                : (this.pinStage === 3 ? '确认' : '下一步'));
            Button.width('100%');
            Button.height(44);
            Button.backgroundColor(this.pinCountdown > 0 ? '#B8C2CC' : '#2B6CB0');
            Button.enabled(this.pinCountdown === 0);
            Button.onClick(() => {
                this.submitPin();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('取消');
            Button.width('100%');
            Button.height(38);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.closePinSheet();
            });
        }, Button);
        Button.pop();
        Column.pop();
        Stack.pop();
    }
    SettingsDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                this.showSettings = false;
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('88%');
            Column.padding(20);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('设置');
            Text.fontSize(18);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 隐私锁
            Row.create();
            // 隐私锁
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 2 });
            Column.alignItems(HorizontalAlign.Start);
            Column.layoutWeight(1);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('隐私锁');
            Text.fontSize(14);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`启动需输入 ${PIN_LENGTH} 位数字 PIN，仅在本机以加盐摘要保存`);
            Text.fontSize(11);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Toggle.create({ type: ToggleType.Switch, isOn: this.lockSwitch });
            Toggle.selectedColor('#2B6CB0');
            Toggle.onChange((isOn: boolean) => {
                this.lockSwitch = isOn;
                if (isOn === this.lockOn) {
                    return;
                }
                // 开启需先设置 PIN、关闭需先验证原 PIN，成功后才真正写入状态
                this.openPinSheet(isOn ? 'enable' : 'disable');
            });
        }, Toggle);
        Toggle.pop();
        // 隐私锁
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.lockOn) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Row.create({ space: 8 });
                        Row.width('100%');
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(`连续输错 ${MAX_PIN_ATTEMPTS} 次将锁定 ${PIN_LOCK_SECONDS} 秒；设置中修改 PIN 需先验证原 PIN`);
                        Text.fontSize(11);
                        Text.fontColor('#666666');
                        Text.layoutWeight(1);
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Button.createWithLabel('修改 PIN');
                        Button.height(30);
                        Button.padding({ left: 12, right: 12 });
                        Button.fontSize(12);
                        Button.backgroundColor('#E8EAED');
                        Button.fontColor('#2B6CB0');
                        Button.onClick(() => {
                            this.openPinSheet('change');
                        });
                    }, Button);
                    Button.pop();
                    Row.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Divider.create();
            Divider.color('#E8EAED');
        }, Divider);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 数据备份
            Row.create({ space: 10 });
            // 数据备份
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('导出数据');
            Button.layoutWeight(1);
            Button.height(40);
            Button.backgroundColor('#2B6CB0');
            Button.onClick(() => {
                this.exportAll();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('导入数据');
            Button.layoutWeight(1);
            Button.height(40);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.importAll();
            });
        }, Button);
        Button.pop();
        // 数据备份
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.backupMsg.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.backupMsg);
                        Text.fontSize(12);
                        Text.fontColor('#2B6CB0');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('备份文件保存在你自己选择的位置，全程不上传任何服务器');
            Text.fontSize(11);
            Text.fontColor('#999999');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Divider.create();
            Divider.color('#E8EAED');
        }, Divider);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 日期计算器
            Button.createWithLabel('日期计算器');
            // 日期计算器
            Button.width('100%');
            // 日期计算器
            Button.height(40);
            // 日期计算器
            Button.backgroundColor('#E8EAED');
            // 日期计算器
            Button.fontColor('#333333');
            // 日期计算器
            Button.onClick(() => {
                this.showSettings = false;
                this.calcResult = '';
                this.showCalc = true;
            });
        }, Button);
        // 日期计算器
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('完成');
            Button.width('100%');
            Button.height(40);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.showSettings = false;
            });
        }, Button);
        Button.pop();
        Column.pop();
        Stack.pop();
    }
    CalcDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                this.showCalc = false;
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('88%');
            Column.padding(20);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('日期计算器');
            Text.fontSize(18);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '起始日期，如 2026-05-20', text: this.calcDateA });
            TextInput.height(40);
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.calcDateA = value;
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '结束日期，如 2026-10-01', text: this.calcDateB });
            TextInput.height(40);
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.calcDateB = value;
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '推算天数（可选，正=之后，负=之前）', text: this.calcDays });
            TextInput.type(InputType.Number);
            TextInput.height(40);
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.calcDays = value;
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('计算');
            Button.width('100%');
            Button.height(40);
            Button.backgroundColor('#2B6CB0');
            Button.onClick(() => {
                this.runCalc();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.calcResult.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.calcResult);
                        Text.fontSize(13);
                        Text.fontColor('#444444');
                        Text.width('100%');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('关闭');
            Button.width('100%');
            Button.height(40);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.showCalc = false;
            });
        }, Button);
        Button.pop();
        Column.pop();
        Stack.pop();
    }
    LockDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#F5F6F8');
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 14 });
            Column.width('100%');
            Column.alignItems(HorizontalAlign.Center);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('🔒');
            Text.fontSize(48);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('记得那天已锁定');
            Text.fontSize(17);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`输入 ${PIN_LENGTH} 位数字 PIN 继续`);
            Text.fontSize(12);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '输入 4 位数字', text: this.unlockInput });
            TextInput.type(InputType.Password);
            TextInput.showPasswordIcon(false);
            TextInput.maxLength(PIN_LENGTH);
            TextInput.inputFilter('[0-9]');
            TextInput.textAlign(TextAlign.Center);
            TextInput.letterSpacing(10);
            TextInput.width('70%');
            TextInput.height(44);
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#FFFFFF');
            TextInput.borderRadius(10);
            TextInput.padding({ left: 12, right: 12 });
            TextInput.onChange((value: string) => {
                this.unlockInput = normalizePin(value);
            });
            TextInput.onSubmit(() => {
                this.tryUnlock();
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.unlockTip.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.unlockTip);
                        Text.fontSize(12);
                        Text.fontColor('#A32D2D');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(this.pinCountdown > 0 ? `${this.pinCountdown} 秒后可重试` : '解锁');
            Button.width('70%');
            Button.height(44);
            Button.backgroundColor(this.pinCountdown > 0 ? '#B8C2CC' : '#2B6CB0');
            Button.enabled(this.pinCountdown === 0);
            Button.onClick(() => {
                this.tryUnlock();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('PIN 仅保存在本机，忘记后无法找回；卸载重装可重置，但会清空全部数据');
            Text.fontSize(11);
            Text.fontColor('#999999');
            Text.width('80%');
            Text.textAlign(TextAlign.Center);
        }, Text);
        Text.pop();
        Column.pop();
        Stack.pop();
    }
    GuideRow(emoji: string, title: string, desc: string, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 12 });
            Row.width('100%');
            Row.padding(10);
            Row.borderRadius(10);
            Row.backgroundColor('#F6F7F9');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(emoji);
            Text.fontSize(22);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 2 });
            Column.alignItems(HorizontalAlign.Start);
            Column.layoutWeight(1);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(title);
            Text.fontSize(14);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(desc);
            Text.fontSize(12);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        Column.pop();
        Row.pop();
    }
    GuideDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                // 点击遮罩不关闭：必须点按钮，保证用户看过功能介绍
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 14 });
            Column.width('86%');
            Column.padding(18);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('欢迎使用「记得那天」');
            Text.fontSize(18);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('不只是倒数日，还是你的日子管家');
            Text.fontSize(13);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Scroll.create();
            Scroll.scrollBar(BarState.Off);
            Scroll.width('100%');
            Scroll.constraintSize({ maxHeight: 380 });
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 8 });
            Column.width('100%');
        }, Column);
        this.GuideRow.bind(this)('✅', '事件准备清单', '给日子挂待办，勾选看准备进度');
        this.GuideRow.bind(this)('🏅', '里程碑时间轴', '恋爱 100 天、周年、宝宝满岁自动生成');
        this.GuideRow.bind(this)('🖼️', '分享纪念卡片', '一键生成精美图片保存到相册');
        this.GuideRow.bind(this)('🔔', '系统级提醒', '当天或提前 1 天通知，每年自动循环');
        this.GuideRow.bind(this)('🧧', '节日模板', '内置农历节日，点一下即完成填写');
        this.GuideRow.bind(this)('🖼️', '照片背景', '给日子配一张照片，更有仪式感');
        this.GuideRow.bind(this)('🧮', '日期计算器', '两日期间隔、工作日、加减推算');
        this.GuideRow.bind(this)('💾', '备份与隐私锁', 'JSON 导出导入，PIN 锁保护隐私');
        this.GuideRow.bind(this)('📊', '桌面卡片', '2×2 与 2×4 卡片，负一屏直达');
        this.GuideRow.bind(this)('📅', '历史上的今天', '每天打开看一眼历史上的这一天');
        this.GuideRow.bind(this)('🏷️', '自定义分类', '建自己的分组，筛选更顺手');
        Column.pop();
        Scroll.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('开始使用');
            Button.width('100%');
            Button.height(44);
            Button.backgroundColor('#2B6CB0');
            Button.onClick(() => {
                EventStore.setGuideSeen(this.context, true);
                this.showGuide = false;
            });
        }, Button);
        Button.pop();
        Column.pop();
        Stack.pop();
    }
    PrivacyDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('88%');
            Column.padding(20);
            Column.borderRadius(16);
            Column.backgroundColor(Color.White);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('隐私政策与数据说明');
            Text.fontSize(18);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('欢迎使用「记得那天」。开始使用前，请阅读并同意我们的隐私政策。');
            Text.fontSize(14);
            Text.fontColor('#333333');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 8 });
            Column.width('100%');
            Column.alignItems(HorizontalAlign.Start);
            Column.padding(12);
            Column.backgroundColor('#F5F6F8');
            Column.borderRadius(10);
        }, Column);
        this.PrivacyLine.bind(this)('本应用不收集、不上传任何个人信息，无需注册或登录');
        this.PrivacyLine.bind(this)('你添加的日期与备注仅保存在本机，卸载应用即删除');
        this.PrivacyLine.bind(this)('应用不含广告，不申请通讯录、位置、相机等任何敏感权限');
        this.PrivacyLine.bind(this)('你可随时在「关于与隐私声明」中查看完整政策');
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('查看完整《隐私政策》');
            Text.fontSize(14);
            Text.fontColor('#2B6CB0');
            Text.onClick(() => {
                this.openPrivacyLink();
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 10 });
            Row.width('100%');
            Row.margin({ top: 4 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('不同意');
            Button.layoutWeight(1);
            Button.height(42);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.refusePrivacy();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('同意并继续');
            Button.layoutWeight(1);
            Button.height(42);
            Button.backgroundColor('#2B6CB0');
            Button.fontColor(Color.White);
            Button.onClick(() => {
                this.agreePrivacy();
            });
        }, Button);
        Button.pop();
        Row.pop();
        Column.pop();
        Stack.pop();
    }
    EventCard(item: CountdownEvent, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 12 });
            Row.width('100%');
            Row.padding(16);
            Row.borderRadius(12);
            Row.backgroundColor(Color.White);
            Row.onClick(() => {
                this.openDetail(item);
            });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 5 });
            Column.alignItems(HorizontalAlign.Start);
            Column.layoutWeight(1);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(optionOf(item.category, this.customCats).emoji);
            Text.fontSize(15);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(item.name);
            Text.fontSize(17);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor('#1F2328');
            Text.maxLines(1);
            Text.textOverflow({ overflow: TextOverflow.Ellipsis });
            Text.layoutWeight(1);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (item.pinned) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('置顶');
                        Text.fontSize(10);
                        Text.fontColor('#8F5A00');
                        Text.backgroundColor('#FFF1DC');
                        Text.padding({ left: 5, right: 5, top: 1, bottom: 1 });
                        Text.borderRadius(4);
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.dateLine(item));
            Text.fontSize(12);
            Text.fontColor('#666666');
            Text.maxLines(1);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (item.note.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(item.note);
                        Text.fontSize(12);
                        Text.fontColor('#666666');
                        Text.maxLines(1);
                        Text.textOverflow({ overflow: TextOverflow.Ellipsis });
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (item.items.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Row.create({ space: 8 });
                        Row.width('100%');
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Progress.create({
                            value: doneCount(item.items),
                            total: item.items.length,
                            style: ProgressStyle.Linear
                        });
                        Progress.color('#2B6CB0');
                        Progress.backgroundColor('#E8EAED');
                        Progress.borderRadius(4);
                        Progress.layoutWeight(1);
                    }, Progress);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(checklistLabel(item.items));
                        Text.fontSize(11);
                        Text.fontColor('#2B6CB0');
                    }, Text);
                    Text.pop();
                    Row.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        Column.pop();
        this.DaysBadge.bind(this)(daysToEvent(item));
        Row.pop();
    }
    DaysBadge(days: number, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 2 });
            Column.alignItems(HorizontalAlign.End);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (days === 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('今天');
                        Text.fontSize(20);
                        Text.fontWeight(FontWeight.Bold);
                        Text.fontColor(this.badgeColor(0));
                    }, Text);
                    Text.pop();
                });
            }
            else if (days < 0) {
                this.ifElseBranchUpdateFunction(1, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(`已过 ${-days}`);
                        Text.fontSize(17);
                        Text.fontWeight(FontWeight.Bold);
                        Text.fontColor(this.badgeColor(days));
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('天');
                        Text.fontSize(11);
                        Text.fontColor('#666666');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(2, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(`${days}`);
                        Text.fontSize(24);
                        Text.fontWeight(FontWeight.Bold);
                        Text.fontColor(this.badgeColor(days));
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('天');
                        Text.fontSize(11);
                        Text.fontColor('#666666');
                    }, Text);
                    Text.pop();
                });
            }
        }, If);
        If.pop();
        Column.pop();
    }
    DetailContent(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create();
            Stack.id('shareCard');
            Stack.width('100%');
            Stack.borderRadius(12);
            Stack.backgroundColor(Color.White);
            Stack.border({ width: 1, color: '#E8EAED' });
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.detailEv.background.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Image.create(fileUri.getUriFromPath(this.detailEv.background));
                        Image.width('100%');
                        Image.height('100%');
                        Image.objectFit(ImageFit.Cover);
                        Image.borderRadius(12);
                    }, Image);
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 10 });
            Column.width('100%');
            Column.padding(14);
            Column.backgroundColor(this.detailEv.background.length > 0 ? '#E8FFFFFF' : Color.Transparent);
            Column.borderRadius(12);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 8 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(optionOf(this.detailEv.category, this.customCats).emoji);
            Text.fontSize(22);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.detailEv.name);
            Text.fontSize(20);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#1F2328');
            Text.layoutWeight(1);
            Text.maxLines(2);
            Text.textOverflow({ overflow: TextOverflow.Ellipsis });
        }, Text);
        Text.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.dateLine(ObservedObject.GetRawObject(this.detailEv)));
            Text.fontSize(12);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
            Row.justifyContent(FlexAlign.Center);
        }, Row);
        this.DaysBadge.bind(this)(daysToEvent(this.detailEv));
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 多单位换算：周数 / 总小时 / 工作日
            Text.create(unitBreakdown(this.detailEv));
            // 多单位换算：周数 / 总小时 / 工作日
            Text.fontSize(11);
            // 多单位换算：周数 / 总小时 / 工作日
            Text.fontColor('#666666');
            // 多单位换算：周数 / 总小时 / 工作日
            Text.maxLines(1);
            // 多单位换算：周数 / 总小时 / 工作日
            Text.textOverflow({ overflow: TextOverflow.Ellipsis });
        }, Text);
        // 多单位换算：周数 / 总小时 / 工作日
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // 里程碑时间轴（仅对已开始计时的日子显示，如恋爱天数、宝宝成长）
            if (this.showMilestones()) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Column.create({ space: 6 });
                        Column.width('100%');
                        Column.padding(10);
                        Column.backgroundColor('#FFF9EE');
                        Column.borderRadius(10);
                    }, Column);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Row.create();
                        Row.width('100%');
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('里程碑');
                        Text.fontSize(13);
                        Text.fontWeight(FontWeight.Medium);
                        Text.fontColor('#1F2328');
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Blank.create();
                    }, Blank);
                    Blank.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        If.create();
                        if (this.lastMilestoneText().length > 0) {
                            this.ifElseBranchUpdateFunction(0, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create(this.lastMilestoneText());
                                    Text.fontSize(11);
                                    Text.fontColor('#8F5A00');
                                }, Text);
                                Text.pop();
                            });
                        }
                        else {
                            this.ifElseBranchUpdateFunction(1, () => {
                            });
                        }
                    }, If);
                    If.pop();
                    Row.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Progress.create({ value: milestoneProgress(this.detailEv), total: 100, style: ProgressStyle.Linear });
                        Progress.color('#D4A017');
                        Progress.backgroundColor('#F1E7CF');
                        Progress.borderRadius(4);
                    }, Progress);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        If.create();
                        if (this.nextMilestoneText().length > 0) {
                            this.ifElseBranchUpdateFunction(0, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create(this.nextMilestoneText());
                                    Text.fontSize(11);
                                    Text.fontColor('#666666');
                                }, Text);
                                Text.pop();
                            });
                        }
                        else {
                            this.ifElseBranchUpdateFunction(1, () => {
                            });
                        }
                    }, If);
                    If.pop();
                    Column.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.detailEv.note.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.detailEv.note);
                        Text.fontSize(13);
                        Text.fontColor('#444444');
                        Text.width('100%');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        Column.pop();
        Stack.pop();
    }
    DetailPhotoRow(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 10 });
            Row.width('100%');
            Row.padding({ left: 14, right: 14, top: 4, bottom: 4 });
            Row.borderRadius(12);
            Row.backgroundColor(Color.White);
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(this.detailEv.background.length > 0 ? '更换照片' : '设置照片背景');
            Button.fontSize(13);
            Button.height(34);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.pickBackground();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.detailEv.background.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Button.createWithLabel('移除照片');
                        Button.fontSize(13);
                        Button.height(34);
                        Button.backgroundColor('#E8EAED');
                        Button.fontColor('#C0392B');
                        Button.onClick(() => {
                            this.removeBackground();
                        });
                    }, Button);
                    Button.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('仅保存在本机');
            Text.fontSize(11);
            Text.fontColor('#999999');
        }, Text);
        Text.pop();
        Row.pop();
    }
    DetailChecklist(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 8 });
            Column.width('100%');
            Column.padding(14);
            Column.borderRadius(12);
            Column.backgroundColor(Color.White);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('准备清单');
            Text.fontSize(15);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor('#1F2328');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.detailItems.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(`${this.itemsDone()}/${this.detailItems.length} 已完成`);
                        Text.fontSize(12);
                        Text.fontColor('#2B6CB0');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.detailItems.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Progress.create({ value: this.itemsDone(), total: this.detailItems.length, style: ProgressStyle.Linear });
                        Progress.color('#2B6CB0');
                        Progress.backgroundColor('#E8EAED');
                        Progress.borderRadius(4);
                    }, Progress);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        ForEach.create();
                        const forEachItemGenFunction = (_item, index: number) => {
                            const it = _item;
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Row.create({ space: 8 });
                                Row.width('100%');
                            }, Row);
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(it.done ? '☑' : '☐');
                                Text.fontSize(18);
                                Text.fontColor(it.done ? '#2B6CB0' : '#999999');
                                Text.onClick(() => {
                                    this.toggleItem(index);
                                });
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create(it.text);
                                Text.fontSize(14);
                                Text.fontColor(it.done ? '#999999' : '#1F2328');
                                Text.decoration({ type: it.done ? TextDecorationType.LineThrough : TextDecorationType.None });
                                Text.layoutWeight(1);
                                Text.maxLines(2);
                                Text.textOverflow({ overflow: TextOverflow.Ellipsis });
                                Text.onClick(() => {
                                    this.toggleItem(index);
                                });
                            }, Text);
                            Text.pop();
                            this.observeComponentCreation2((elmtId, isInitialRender) => {
                                Text.create('✕');
                                Text.fontSize(13);
                                Text.fontColor('#999999');
                                Text.padding(4);
                                Text.onClick(() => {
                                    this.removeItem(index);
                                });
                            }, Text);
                            Text.pop();
                            Row.pop();
                        };
                        this.forEachUpdateFunction(elmtId, this.detailItems, forEachItemGenFunction, (it: ChecklistItem, index: number) => `${index}-${it.text}-${it.done}`, true, true);
                    }, ForEach);
                    ForEach.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 8 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ placeholder: '添加准备事项，如：订蛋糕、买礼物', text: this.newItemText });
            TextInput.height(38);
            TextInput.layoutWeight(1);
            TextInput.placeholderColor('#999999');
            TextInput.placeholderFont({ size: 13 });
            TextInput.fontColor('#1F2328');
            TextInput.backgroundColor('#F1F3F5');
            TextInput.borderRadius(8);
            TextInput.padding({ left: 10, right: 10 });
            TextInput.onChange((value: string) => {
                this.newItemText = value;
            });
        }, TextInput);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('添加');
            Button.height(38);
            Button.fontSize(14);
            Button.backgroundColor('#2B6CB0');
            Button.onClick(() => {
                this.addItem();
            });
        }, Button);
        Button.pop();
        Row.pop();
        Column.pop();
    }
    DetailDialog(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create({ alignContent: Alignment.Center });
            Stack.width('100%');
            Stack.height('100%');
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor('#99000000');
            Column.onClick(() => {
                this.closeDetail();
            });
        }, Column);
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Scroll.create();
            Scroll.constraintSize({ maxHeight: 600 });
            Scroll.scrollBar(BarState.Off);
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 12 });
            Column.width('92%');
            Column.padding(16);
            Column.backgroundColor('#F5F6F8');
            Column.borderRadius(16);
        }, Column);
        this.DetailContent.bind(this)();
        this.DetailPhotoRow.bind(this)();
        this.DetailChecklist.bind(this)();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 10 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('编辑');
            Button.layoutWeight(1);
            Button.height(42);
            Button.backgroundColor('#E8EAED');
            Button.fontColor('#333333');
            Button.onClick(() => {
                this.editFromDetail();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.layoutWeight(1);
            Row.justifyContent(FlexAlign.Center);
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            SaveButton.create({ icon: SaveIconStyle.FULL_FILLED, text: SaveDescription.SAVE_IMAGE, buttonType: ButtonType.Capsule });
            SaveButton.height(42);
            SaveButton.onClick((event: ClickEvent, result: SaveButtonOnClickResult) => {
                if (result === SaveButtonOnClickResult.SUCCESS) {
                    this.saveShareImage();
                }
                else {
                    this.getUIContext().getPromptAction().showToast({ message: '请允许保存后再试' });
                }
            });
        }, SaveButton);
        Row.pop();
        Row.pop();
        Column.pop();
        Scroll.pop();
        Stack.pop();
    }
    DeleteButton(item: CountdownEvent, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('删除');
            Button.width(64);
            Button.height('100%');
            Button.type(ButtonType.Normal);
            Button.borderRadius(12);
            Button.backgroundColor('#C0392B');
            Button.fontColor(Color.White);
            Button.margin({ left: 8 });
            Button.onClick(() => {
                this.deleteEvent(item);
            });
        }, Button);
        Button.pop();
    }
    PinButton(item: CountdownEvent, parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(item.pinned ? '取消置顶' : '置顶');
            Button.width(72);
            Button.height('100%');
            Button.type(ButtonType.Normal);
            Button.borderRadius(12);
            Button.backgroundColor('#8F5A00');
            Button.fontColor(Color.White);
            Button.fontSize(13);
            Button.margin({ right: 8 });
            Button.onClick(() => {
                this.togglePin(item);
            });
        }, Button);
        Button.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
    static getEntryName(): string {
        return "Index";
    }
}
registerNamedRoute(() => new Index(undefined, {}), "", { bundleName: "com.richardtang.daysmatter", moduleName: "entry", pagePath: "pages/Index", pageFullPath: "entry/src/main/ets/pages/Index", integratedHsp: "false", moduleType: "followWithHap" });
