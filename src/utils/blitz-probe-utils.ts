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
