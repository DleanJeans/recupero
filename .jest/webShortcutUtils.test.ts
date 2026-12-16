import { getLogShortcut, getModifierLabel } from '../src/utils/web-shortcut-utils';

const key = (
  k: string,
  mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }> = {},
) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

describe('getLogShortcut', () => {
  it('Ctrl+Enter and Cmd+Enter log', () => {
    expect(getLogShortcut(key('Enter', { ctrlKey: true }))).toBe('log');
    expect(getLogShortcut(key('Enter', { metaKey: true }))).toBe('log');
  });
  it('Ctrl+S saves for later, either case', () => {
    expect(getLogShortcut(key('s', { ctrlKey: true }))).toBe('save-later');
    expect(getLogShortcut(key('S', { metaKey: true }))).toBe('save-later');
  });
  it('plain keys and other modifiers are not shortcuts', () => {
    expect(getLogShortcut(key('Enter'))).toBeNull();
    expect(getLogShortcut(key('s'))).toBeNull();
    expect(getLogShortcut(key('Enter', { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(getLogShortcut(key('s', { ctrlKey: true, altKey: true }))).toBeNull();
    expect(getLogShortcut(key('a', { ctrlKey: true }))).toBeNull();
  });
});

describe('getModifierLabel', () => {
  it('uses the command symbol on Apple platforms', () => {
    expect(getModifierLabel('MacIntel')).toBe('⌘');
    expect(getModifierLabel('Win32')).toBe('Ctrl');
    expect(getModifierLabel('')).toBe('Ctrl');
  });
});
