// Counts events per key inside a sliding time window (failed logins, reviews, reports).
export function createLimits(now = () => Date.now()) {
  const events = new Map();
  const recent = (key, windowMs) => (events.get(key) || []).filter(time => time > now() - windowMs);
  return {
    // true when the key already reached `max` events in the window
    over(key, max, windowMs) {
      const list = recent(key, windowMs);
      events.set(key, list);
      return list.length >= max;
    },
    record(key) {
      const list = events.get(key) || [];
      list.push(now());
      events.set(key, list);
    }
  };
}
