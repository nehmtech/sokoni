// A CUSTOM HOOK: loads one page of a list, with loading and error states.
import { useEffect, useState } from "react";
import { asList } from "../utils";

// Loads one page of a list from the API and reloads when the params change.
//   const { rows, count, loading, error, reload } = usePaged(getAdminUsers, { page, search });
// `fetcher` must be a function from api.js (it never changes, so it is not a dependency).
export function usePaged(fetcher, params) {
  const [data, setData] = useState({ rows: [], count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0); // bump it to reload the same page

  const key = JSON.stringify(params);

  useEffect(() => {
    let cancelled = false; // ignore answers that arrive after the params changed
    setLoading(true);
    setError("");

    fetcher(JSON.parse(key))
      .then((result) => {
        if (cancelled) return;
        const rows = asList(result);
        setData({ rows, count: result?.count ?? rows.length });
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [fetcher, key, tick]);

  return { ...data, loading, error, reload: () => setTick((n) => n + 1) };
}
