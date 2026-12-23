/** @kit.CalendarKit 桩：CalendarManager / Calendar / 权限请求 */
const { state } = require('../state');

const CalendarType = { LOCAL: 'local', EMAIL: 'email' };
const EventType = { NORMAL: 0, IMPORTANT: 1 };

if (!state.calendar) {
  state.calendar = { events: new Map(), nextId: 10000, accounts: [], failUpsert: false };
}

class MockCalendar {
  async setConfig(config) {
    state.calendar.config = config;
  }
  async addEvent(event) {
    if (state.calendar.failUpsert) {
      throw new Error('mock addEvent failure');
    }
    const id = state.calendar.nextId++;
    state.calendar.events.set(id, { ...event, id });
    return id;
  }
  async updateEvent(event) {
    if (state.calendar.failUpsert) {
      throw new Error('mock updateEvent failure');
    }
    if (!state.calendar.events.has(event.id)) {
      throw new Error('event not found');
    }
    state.calendar.events.set(event.id, { ...event });
  }
  async deleteEvent(id) {
    state.calendar.events.delete(id);
  }
}

const calendarManager = {
  CalendarType,
  EventType,
  getCalendarManager() {
    return {
      async getCalendar(account) {
        const idx = state.calendar.accounts.findIndex(a => a.name === account.name);
        if (idx < 0) {
          throw new Error('calendar not found');
        }
        return new MockCalendar();
      },
      async createCalendar(account) {
        if (!state.calendar.accounts.some(a => a.name === account.name)) {
          state.calendar.accounts.push(account);
        }
        return new MockCalendar();
      }
    };
  }
};

const abilityAccessCtrl = {
  createAtManager() {
    return {
      async requestPermissionsFromUser(context, perms) {
        return { authResults: state.calendar.granted ? perms.map(() => 0) : perms.map(() => 1) };
      }
    };
  }
};

module.exports = { calendarManager, abilityAccessCtrl };
