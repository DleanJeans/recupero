// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
import { getSidebarScreen } from '../src/data/sidebar-screens';

const fs = require('fs');
const path = require('path');

const SCREENS = {
  'measurements-screen': 'body',
  'adenosine-screen': 'adenosine',
  'sunlight-screen': 'sunlight',
  'tidiness-screen': 'tidiness',
};

describe('screen title icons', () => {
  it.each(Object.entries(SCREENS))('%s title uses the sidebar icon, not an emoji', (screen, id) => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'screens', screen, 'index.tsx'), 'utf8');
    expect(getSidebarScreen(id)?.icon).toBeTruthy();
    expect(source).toContain(`<ScreenTitleIcon id="${id}" />`);
    expect(source).not.toContain('headerEmoji');
  });
});
