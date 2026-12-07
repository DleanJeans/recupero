/** Experiment: load a Blitz profile in a WebView and see what its page loads and shows. */

export function getBlitzProfileUrl(accountId: string): string {
  return `https://blitz.gg/deadlock/profile/${accountId}`;
}

const MAX_NET_ENTRIES = 40;
const SKIPPED_URL = /\.(js|css|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|map)(\?|$)/i;

/** Runs before the page's own scripts: reports every fetch / XHR response (url, status, size, first 300 chars). */
export const PROBE_BEFORE_SCRIPT = `
(function () {
  var send = function (o) { try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} };
  var originalFetch = window.fetch;
  if (originalFetch) {
    window.fetch = function () {
      var args = arguments;
      var url = (args[0] && args[0].url) || args[0];
      return originalFetch.apply(this, args).then(function (response) {
        try {
          response.clone().text().then(function (text) {
            send({ t: 'net', k: 'fetch', u: String(url), s: response.status, n: text.length, p: text.slice(0, 300) });
          });
        } catch (e) {}
        return response;
      });
    };
  }
  var proto = XMLHttpRequest.prototype;
  var open = proto.open;
  var sendXhr = proto.send;
  proto.open = function (method, url) { this.__probeUrl = url; return open.apply(this, arguments); };
  proto.send = function () {
    var xhr = this;
    xhr.addEventListener('load', function () {
      try {
        var text = typeof xhr.responseText === 'string' ? xhr.responseText : '';
        send({ t: 'net', k: 'xhr', u: String(xhr.__probeUrl), s: xhr.status, n: text.length, p: text.slice(0, 300) });
      } catch (e) {}
    });
    return sendXhr.apply(this, arguments);
  };
})();
true;
`;

/** Runs when the page has loaded: reports the visible text after 5 s and again after 12 s. */
export const PROBE_AFTER_SCRIPT = `
(function () {
  var send = function (o) { try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} };
  var snapshot = function () {
    var text = document.body ? document.body.innerText : '';
    send({ t: 'dom', href: location.href, title: document.title, n: text.length, p: text.slice(0, 2500) });
  };
  setTimeout(snapshot, 5000);
  setTimeout(snapshot, 12000);
})();
true;
`;

export interface ProbeNetEntry {
  kind: string;
  url: string;
  status: number;
  size: number;
  preview: string;
}

export interface ProbeDom {
  href: string;
  title: string;
  textLength: number;
  text: string;
}

export interface ProbeState {
  net: ProbeNetEntry[];
  dom?: ProbeDom;
}

export const EMPTY_PROBE: ProbeState = { net: [] };

/** Adds one message from the page to the probe state. Unknown or malformed messages leave it unchanged. */
export function applyProbeMessage(state: ProbeState, raw: string): ProbeState {
  let message: Record<string, unknown>;
  try {
    message = JSON.parse(raw);
  } catch {
    return state;
  }
  if (message == null || typeof message !== 'object') return state;
  if (message.t === 'dom') {
    return {
      ...state,
      dom: {
        href: String(message.href ?? ''),
        title: String(message.title ?? ''),
        textLength: Number(message.n) || 0,
        text: String(message.p ?? ''),
      },
    };
  }
  if (message.t !== 'net') return state;
  const url = String(message.u ?? '');
  if (!url || SKIPPED_URL.test(url) || state.net.length >= MAX_NET_ENTRIES) return state;
  return {
    ...state,
    net: [
      ...state.net,
      {
        kind: String(message.k ?? ''),
        url,
        status: Number(message.s) || 0,
        size: Number(message.n) || 0,
        preview: String(message.p ?? ''),
      },
    ],
  };
}

/** Whether the text looks like a bot check instead of the profile. */
export function looksLikeChallenge(text: string): boolean {
  return /just a moment|verify you are human|checking your browser|enable javascript|attention required/i.test(text);
}

