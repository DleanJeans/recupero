// The extension's bookkeeping as plain functions, shared by background.js and popup.js and tested in
// .jest/browserExtension.test.ts. No browser APIs in here.
(function (root) {
  /** Visits shorter than this are dropped; same-site visits closer than JOIN_GAP_MS are joined. */
  const MIN_VISIT_MS = 1000;
  const JOIN_GAP_MS = 5000;
  /** Visits are kept this long, so a week without opening Recupero loses nothing. */
  const KEEP_MS = 8 * 24 * 60 * 60 * 1000;
  /** A running visit not checked for this long means the computer slept or the browser was closed. */
  const STALE_MS = 3 * 60 * 1000;
  /** No mouse or keys for this long pauses counting (unless the tab plays sound). */
  const IDLE_SECONDS = 120;

  /** "https://www.youtube.com/watch" -> "youtube.com". Empty for anything that isn't a web page. */
  function hostOf(url) {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return '';
    try {
      return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    } catch (e) {
      return '';
    }
  }

  /** Whether a visited host belongs to a tracked site; subdomains count (m.youtube.com is youtube.com). */
  function siteMatches(host, domain) {
    return host === domain || host.endsWith(`.${domain}`);
  }

  /** The visits with this one added: joined to the last one when it's the same site right after it. */
  function addVisit(visits, visit) {
    if (!visit.host || visit.end - visit.start < MIN_VISIT_MS) return visits;
    const last = visits[visits.length - 1];
    if (last && last.host === visit.host && visit.start - last.end < JOIN_GAP_MS && visit.start >= last.start) {
      return [...visits.slice(0, -1), { ...last, end: Math.max(last.end, visit.end) }];
    }
    return [...visits, { host: visit.host, start: visit.start, end: visit.end }];
  }

  /**
   * The next state for the site the person is on now (`host`, empty for none) at `now`. A running visit is
   * closed when the site changes, or at its last check when it went stale (sleep, browser closed).
   */
  function step(state, host, now) {
    let visits = (state.visits || []).filter(v => v.end > now - KEEP_MS);
    let current = state.current || null;
    if (current && now - current.lastSeen > STALE_MS) {
      visits = addVisit(visits, { host: current.host, start: current.start, end: current.lastSeen });
      current = null;
    }
    if (current && current.host === host) {
      current = { ...current, lastSeen: now };
    } else {
      if (current) visits = addVisit(visits, { host: current.host, start: current.start, end: now });
      current = host ? { host, start: now, lastSeen: now } : null;
    }
    return { ...state, visits, current };
  }

  /** Visits to tracked sites to hand to the app, the running one cut at `now`. */
  function visitsToSend(state, domains, now) {
    const all = [...(state.visits || [])];
    if (state.current) all.push({ host: state.current.host, start: state.current.start, end: now });
    return all.filter(v => domains.some(d => siteMatches(v.host, d)));
  }

  /** Start of today, where a day starts at `cutoffHour` (as the app's Day cutoff setting). */
  function dayStart(now, cutoffHour) {
    const d = new Date(now);
    d.setHours(cutoffHour || 0, 0, 0, 0);
    if (d.getTime() > now) d.setDate(d.getDate() - 1);
    return d.getTime();
  }

  /** Time per site since the start of today, longest first: [{ host, ms }]. */
  function todayTotals(state, now, cutoffHour) {
    const from = dayStart(now, cutoffHour);
    const totals = new Map();
    const all = [...(state.visits || [])];
    if (state.current) all.push({ host: state.current.host, start: state.current.start, end: now });
    for (const v of all) {
      const ms = Math.min(v.end, now) - Math.max(v.start, from);
      if (ms > 0) totals.set(v.host, (totals.get(v.host) || 0) + ms);
    }
    return [...totals].map(([host, ms]) => ({ host, ms })).sort((a, b) => b.ms - a.ms);
  }

  /** Sites visited in the kept window (a week), most time first: [{ host, ms }]. Feeds the app's site picker. */
  function recentSites(state, now) {
    const totals = new Map();
    const all = [...(state.visits || [])];
    if (state.current) all.push({ host: state.current.host, start: state.current.start, end: now });
    for (const v of all) totals.set(v.host, (totals.get(v.host) || 0) + Math.max(0, v.end - v.start));
    return [...totals]
      .map(([host, ms]) => ({ host, ms }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 40);
  }

  /** "1h 05m", "38m", "12s" */
  function formatDuration(ms) {
    const totalMin = Math.floor(ms / 60000);
    if (totalMin < 1) return `${Math.max(0, Math.floor(ms / 1000))}s`;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
  }

  const api = {
    MIN_VISIT_MS,
    JOIN_GAP_MS,
    KEEP_MS,
    STALE_MS,
    IDLE_SECONDS,
    hostOf,
    siteMatches,
    addVisit,
    step,
    visitsToSend,
    dayStart,
    todayTotals,
    recentSites,
    formatDuration,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RecuperoTracker = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
