import type { DeadlockMatch } from '../types/deadlock';
import { getMatchMode } from './deadlock-utils';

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

export const BLITZ_PROBE_MATCH_COUNT = 6;
const BLITZ_REQUEST_TIMEOUT_MS = 25_000;

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value != null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * A DeadlockMatch for this account from Blitz's `/deadlock/match/{id}` JSON, read the way Valve's match
 * metadata is laid out (`match_info` with `players`, `winning_team`, `duration_s`, `start_time`…). Undefined when
 * the account isn't in the match or a needed field is missing.
 */
export function parseBlitzMatch(json: unknown, accountId: string, fallbackMatchId?: number): DeadlockMatch | undefined {
  const info = asRecord(asRecord(json)?.match_info);
  if (!info || !Array.isArray(info.players)) return undefined;
  const player = info.players.map(asRecord).find(entry => String(entry?.account_id) === accountId);
  const startSeconds = num(info.start_time);
  const heroId = num(player?.hero_id);
  if (!player || startSeconds == null || heroId == null) return undefined;
  const team = num(player.team);
  const winner = num(info.winning_team);
  const botDifficulty = num(info.bot_difficulty) ?? 0;
  const mode = getMatchMode(info.game_mode, info.match_mode);
  const start = startSeconds * 1000;
  return {
    matchId: num(info.match_id) ?? fallbackMatchId ?? 0,
    start,
    end: start + Math.max(0, num(info.duration_s) ?? 0) * 1000,
    heroId,
    mode: botDifficulty > 0 && mode === 'standard' ? 'bot' : mode,
    won: team != null && winner != null ? team === winner : undefined,
    kills: num(player.kills) ?? 0,
    deaths: num(player.deaths) ?? 0,
    assists: num(player.assists) ?? 0,
  };
}

export interface BlitzApiProgress {
  lines: string[];
  matches: DeadlockMatch[];
}

async function getText(path: string): Promise<{ status: number; text: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BLITZ_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${BLITZ_API_BASE}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    return { status: response.status, text: await response.text() };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Calls Blitz's own JSON endpoints directly from the app: the match list, then the newest matches, read into
 * DeadlockMatches. `onProgress` gets every step as it happens, errors included.
 */
export async function probeBlitzApi(
  accountId: string,
  onProgress: (progress: BlitzApiProgress) => void,
): Promise<void> {
  const lines: string[] = [];
  const matches: DeadlockMatch[] = [];
  const report = (line?: string) => {
    if (line) lines.push(line);
    onProgress({ lines: [...lines], matches: [...matches] });
  };
  report('Fetching match list…');
  let ids: unknown[];
  try {
    const list = await getText(`/deadlock/match_list/ids/${accountId}`);
    report(`${list.status} ${list.text.length}B match list`);
    const parsed: unknown = JSON.parse(list.text);
    if (!Array.isArray(parsed)) {
      report(`Match list was not a list: ${list.text.slice(0, 200)}`);
      return;
    }
    ids = parsed;
  } catch (error) {
    report(`Match list failed: ${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  report(`${ids.length} match ids, newest: ${ids.slice(0, 5).join(', ')}`);
  for (const id of ids.slice(0, BLITZ_PROBE_MATCH_COUNT)) {
    try {
      const response = await getText(`/deadlock/match/${id}`);
      const json: unknown = JSON.parse(response.text);
      const match = parseBlitzMatch(json, accountId, Number(id));
      if (match) {
        matches.push(match);
        report(`${response.status} ${Math.round(response.text.length / 1000)}KB match ${id}: read OK`);
      } else {
        const info = asRecord(asRecord(json)?.match_info) ?? {};
        const { players: _players, damage_matrix: _damage, ...scalars } = info;
        const mine = asRecord(info.players ? (info.players as unknown[])[0] : undefined);
        report(
          `${response.status} match ${id}: could not read it. match_info:\n${summarizeJson(scalars, 2)}\nfirst player:\n${summarizeJson(mine ?? 'none', 2)}`,
        );
      }
    } catch (error) {
      report(`Match ${id} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  report('Done.');
}
