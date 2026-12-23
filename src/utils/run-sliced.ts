/** Work that can be done a bit at a time. */
export interface SlicedJob {
  readonly done: boolean;
  advance: (steps: number) => void;
}

const SLICE_MS = 8;
const STEPS_PER_CHECK = 20;

/**
 * Runs a job in slices of a few milliseconds with a pause between them, so a long one never freezes the screen.
 * Returns a function that stops it.
 */
export function runSliced(job: SlicedJob, onDone: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slice = () => {
    const started = Date.now();
    while (!job.done && Date.now() - started < SLICE_MS) job.advance(STEPS_PER_CHECK);
    if (job.done) onDone();
    else timer = setTimeout(slice, 0);
  };
  slice();
  return () => {
    if (timer !== undefined) clearTimeout(timer);
  };
}
