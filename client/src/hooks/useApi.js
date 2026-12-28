import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

// Loads one thing from the API and tells the screen which of three states it is in.
//   const list = useApi('/api/bookings');
//   list.status   'loading' | 'error' | 'ready'
//   list.data     the answer (when ready)
//   list.error    an ApiError (when error)
//   list.reload   loads again and shows "loading" (the Retry button)
//   list.refresh  loads again quietly: no loading state, a failure is ignored, and the
//                 answer is dropped if the screen changed the data meanwhile (used by usePolling)
//   list.setData  replaces the data with the answer of an action (no page reload needed)
// Pass null as the path to wait (nothing is sent). One request per load.
export function useApi(path) {
  const [state, setState] = useState({ status: path ? 'loading' : 'idle', data: null, error: null });
  const [tick, setTick] = useState(0);
  const version = useRef(0);
  const pathRef = useRef(path);
  pathRef.current = path;

  useEffect(() => {
    version.current += 1;
    if (!path) {
      setState({ status: 'idle', data: null, error: null });
      return undefined;
    }
    let live = true;
    setState((s) => ({ status: 'loading', data: tick === 0 ? null : s.data, error: null }));
    api(path)
      .then((data) => live && setState({ status: 'ready', data, error: null }))
      .catch((error) => live && setState({ status: 'error', data: null, error }));
    return () => {
      live = false;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const setData = useCallback((data) => {
    version.current += 1;
    setState({ status: 'ready', data, error: null });
  }, []);

  const refresh = useCallback(async () => {
    const asked = pathRef.current;
    if (!asked) return;
    const v = version.current;
    try {
      const data = await api(asked);
      if (v !== version.current || asked !== pathRef.current) return;
      setState((s) =>
        s.status === 'ready' && JSON.stringify(s.data) === JSON.stringify(data)
          ? s
          : { status: 'ready', data, error: null },
      );
    } catch {
      // A quiet refresh never replaces what the user sees with an error.
    }
  }, []);

  return { ...state, reload, refresh, setData };
}
