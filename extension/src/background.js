// Counts time on the site in the active tab of the focused window, and hands visits to tracked sites to
// the Recupero web app through app-bridge.js. Everything is kept in storage.local, since Chrome stops this
// worker when it's idle; a one-minute alarm and tab/window/idle events wake it to check again.
if (typeof importScripts === 'function') importScripts('config.js', 'tracker-core.js');

const ext = globalThis.browser ?? globalThis.chrome;
const T = globalThis.RecuperoTracker;
const ALARM = 'recupero-tick';

let pendingTrack = null;
let queue = Promise.resolve();

/** Runs `fn` after the previous update, so two events never read and write the state at once. */
function serial(fn) {
  const next = queue.then(fn, fn);
  queue = next.catch(() => {});
  return next;
}

async function load() {
  const data = await ext.storage.local.get(['visits', 'current', 'sentUntil', 'app']);
  return {
    visits: data.visits || [],
    current: data.current || null,
    sentUntil: data.sentUntil || 0,
    app: data.app || null,
  };
}

/** The site the person is on now, or '' when the browser isn't focused or they stepped away. */
async function currentHost() {
  try {
    const win = await ext.windows.getLastFocused({ windowTypes: ['normal'] });
    if (!win || !win.focused) return '';
    const [tab] = await ext.tabs.query({ active: true, windowId: win.id });
    if (!tab) return '';
    const idle = await ext.idle.queryState(T.IDLE_SECONDS);
    if (idle !== 'active' && !tab.audible) return '';
    return T.hostOf(tab.url);
  } catch (e) {
    return '';
  }
}

function update() {
  return serial(async () => {
    const state = await load();
    const next = T.step(state, await currentHost(), Date.now());
    await ext.storage.local.set({ visits: next.visits, current: next.current });
    return next;
  });
}

function trackedDomains(state) {
  return (state.app?.tracked || []).map(t => t.domain).filter(Boolean);
}

function appTabs() {
  return ext.tabs.query({ url: RECUPERO_APP_MATCHES });
}

/** Focuses Recupero's tab, or opens one. Returns the tab. */
async function openApp() {
  const [tab] = await appTabs();
  if (tab) {
    await ext.tabs.update(tab.id, { active: true });
    await ext.windows.update(tab.windowId, { focused: true });
    return { tab, opened: false };
  }
  return { tab: await ext.tabs.create({ url: RECUPERO_APP_URL }), opened: true };
}

// Alarms survive the worker stopping; make it once
Promise.resolve(ext.alarms.get(ALARM)).then(alarm => alarm || ext.alarms.create(ALARM, { periodInMinutes: 1 }));
ext.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === ALARM) update();
});
ext.tabs.onActivated.addListener(() => update());
ext.tabs.onUpdated.addListener((_id, change, tab) => {
  if (tab.active && (change.url || change.audible != null || change.status === 'complete')) update();
});
ext.windows.onFocusChanged.addListener(() => update());
ext.idle.setDetectionInterval(T.IDLE_SECONDS);
ext.idle.onStateChanged.addListener(() => update());

ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const type = message?.type;
  // From app-bridge.js: the app says which sites it tracks and asks for their visits
  if (type === 'app-info') {
    (async () => {
      const app = {
        tracked: Array.isArray(message.tracked) ? message.tracked : [],
        dayCutoffHour: Number(message.dayCutoffHour) || 0,
        seenAt: Date.now(),
      };
      await ext.storage.local.set({ app });
      const state = await update();
      const now = Date.now();
      sendResponse({
        visits: T.visitsToSend({ ...state, app }, app.tracked.map(t => t.domain).filter(Boolean), now),
        until: now,
        sites: T.recentSites(state, now),
        version: ext.runtime.getManifest().version,
      });
    })();
    return true;
  }
  if (type === 'synced') {
    ext.storage.local.set({ sentUntil: Number(message.until) || 0 });
    return false;
  }
  // The bridge has loaded in a Recupero tab: hand it a site to track that was asked for before it opened
  if (type === 'bridge-ready') {
    sendResponse({ track: pendingTrack });
    pendingTrack = null;
    return false;
  }
  // From the popup
  if (type === 'status') {
    update().then(state => {
      const now = Date.now();
      const domains = trackedDomains(state);
      sendResponse({
        totals: T.todayTotals(state, now, state.app?.dayCutoffHour || 0),
        current: state.current,
        tracked: state.app?.tracked || [],
        appSeenAt: state.app?.seenAt || 0,
        sentUntil: state.sentUntil,
        waiting: state.visits.filter(v => v.end > state.sentUntil && domains.some(d => T.siteMatches(v.host, d)))
          .length,
        dayCutoffHour: state.app?.dayCutoffHour || 0,
        now,
      });
    });
    return true;
  }
  if (type === 'open-app') {
    openApp();
    return false;
  }
  if (type === 'track' && typeof message.domain === 'string') {
    openApp().then(({ tab, opened }) => {
      if (opened) pendingTrack = message.domain;
      else
        ext.tabs.sendMessage(tab.id, { type: 'recupero-track', domain: message.domain }).catch(() => {
          pendingTrack = message.domain;
          ext.tabs.reload(tab.id);
        });
    });
    return false;
  }
  return false;
});

update();
