import { useEffect, useState } from 'react';

/** Current time in ms, refreshed every minute, for texts like "9h ago". */
export function useMinuteTick(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);
  return now;
}
