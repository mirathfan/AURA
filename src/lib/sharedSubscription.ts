/** Share one live source per complete owner/query key. No value survives the final unsubscribe. */
export function createSharedSubscription<T, E = unknown>() {
  type Observer = { next: (value: T) => void; error: (err: E) => void };
  type Entry = { observers: Set<Observer>; latest?: { value: T }; stop?: () => void };
  const entries = new Map<string, Entry>();

  return (
    key: string,
    attach: (next: Observer["next"], error: Observer["error"]) => () => void,
    next: Observer["next"],
    error: Observer["error"],
  ) => {
    const observer = { next, error };
    let watch = entries.get(key);
    if (watch) {
      watch.observers.add(observer);
      if (watch.latest) next(watch.latest.value);
    } else {
      const entry: Entry = { observers: new Set([observer]) };
      watch = entry;
      entries.set(key, entry);
      try {
        entry.stop = attach(value => {
          if (entries.get(key) !== entry) return;
          entry.latest = { value };
          for (const listener of entry.observers) listener.next(value);
        }, err => {
          if (entries.get(key) !== entry) return;
          entries.delete(key);
          entry.latest = undefined;
          for (const listener of entry.observers) listener.error(err);
          entry.observers.clear();
        });
      } catch (err) {
        entries.delete(key);
        throw err;
      }
    }
    const entry = watch;
    return () => {
      if (!entry.observers.delete(observer) || entry.observers.size) return;
      if (entries.get(key) === entry) entries.delete(key);
      entry.latest = undefined;
      entry.stop?.();
    };
  };
}
