import { AbilityConstant, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';

export default class EntryAbility extends UIAbility {
  private mainWindow: window.Window | undefined = undefined;

  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
    hilog.info(0x0000, 'testTag', '%{public}s', 'Ability onCreate');
  }

  onDestroy(): void {
    hilog.info(0x0000, 'testTag', '%{public}s', 'Ability onDestroy');
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    // Main window is created, set main page for this ability
    hilog.info(0x0000, 'testTag', '%{public}s', 'Ability onWindowStageCreate');

    // PC/2in1 轻量适配（v1.5.0）：注册尺寸变化监听，驱动宽屏断点与最小窗口限制
    windowStage.getMainWindow((err: BusinessError, win: window.Window) => {
      if (err.code !== 0) {
        hilog.error(0x0000, 'testTag', 'Failed to get main window. Cause: %{public}s', JSON.stringify(err) ?? '');
      } else {
        this.mainWindow = win;
        const applyWidth = (px: number): void => {
          // 回调返回 px；1200px 约等于 600vp@2x，作为大屏双栏/居中断点
          AppStorage.setOrCreate('dmWideLayout', px >= 1200);
        };
        try {
          applyWidth(win.getWindowProperties().windowRect.width);
        } catch (ignore) {
        }
        try {
          win.on('windowSizeChange', (size: window.Size) => {
            applyWidth(size.width);
          });
        } catch (ignore) {
        }
        try {
          win.setWindowLimits({ minWidth: 320, minHeight: 480 });
        } catch (ignore) {
        }
      }
      windowStage.loadContent('pages/Index', (loadErr) => {
        if (loadErr.code) {
          hilog.error(0x0000, 'testTag', 'Failed to load the content. Cause: %{public}s', JSON.stringify(loadErr) ?? '');
          return;
        }
        hilog.info(0x0000, 'testTag', 'Succeeded in loading the content.');
      });
    });
  }

  onWindowStageDestroy(): void {
    if (this.mainWindow !== undefined) {
      try {
        this.mainWindow.off('windowSizeChange');
      } catch (ignore) {
      }
      this.mainWindow = undefined;
    }
    hilog.info(0x0000, 'testTag', '%{public}s', 'Ability onWindowStageDestroy');
  }

  onForeground(): void {
    // Ability has brought to foreground
    hilog.info(0x0000, 'testTag', '%{public}s', 'Ability onForeground');
  }

  onBackground(): void {
    // Ability has back to background
    hilog.info(0x0000, 'testTag', '%{public}s', 'Ability onBackground');
  }
}
