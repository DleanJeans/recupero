import { useEffect, useRef } from 'react';

/** Saves a half-typed field when it goes away (tab switched, sheet closed), since it may never get a blur event. */
export function useCommitOnUnmount(commit: () => void) {
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => () => latest.current(), []);
}
