import { picker } from '@kit.CoreFileKit';
import { fileIo } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { common } from '@kit.AbilityKit';
import { CountdownEvent } from '../model/CountdownEvent';
import {
  serializeEventsToIcs,
  parseIcsText,
  mergeImportedEvents
} from '../model/CalendarImportExport';
import { EventStore } from './EventStore';

interface BackupPayload {
  app: string;
  version: number;
  exportedAt: string;
  events: CountdownEvent[];
}

/**
 * 数据备份：JSON 导出/导入
 * 全部通过系统文件选择器（DocumentViewPicker）完成，无需任何存储权限；
 * 数据不离开用户自己选择的文件。
 */
export class DataBackup {
  /**
   * 导出全部事件到用户指定的 JSON 文件，返回结果描述
   */
  static async exportData(context: common.Context, events: CountdownEvent[]): Promise<string> {
    const options = new picker.DocumentSaveOptions();
    options.newFileNames = [`daysmatter-backup-${new Date().toISOString().substring(0, 10)}.json`];
    options.fileSuffixChoices = ['.json'];
    const docPicker = new picker.DocumentViewPicker();
    const uris = await docPicker.save(options);
    if (uris.length === 0) {
      return '已取消';
    }
    const payload = JSON.stringify({
      app: 'daysmatter',
      version: 1,
      exportedAt: new Date().toISOString(),
      events: events
    });
    const file = fileIo.openSync(uris[0], fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
    fileIo.writeSync(file.fd, payload);
    fileIo.closeSync(file.fd);
    return `已导出 ${events.length} 个日子`;
  }

  /**
   * 从用户选择的 JSON 文件导入事件（合并：按 id 去重，同 id 覆盖）
   * 返回结果描述；导入成功后已写回本地存储
   */
  static async importData(context: common.Context): Promise<string> {
    const options = new picker.DocumentSelectOptions();
    options.fileSuffixFilters = ['.json'];
    options.maxSelectNumber = 1;
    const docPicker = new picker.DocumentViewPicker();
    const uris = await docPicker.select(options);
    if (uris.length === 0) {
      return '已取消';
    }
    const file = fileIo.openSync(uris[0], fileIo.OpenMode.READ_ONLY);
    const stat = fileIo.statSync(file.fd);
    const buf = new ArrayBuffer(stat.size);
    fileIo.readSync(file.fd, buf);
    fileIo.closeSync(file.fd);
    const decoder = util.TextDecoder.create('utf-8');
    const text = decoder.decodeToString(new Uint8Array(buf));
    const parsed = JSON.parse(text) as BackupPayload;
    if (parsed.app !== 'daysmatter' || !Array.isArray(parsed.events)) {
      return '文件格式不正确，请选择本应用导出的 JSON';
    }
    const incoming = parsed.events.map((o: CountdownEvent) => CountdownEvent.fromJson(o));
    const current = await EventStore.load(context);
    const merged = new Map<string, CountdownEvent>();
    for (const e of current) {
      merged.set(e.id, e);
    }
    let added = 0;
    let updated = 0;
    for (const e of incoming) {
      if (merged.has(e.id)) {
        updated++;
      } else {
        added++;
      }
      merged.set(e.id, e);
    }
    const result = Array.from(merged.values());
    await EventStore.save(context, result);
    return `导入完成：新增 ${added} 个，更新 ${updated} 个，共 ${result.length} 个`;
  }

  /** 导出全部事件为标准 .ics 日历文件 */
  static async exportIcs(context: common.Context, events: CountdownEvent[]): Promise<string> {
    const options = new picker.DocumentSaveOptions();
    options.newFileNames = [`daysmatter-calendar-${new Date().toISOString().substring(0, 10)}.ics`];
    options.fileSuffixChoices = ['.ics'];
    const docPicker = new picker.DocumentViewPicker();
    const uris = await docPicker.save(options);
    if (uris.length === 0) {
      return '已取消';
    }
    const text = serializeEventsToIcs(events);
    const file = fileIo.openSync(uris[0], fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
    fileIo.writeSync(file.fd, text);
    fileIo.closeSync(file.fd);
    return `已导出 ${events.length} 个日子为 .ics`;
  }

  /** 从用户选择的 .ics / .vcs 文件导入事件（合并去重，最多 5 个文件） */
  static async importIcs(context: common.Context): Promise<string> {
    const options = new picker.DocumentSelectOptions();
    options.fileSuffixFilters = ['.ics', '.vcs'];
    options.maxSelectNumber = 5;
    const docPicker = new picker.DocumentViewPicker();
    const uris = await docPicker.select(options);
    if (uris.length === 0) {
      return '已取消';
    }
    const incoming: CountdownEvent[] = [];
    const decoder = util.TextDecoder.create('utf-8');
    for (let i = 0; i < uris.length; i++) {
      const file = fileIo.openSync(uris[i], fileIo.OpenMode.READ_ONLY);
      const stat = fileIo.statSync(file.fd);
      if (stat.size > 5 * 1024 * 1024) {
        fileIo.closeSync(file.fd);
        continue;
      }
      const buf = new ArrayBuffer(stat.size);
      fileIo.readSync(file.fd, buf);
      fileIo.closeSync(file.fd);
      const text = decoder.decodeToString(new Uint8Array(buf));
      const parsed = parseIcsText(text);
      for (let j = 0; j < parsed.length; j++) {
        incoming.push(parsed[j]);
      }
    }
    if (incoming.length === 0) {
      return '未解析到有效日程，请选择 .ics 或 .vcs 文件';
    }
    const current = await EventStore.load(context);
    const merged = mergeImportedEvents(current, incoming);
    await EventStore.save(context, merged.events);
    return `导入完成：新增 ${merged.added} 个，更新 ${merged.updated} 个，跳过重复 ${merged.skipped} 个`;
  }
}
