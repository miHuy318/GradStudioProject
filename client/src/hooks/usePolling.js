import { useEffect, useRef } from 'react';

// Calls `task` every `ms` milliseconds while the tab is visible, and once when the tab
// becomes visible again. Pass enabled=false to stop (for example while loading).
export function usePolling(task, ms, enabled = true) {
  const latest = useRef(task);
  latest.current = task;

  useEffect(() => {
    if (!enabled) return undefined;
    const run = () => {
      if (!document.hidden) latest.current();
    };
    const timer = setInterval(run, ms);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [ms, enabled]);
}
