// Runs in the Recupero web app's tab. The app (src/hooks/use-browser-extension.ts) says which sites it tracks;
// this asks background.js for their visits and hands them to the page with postMessage. It also passes on a
// site the popup asked to track.
(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const APP = 'recupero-app';
  const EXTENSION = 'recupero-extension';
  let appReady = false;
  let pendingTrack = null;

  const post = message => window.postMessage({ source: EXTENSION, ...message }, window.location.origin);

  const flushTrack = () => {
    if (!appReady || !pendingTrack) return;
    post({ type: 'track', domain: pendingTrack });
    pendingTrack = null;
  };

  window.addEventListener('message', event => {
    if (event.source !== window || event.data?.source !== APP) return;
    const { type } = event.data;
    // Sent on load and whenever the app wants the latest visits (a tracked site changed, every few minutes)
    if (type === 'ready') {
      appReady = true;
      flushTrack();
      ext.runtime
        .sendMessage({ type: 'app-info', tracked: event.data.tracked, dayCutoffHour: event.data.dayCutoffHour })
        .then(response => {
          if (response)
            post({
              type: 'visits',
              visits: response.visits,
              until: response.until,
              sites: response.sites,
              version: response.version,
            });
        })
        .catch(() => {});
    }
    // The app turned the visits up to `until` into logs
    if (type === 'synced') ext.runtime.sendMessage({ type: 'synced', until: event.data.until }).catch(() => {});
  });

  // The app may have started before this script ran: ask it to say it's ready again
  post({ type: 'hello' });

  ext.runtime.onMessage.addListener(message => {
    if (message?.type === 'recupero-track' && typeof message.domain === 'string') {
      pendingTrack = message.domain;
      flushTrack();
    }
  });
  ext.runtime
    .sendMessage({ type: 'bridge-ready' })
    .then(response => {
      if (response?.track) {
        pendingTrack = response.track;
        flushTrack();
      }
    })
    .catch(() => {});
})();
