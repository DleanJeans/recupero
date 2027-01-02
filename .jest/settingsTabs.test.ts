// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
import { PATCH_NOTES } from '../src/data/patch-notes';
import { SETTINGS_TABS } from '../src/data/settings-tabs';
import { useScreenSettingsStore } from '../src/store/screen-settings-store';
import { useScreenUiStore } from '../src/store/screen-ui-store';
import { getCookSettingsCategory } from '../src/utils/cook-batch-utils';

const fs = require('fs');
const path = require('path');

// The screen UI store saves the open tab
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));

const SRC = path.join(__dirname, '..', 'src');
const read = file => fs.readFileSync(path.join(SRC, file), 'utf8');
const count = (source, name) => source.split(`<${name} />`).length - 1;

const IN_SETTINGS = [
  'CloudSyncSection',
  'StartScreenPicker',
  'TimeFormatPicker',
  'DayCutoffPicker',
  'PrivateBehaviorSection',
  'ScreenSettingsLinks',
  'MoneyRewardsSection',
  'WakeBonusSection',
  'AnimationsSection',
  'AppLogMergeGap',
  'BrowserExtensionSection',
  'DeadlockSection',
  'ChatsProjectsLink',
  'DataTransferSection',
  'UpdatesSection',
  'AppVersionSection',
  'PatchNotesButton',
];
const ON_SCREENS = [
  'ShoppingTimerAppSection',
  'ShoppingDefaultsSection',
  'FloatingTimerSection',
  'ReminderToastSection',
  'JournalSection',
];

describe('settings tabs', () => {
  it('keeps every section in exactly one place', () => {
    const settings = read('screens/settings-screen/index.tsx');
    const sheet = read('components/screen-settings/screen-settings-sheet.tsx');
    for (const name of IN_SETTINGS) expect([name, count(settings, name), count(sheet, name)]).toEqual([name, 1, 0]);
    for (const name of ON_SCREENS) expect([name, count(settings, name), count(sheet, name)]).toEqual([name, 0, 1]);
  });

  it('has a gear on each screen with its own settings', () => {
    expect(read('screens/task-screen/index.tsx')).toContain('id="shopping"');
    expect(read('screens/reminders-screen/index.tsx')).toContain('<ScreenSettingsButton id="reminders" />');
    expect(read('screens/journal-screen/index.tsx')).toContain('<ScreenSettingsButton id="journal" />');
    // The timer has two headers: picking a behavior, and running
    expect(read('screens/timer-screen/index.tsx')).toContain('<ScreenSettingsButton id="timer" />');
    expect(read('screens/timer-screen/components/timer-running-panel.tsx')).toContain(
      '<ScreenSettingsButton id="timer" />',
    );
  });

  it('starts on General and remembers the open tab', () => {
    expect(useScreenUiStore.getState().settingsTab).toBe('general');
    useScreenUiStore.getState().setSettingsTab('app');
    expect(useScreenUiStore.getState().settingsTab).toBe('app');
  });

  it('opens one settings sheet at a time', () => {
    const { open, close } = useScreenSettingsStore.getState();
    open('timer');
    open('journal');
    expect(useScreenSettingsStore.getState().openId).toBe('journal');
    close();
    expect(useScreenSettingsStore.getState().openId).toBeUndefined();
  });

  it('links patch notes only to tabs that exist', () => {
    const tabs = PATCH_NOTES.flatMap(day => day.items)
      .filter(item => typeof item === 'object' && item.screen === 'Settings')
      .map(item => item.params?.tab)
      .filter(tab => tab != null);
    expect(tabs.length).toBeGreaterThan(0);
    for (const tab of tabs) expect(SETTINGS_TABS.map(item => item.id)).toContain(tab);
  });
});

describe('getCookSettingsCategory', () => {
  const categories = [
    { id: 'a', name: 'Work', emoji: '' },
    { id: 'b', name: 'Food', emoji: '' },
    { id: 'c', name: 'Cooking', emoji: '' },
  ];

  it('opens the category that shows the button, else Food, else any', () => {
    expect(getCookSettingsCategory(categories, null)?.id).toBe('b');
    expect(getCookSettingsCategory(categories, ['c'])?.id).toBe('c');
    expect(getCookSettingsCategory(categories, [])?.id).toBe('b');
    expect(getCookSettingsCategory([categories[0]], [])?.id).toBe('a');
    expect(getCookSettingsCategory([], null)).toBeUndefined();
  });
});
