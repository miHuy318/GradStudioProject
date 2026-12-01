import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Loads one thing from the API and tells the screen which of three states it is in.
//   const list = useApi('/api/bookings');
//   list.status  'loading' | 'error' | 'ready'
//   list.data    the answer (when ready)
//   list.error   an ApiError (when error)
//   list.reload  loads again, without reloading the page (the Retry button)
//   list.setData replaces the data with the answer of an action (no page reload needed)
// Pass null as the path to wait (nothing is sent). One request per load.
export function useApi(path) {
  const [state, setState] = useState({ status: path ? 'loading' : 'idle', data: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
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
  const setData = useCallback((data) => setState({ status: 'ready', data, error: null }), []);
  return { ...state, reload, setData };
}