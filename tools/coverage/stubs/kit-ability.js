/** @kit.AbilityKit 桩：common 类型占位 + 权限请求能力 */
const { state } = require('../state');

const common = {};

const abilityAccessCtrl = {
  createAtManager() {
    return {
      async requestPermissionsFromUser(context, perms) {
        return { authResults: state.calendar.granted ? perms.map(() => 0) : perms.map(() => 1) };
      }
    };
  }
};

module.exports = { common, abilityAccessCtrl };
