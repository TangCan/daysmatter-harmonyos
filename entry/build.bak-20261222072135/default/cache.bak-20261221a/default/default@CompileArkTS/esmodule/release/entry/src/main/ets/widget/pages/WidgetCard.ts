if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface WidgetCard_Params {
    eventName?: string;
    daysText?: string;
    dateText?: string;
    itemsJson?: string;
    wide?: string;
}
let storage = new LocalStorage();
interface CardRow {
    name: string;
    daysText: string;
    emoji: string;
}
class WidgetCard extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.setInitiallyProvidedValue(params);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: WidgetCard_Params) {
    }
    updateStateVars(params: WidgetCard_Params) {
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__eventName.purgeDependencyOnElmtId(rmElmtId);
        this.__daysText.purgeDependencyOnElmtId(rmElmtId);
        this.__dateText.purgeDependencyOnElmtId(rmElmtId);
        this.__itemsJson.purgeDependencyOnElmtId(rmElmtId);
        this.__wide.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__eventName.aboutToBeDeleted();
        this.__daysText.aboutToBeDeleted();
        this.__dateText.aboutToBeDeleted();
        this.__itemsJson.aboutToBeDeleted();
        this.__wide.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    private __eventName: ObservedPropertyAbstractPU<string> = this.createLocalStorageProp<string>('eventName', '暂无事件', "eventName");
    get eventName() {
        return this.__eventName.get();
    }
    set eventName(newValue: string) {
        this.__eventName.set(newValue);
    }
    private __daysText: ObservedPropertyAbstractPU<string> = this.createLocalStorageProp<string>('daysText', '--', "daysText");
    get daysText() {
        return this.__daysText.get();
    }
    set daysText(newValue: string) {
        this.__daysText.set(newValue);
    }
    private __dateText: ObservedPropertyAbstractPU<string> = this.createLocalStorageProp<string>('dateText', '去应用里添加一个日子', "dateText");
    get dateText() {
        return this.__dateText.get();
    }
    set dateText(newValue: string) {
        this.__dateText.set(newValue);
    }
    private __itemsJson: ObservedPropertyAbstractPU<string> = this.createLocalStorageProp<string>('itemsJson', '[]', "itemsJson");
    get itemsJson() {
        return this.__itemsJson.get();
    }
    set itemsJson(newValue: string) {
        this.__itemsJson.set(newValue);
    }
    private __wide: ObservedPropertyAbstractPU<string> = this.createLocalStorageProp<string>('wide', '0', "wide");
    get wide() {
        return this.__wide.get();
    }
    set wide(newValue: string) {
        this.__wide.set(newValue);
    }
    rows(): CardRow[] {
        try {
            const arr = JSON.parse(this.itemsJson) as CardRow[];
            return arr;
        }
        catch (err) {
            return [];
        }
    }
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.padding(14);
            Column.alignItems(HorizontalAlign.Start);
            Column.backgroundColor('#FFFFFF');
            Column.borderRadius(16);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.wide === '1') {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.WideLayout.bind(this)();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                    this.SquareLayout.bind(this)();
                });
            }
        }, If);
        If.pop();
        Column.pop();
    }
    SquareLayout(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 6 });
            Column.width('100%');
            Column.height('100%');
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('记得那天');
            Text.fontSize(12);
            Text.fontColor('#666666');
            Text.maxLines(1);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.eventName);
            Text.fontSize(15);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor('#222222');
            Text.maxLines(1);
            Text.textOverflow({ overflow: TextOverflow.Ellipsis });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.daysText);
            Text.fontSize(26);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#C0392B');
            Text.maxLines(1);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.dateText);
            Text.fontSize(11);
            Text.fontColor('#666666');
            Text.maxLines(1);
        }, Text);
        Text.pop();
        Column.pop();
    }
    WideLayout(parent = null) {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 8 });
            Column.width('100%');
            Column.height('100%');
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('记得那天');
            Text.fontSize(12);
            Text.fontColor('#666666');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.dateText);
            Text.fontSize(11);
            Text.fontColor('#666666');
            Text.maxLines(1);
        }, Text);
        Text.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Divider.create();
            Divider.color('#E8EAED');
        }, Divider);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const row = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Row.create({ space: 8 });
                    Row.width('100%');
                }, Row);
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(row.emoji);
                    Text.fontSize(14);
                }, Text);
                Text.pop();
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(row.name);
                    Text.fontSize(14);
                    Text.fontColor('#222222');
                    Text.maxLines(1);
                    Text.textOverflow({ overflow: TextOverflow.Ellipsis });
                    Text.layoutWeight(1);
                }, Text);
                Text.pop();
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(row.daysText);
                    Text.fontSize(14);
                    Text.fontWeight(FontWeight.Medium);
                    Text.fontColor('#C0392B');
                    Text.maxLines(1);
                }, Text);
                Text.pop();
                Row.pop();
            };
            this.forEachUpdateFunction(elmtId, this.rows(), forEachItemGenFunction, (row: CardRow) => row.name + row.daysText, false, false);
        }, ForEach);
        ForEach.pop();
        Column.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
    static getEntryName(): string {
        return "WidgetCard";
    }
}
ViewStackProcessor.StartGetAccessRecordingFor(ViewStackProcessor.AllocateNewElmetIdForNextComponent());
loadEtsCard(new WidgetCard(undefined, {}, storage), "com.richardtang.daysmatter/entry/ets/widget/pages/WidgetCard");
ViewStackProcessor.StopGetAccessRecording();
