// One tab at a time for the web version. Each tab reads all saved data once and then saves from memory
// (web-async-storage.ts), so a second tab left open would save old data over newer. Only the tab holding this
// lock reads or writes; any other shows "Recupero is already open" with a button to move the app to it.
// Browsers without the Web Locks API work as before.

const LOCK = 'recupero-one-tab';
const TAKE_OVER = 'recupero-take-over';

/** This tab's mark in the saved data: once another tab marks it, this one no longer writes */
export const TAB_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const locks = () => (typeof window === 'undefined' ? undefined : window.navigator?.locks);

export const guardsTabs = () => locks() !== undefined;

let claimed: Promise<void> | null = null;

/** Resolves once this tab may read and write. In a second tab it never does. */
export function claimTab(): Promise<void> {
  claimed ??= new Promise(resolve => {
    const manager = locks();
    if (!manager) return resolve();
    const takeOver = window.sessionStorage.getItem(TAKE_OVER) !== null;
    window.sessionStorage.removeItem(TAKE_OVER);
    let held = false;
    manager
      .request(LOCK, takeOver ? { steal: true } : { ifAvailable: true }, lock => {
        if (!lock) {
          showAlreadyOpen();
          return;
        }
        held = true;
        resolve();
        // Held until the page closes
        return new Promise<never>(() => {});
      })
      .catch(() => {
        // "Use here" in another tab took the lock: start over, which shows this one as the second tab
        if (held) window.location.reload();
        else resolve();
      });
  });
  return claimed;
}

/** Covers the app, which has no data to show here. Plain DOM: it shows before anything is loaded. */
function showAlreadyOpen(): void {
  const add = (tag: string, text: string, style: string, parent: HTMLElement) => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.style.cssText = style;
    parent.appendChild(element);
    return element;
  };
  const show = () => {
    const screen = add(
      'div',
      '',
      'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;' +
        'justify-content:center;gap:12px;padding:24px;text-align:center;background:#121212;' +
        'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      document.body,
    );
    screen.setAttribute('role', 'alertdialog');
    screen.setAttribute('aria-label', 'Recupero is already open');
    add('div', 'Recupero is already open', 'color:#fff;font-size:20px;font-weight:700', screen);
    add(
      'div',
      'It is open in another tab or window. Use it there, or move it here.',
      'color:#aaa;font-size:15px;max-width:320px',
      screen,
    );
    const button = add(
      'button',
      'Use here',
      'margin-top:8px;padding:12px 24px;border:0;border-radius:10px;background:#333;color:#fff;' +
        'font-size:15px;font-weight:600;cursor:pointer',
      screen,
    );
    button.onclick = () => {
      window.sessionStorage.setItem(TAKE_OVER, '1');
      window.location.reload();
    };
  };
  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show);
}
