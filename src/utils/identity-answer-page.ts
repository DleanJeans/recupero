/** Wait for an AI Overview to show up before going to AI Mode. */
const NO_OVERVIEW_MS = 5000;
/** Wait for an AI Overview that is there but has no answer in the asked format. */
const UNREADABLE_OVERVIEW_MS = 12000;

/** What the page tells the app: its text, and where it is. */
export interface AnswerPage {
  place: 'search' | 'ai-mode' | 'robot-check';
  text: string;
}

/** Tells the page that its answer was read, so it stays on it instead of trying AI Mode. */
export const ANSWER_READ_SCRIPT = 'window.__recuperoAnswerRead = true; true;';

/**
 * Runs inside Google's page and posts its text over and over, as the answer is written bit by bit. With no AI Overview
 * it taps AI Mode, and opens its address if that did nothing.
 */
export const getAnswerPageScript = (aiModeUrl: string) => `
(function () {
  if (window.__recuperoReading) return;
  window.__recuperoReading = true;
  var opened = Date.now(), seen = 0, left = false;
  function inAiMode() { return /[?&]udm=50(&|$)/.test(location.search); }
  function goToAiMode() {
    left = true;
    var link = document.querySelector('a[href*="udm=50"]');
    if (link) link.click();
    setTimeout(function () { if (!inAiMode()) location.href = ${JSON.stringify(aiModeUrl)}; }, link ? 2000 : 0);
  }
  function read() {
    var text = document.body ? document.body.innerText : '';
    var robot = /^\\/sorry/.test(location.pathname);
    var mode = inAiMode();
    if (!robot && !mode && !left && !window.__recuperoAnswerRead && location.pathname === '/search') {
      var has = /AI Overview/i.test(text) && !/AI Overview is not available|can.t generate an AI overview/i.test(text);
      if (has && !seen) seen = Date.now();
      if (has ? Date.now() - seen > ${UNREADABLE_OVERVIEW_MS} : Date.now() - opened > ${NO_OVERVIEW_MS}) goToAiMode();
    }
    window.ReactNativeWebView.postMessage(JSON.stringify({
      place: robot ? 'robot-check' : mode || left ? 'ai-mode' : 'search',
      text: text.slice(0, 60000)
    }));
  }
  setInterval(read, 700);
  read();
})();
true;
`;

/** Reads what the script posted; anything else is ignored. */
export function parseAnswerPage(data: string): AnswerPage | null {
  try {
    const { place, text } = JSON.parse(data) as Partial<AnswerPage>;
    if (place !== 'search' && place !== 'ai-mode' && place !== 'robot-check') return null;
    return typeof text === 'string' ? { place, text } : null;
  } catch {
    return null;
  }
}
