// Calls `run` once at the start and then every `intervalMs`, never two at the same time. A run that
// fails is reported to `onError` and the scheduler goes on.
export function startScheduler({ run, intervalMs, onError }) {
  let busy = false;
  let stopped = false;
  const tick = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      await run();
    } catch (err) {
      onError(err);
    } finally {
      busy = false;
    }
  };
  setImmediate(tick);
  const timer = setInterval(tick, intervalMs);
  return {
    stop() {
      stopped = true;
      clearInterval(timer);
    },
  };
}
