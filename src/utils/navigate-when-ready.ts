const RETRY_MS = 250;
const MAX_RETRIES = 20;

/** Runs `go` once the navigator is up (a notification can open the app before it is). Returns a cancel. */
export function navigateWhenReady(navigationRef: { isReady: () => boolean }, go: () => void): () => void {
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const attempt = () => {
    if (navigationRef.isReady()) go();
    else if (attempts++ < MAX_RETRIES) timer = setTimeout(attempt, RETRY_MS);
  };
  attempt();
  return () => clearTimeout(timer);
}
