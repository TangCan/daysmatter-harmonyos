import type Want from "@ohos:app.ability.Want";
import formBindingData from "@ohos:app.form.formBindingData";
import formProvider from "@ohos:app.form.formProvider";
import FormExtensionAbility from "@ohos:app.form.FormExtensionAbility";
import hilog from "@ohos:hilog";
import preferences from "@ohos:data.preferences";
import { EventStore } from "@normalized:N&&&entry/src/main/ets/common/EventStore&";
import { CardSync } from "@normalized:N&&&entry/src/main/ets/common/CardSync&";
import type { CountdownEvent } from '../model/CountdownEvent';
const TAG = 'EntryFormAbility';
const STORE_NAME = 'daysmatter_store';
const KEY_FORM_IDS = 'form_ids';
const KEY_FORM_DIMS = 'form_dims';
const DOMAIN = 0x0000;
/**
 * 桌面卡片生命周期：添加时登记 formId 与卡片尺寸（供主应用推送数据），销毁时移除
 */
export default class EntryFormAbility extends FormExtensionAbility {
    onAddForm(want: Want): formBindingData.FormBindingData {
        hilog.info(DOMAIN, TAG, 'onAddForm');
        const parameters = want.parameters;
        let formId: string = '';
        let dimension: number = 2;
        if (parameters) {
            // 修复：官方 key 用点号分隔（form.identity）。原先误写为下划线
            // key_form_identity，导致 formId 恒为空、卡片从未登记，主应用无法推送更新。
            formId = parameters['ohos.extra.param.key.form_identity'] as string;
            const dim = parameters['ohos.extra.param.key.form_dimension'] as number;
            if (dim !== undefined) {
                dimension = dim;
            }
        }
        if (formId && formId.length > 0) {
            this.registerFormId(formId, dimension);
        }
        // 同步读取当前真实事件作为初始数据：
        // 卡片选择器/负一屏的预览只渲染 onAddForm 的返回值，异步推送对预览无效
        const events = EventStore.loadSync(this.context);
        const binding = CardSync.buildPayload(events);
        // 表单尺寸：2*2=2, 2*4=3, 4*4=4（FormDimension 枚举）
        binding['wide'] = dimension >= 3 ? '1' : '0';
        return formBindingData.createFormBindingData(binding);
    }
    onUpdateForm(formId: string): void {
        hilog.info(DOMAIN, TAG, 'onUpdateForm, formId=%{public}s', formId);
        // 自愈：系统回调传入的 formId 是权威值。历史版本因 key 拼写错误
        // （key_form_identity）导致旧卡片从未登记进 form_ids，这里补登记，
        // 使主应用的主动推送（增删改事件后的 updateAllCards）也能覆盖旧卡片。
        // 同时读出卡片尺寸用于设置 wide（宽卡片显示多条）。
        this.healFormRegistration(formId).then((dim: number) => {
            return EventStore.load(this.context).then((events: CountdownEvent[]) => {
                const binding = CardSync.buildPayload(events);
                binding['wide'] = dim >= 3 ? '1' : '0';
                return formProvider.updateForm(formId, formBindingData.createFormBindingData(binding));
            });
        }).catch((err: Error) => {
            hilog.error(DOMAIN, TAG, 'onUpdateForm push failed: %{public}s', err.message);
        });
    }
    /**
     * 自愈登记：把系统回调传入的权威 formId 补进 form_ids，并读取/推断卡片尺寸。
     * 任何异常都吞掉并降级为默认尺寸 2，确保不会阻断卡片数据推送。
     */
    private async healFormRegistration(formId: string): Promise<number> {
        let dim: number = 2;
        try {
            const pref = await preferences.getPreferences(this.context.getApplicationContext(), STORE_NAME);
            const raw = await pref.get(KEY_FORM_IDS, '[]') as string;
            const ids: string[] = JSON.parse(raw) as string[];
            if (!ids.includes(formId)) {
                ids.push(formId);
                await pref.put(KEY_FORM_IDS, JSON.stringify(ids));
            }
            const rawDims = await pref.get(KEY_FORM_DIMS, '{}') as string;
            const dims = JSON.parse(rawDims) as Record<string, number>;
            dim = dims[formId] !== undefined ? dims[formId] : 2;
            await pref.flush();
        }
        catch (err) {
            hilog.error(DOMAIN, TAG, 'healFormRegistration failed: %{public}s', (err as Error).message);
        }
        return dim;
    }
    onRemoveForm(formId: string): void {
        hilog.info(DOMAIN, TAG, 'onRemoveForm, formId=%{public}s', formId);
        this.unregisterFormId(formId);
    }
    private registerFormId(formId: string, dimension: number): void {
        // 关键：用 ApplicationContext（应用级目录），与主应用的 EventStore/CardSync 读写同一份文件
        preferences.getPreferences(this.context.getApplicationContext(), STORE_NAME).then(async (pref) => {
            const raw = await pref.get(KEY_FORM_IDS, '[]') as string;
            const ids: string[] = JSON.parse(raw) as string[];
            if (!ids.includes(formId)) {
                ids.push(formId);
                await pref.put(KEY_FORM_IDS, JSON.stringify(ids));
            }
            const rawDims = await pref.get(KEY_FORM_DIMS, '{}') as string;
            const dims = JSON.parse(rawDims) as Record<string, number>;
            dims[formId] = dimension;
            await pref.put(KEY_FORM_DIMS, JSON.stringify(dims));
            await pref.flush();
            // 修复：新添加的卡片立即推送当前最新事件，否则"先加事件后加卡片"时卡片永远为空
            try {
                const events = await EventStore.load(this.context);
                const binding = CardSync.buildPayload(events);
                binding['wide'] = dimension >= 3 ? '1' : '0';
                await formProvider.updateForm(formId, formBindingData.createFormBindingData(binding));
            }
            catch (err) {
                hilog.error(DOMAIN, TAG, 'push initial form data failed: %{public}s', (err as Error).message);
            }
        }).catch((err: Error) => {
            hilog.error(DOMAIN, TAG, 'registerFormId failed: %{public}s', err.message);
        });
    }
    private unregisterFormId(formId: string): void {
        preferences.getPreferences(this.context.getApplicationContext(), STORE_NAME).then(async (pref) => {
            const raw = await pref.get(KEY_FORM_IDS, '[]') as string;
            const ids = (JSON.parse(raw) as string[]).filter((id: string) => id !== formId);
            await pref.put(KEY_FORM_IDS, JSON.stringify(ids));
            const rawDims = await pref.get(KEY_FORM_DIMS, '{}') as string;
            const dims = JSON.parse(rawDims) as Record<string, number>;
            const next: Record<string, number> = {};
            for (const key of Object.keys(dims)) {
                if (key !== formId) {
                    next[key] = dims[key];
                }
            }
            await pref.put(KEY_FORM_DIMS, JSON.stringify(next));
            await pref.flush();
        }).catch((err: Error) => {
            hilog.error(DOMAIN, TAG, 'unregisterFormId failed: %{public}s', err.message);
        });
    }
}
