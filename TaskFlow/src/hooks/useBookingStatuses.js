import * as React from "react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// simple in-memory cache: taskId -> { value, ts }
const cache = new Map();
const TTL_MS = 60_000; // 1 minute

export function useBookingStatuses(taskIds) {
  const ids = React.useMemo(
    () => (Array.isArray(taskIds) ? taskIds.map(String).filter(Boolean) : []),
    [taskIds]
  );

  const [map, setMap] = React.useState({}); // { [taskId]: status | null }

  React.useEffect(() => {
    if (!ids.length) {
      setMap({});
      return;
    }

    const now = Date.now();
    const fresh = {};
    const need = [];

    for (const id of ids) {
      const c = cache.get(id);
      if (c && now - c.ts < TTL_MS) fresh[id] = c.value;
      else need.push(id);
    }

    if (Object.keys(fresh).length) {
      setMap((m) => ({ ...m, ...fresh }));
    }

    if (!need.length) return;

    const qs = encodeURIComponent(need.join(","));
    fetch(`${BASE_URL}/task_car_bookings.php?task_ids=${qs}`)
      .then((r) => r.json())
      .then((res) => {
        const next = {};
        for (const row of res?.rows || []) {
          const tid = String(row.task_id);
          const val = row.status ?? null;
          cache.set(tid, { value: val, ts: Date.now() });
          next[tid] = val;
        }

        // any IDs not returned → cache as null to avoid refetch churn
        for (const id of need) {
          if (!(id in next)) {
            cache.set(id, { value: null, ts: Date.now() });
            next[id] = null;
          }
        }

        setMap((m) => ({ ...m, ...next }));
      })
      .catch(console.error);
  }, [JSON.stringify(ids)]); // stable dependency

  return map; // { [taskId]: "Pending" | "Confirmed" | null }
}