/** Plain-text report of a probe run, to copy and paste back. */
export function formatProbeReport(url: string, state: ProbeState): string {
  const lines = [`Blitz probe: ${url}`];
  if (state.dom) {
    lines.push(
      `Final URL: ${state.dom.href}`,
      `Title: ${state.dom.title}`,
      `Bot check: ${looksLikeChallenge(`${state.dom.title} ${state.dom.text}`) ? 'LOOKS LIKE YES' : 'no'}`,
      `Visible text: ${state.dom.textLength} chars`,
      '--- text start ---',
      state.dom.text,
      '--- text end ---',
    );
  } else {
    lines.push('No page text captured yet.');
  }
  lines.push(`Network calls (${state.net.length}):`);
  for (const entry of state.net) {
    lines.push(`${entry.status} ${entry.kind} ${entry.size}B ${entry.url}`, `   ${entry.preview.replace(/\s+/g, ' ')}`);
  }
  return lines.join('\n');
}

export const BLITZ_API_BASE = 'https://deadlock.v2.iesdev.com';

const MAX_SUMMARY_KEYS = 45;
const MAX_SUMMARY_STRING = 40;
const MAX_SUMMARY_CHARS = 3500;

function summarizeLines(value: unknown, depth: number, maxDepth: number, indent: string): string[] {
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return [String(value)];
  if (typeof value === 'string') {
    return [JSON.stringify(value.length > MAX_SUMMARY_STRING ? `${value.slice(0, MAX_SUMMARY_STRING)}…` : value)];
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return ['[]'];
    if (depth >= maxDepth) return [`[${value.length} items]`];
    const [first, ...rest] = summarizeLines(value[0], depth + 1, maxDepth, `${indent}  `);
    return [`[${value.length} items] first: ${first}`, ...rest];
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (depth >= maxDepth) return [`{${entries.length} keys}`];
    const lines = ['{'];
    for (const [key, child] of entries.slice(0, MAX_SUMMARY_KEYS)) {
      const [head, ...tail] = summarizeLines(child, depth + 1, maxDepth, `${indent}  `);
      lines.push(`${indent}  ${key}: ${head}`, ...tail);
    }
    if (entries.length > MAX_SUMMARY_KEYS) lines.push(`${indent}  … ${entries.length - MAX_SUMMARY_KEYS} more keys`);
    lines.push(`${indent}}`);
    return lines;
  }
  return [String(value)];
}

/** Indented outline of a JSON value: keys with short scalar values, arrays as a count plus their first item. */
export function summarizeJson(value: unknown, maxDepth = 3): string {
  const text = summarizeLines(value, 0, maxDepth, '').join('\n');
  return text.length > MAX_SUMMARY_CHARS ? `${text.slice(0, MAX_SUMMARY_CHARS)}\n…cut` : text;
}

/** The entry of `match_info.players` for this account, if the match JSON has one. */
export function findProbePlayer(match: unknown, accountId: string): unknown {
  const info = (match as { match_info?: { players?: unknown } } | null)?.match_info;
  if (!info || !Array.isArray(info.players)) return undefined;
  return info.players.find(player => String((player as { account_id?: unknown })?.account_id) === accountId);
}

/** Calls Blitz's own JSON endpoints directly from the app and returns a text report of their shape. */
export async function probeBlitzApi(accountId: string): Promise<string> {
  const lines: string[] = [];
  const get = async (path: string) => {
    const response = await fetch(`${BLITZ_API_BASE}${path}`, { headers: { Accept: 'application/json' } });
    const text = await response.text();
    lines.push(`${response.status} ${text.length}B ${path}`);
    return { ok: response.ok, text };
  };
  try {
    const list = await get(`/deadlock/match_list/ids/${accountId}`);
    const ids: unknown = list.ok ? JSON.parse(list.text) : [];
    if (!Array.isArray(ids)) return [...lines, 'Match list was not a list.'].join('\n');
    lines.push(`Match ids: ${ids.length}, newest: ${ids.slice(0, 5).join(', ')}`);
    for (const id of ids.slice(0, 2)) {
      const match = await get(`/deadlock/match/${id}`);
      if (!match.ok) continue;
      const json: unknown = JSON.parse(match.text);
      const info = (json as { match_info?: Record<string, unknown> }).match_info;
      const { players: _players, damage_matrix: _damage, ...scalars } = info ?? {};
      lines.push(`--- match ${id}: top-level keys: ${Object.keys(json as object).join(', ')}`);
      lines.push(`match_info (without players/damage_matrix):\n${summarizeJson(scalars, 2)}`);
      lines.push(`this player:\n${summarizeJson(findProbePlayer(json, accountId) ?? 'not found', 2)}`);
    }
  } catch (error) {
    lines.push(`Failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return lines.join('\n');
}
