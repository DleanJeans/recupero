// The toolbar popup: today's time per site, which ones Recupero tracks, and a Track button for the rest.
(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const T = globalThis.RecuperoTracker;
  const $ = id => document.getElementById(id);

  const clock = (ms, cutoff) => {
    const d = new Date(T.dayStart(ms, cutoff));
    return d.toLocaleTimeString([], { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined });
  };
  const ago = (then, now) => {
    const min = Math.round((now - then) / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min} min ago`;
    const h = Math.round(min / 60);
    return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
  };

  // Google's icon service only for tracked sites: untracked names stay in the browser and get a letter.
  function favicon(host, tracked) {
    if (!tracked)
      return Object.assign(document.createElement('span'), {
        className: 'fav letter',
        textContent: host.charAt(0).toUpperCase(),
      });
    const img = document.createElement('img');
    img.className = 'fav';
    img.alt = '';
    img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
    return img;
  }

  function render(s) {
    $('since').textContent = `since ${clock(s.now, s.dayCutoffHour)}`;
    const trackedBy = host => s.tracked.find(t => T.siteMatches(host, t.domain));

    $('now').hidden = !s.current;
    if (s.current) {
      $('now-text').textContent = '';
      $('now-text').append('Now on ', Object.assign(document.createElement('b'), { textContent: s.current.host }));
      $('now-time').textContent = T.formatDuration(s.now - s.current.start);
    }

    const list = $('sites');
    list.replaceChildren();
    for (const { host, ms } of s.totals.slice(0, 12)) {
      const row = document.createElement('div');
      row.className = 'row';
      const name = document.createElement('span');
      name.className = 'nm';
      name.textContent = host;
      const tracked = trackedBy(host);
      if (tracked?.name) name.append(Object.assign(document.createElement('small'), { textContent: tracked.name }));
      let action;
      if (tracked) {
        action = Object.assign(document.createElement('span'), { className: 'tag', textContent: 'Tracked' });
      } else {
        action = Object.assign(document.createElement('button'), { className: 'track', textContent: 'Track' });
        action.title = 'Make a behavior in Recupero that logs time on this site';
        action.addEventListener('click', () => {
          ext.runtime.sendMessage({ type: 'track', domain: host });
          window.close();
        });
      }
      const time = Object.assign(document.createElement('span'), {
        className: 'tm',
        textContent: T.formatDuration(ms),
      });
      row.append(favicon(host, tracked), name, action, time);
      list.append(row);
    }
    $('empty').hidden = s.totals.length > 0;
    $('hint').hidden = s.appSeenAt > 0;
    const parts = [];
    if (s.sentUntil) parts.push(`Sent to Recupero ${ago(s.sentUntil, s.now)}`);
    if (s.waiting) parts.push(`${s.waiting} visit${s.waiting === 1 ? '' : 's'} waiting`);
    $('status').textContent = parts.join(' · ');
  }

  const refresh = () => ext.runtime.sendMessage({ type: 'status' }).then(render, () => {});
  $('open').addEventListener('click', () => {
    ext.runtime.sendMessage({ type: 'open-app' });
    window.close();
  });
  refresh();
  setInterval(refresh, 1000);
})();
