import { useState, useEffect } from 'react';

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

/**
 * Batch-fetch product links for multiple tasks at once
 * Returns a map: { [taskId]: Array<ProductLink> }
 * 
 * @param {Array<number|string>} taskIds - Array of task IDs to fetch links for
 * @param {Object} authHeaders - Authentication headers
 * @param {boolean} enabled - Whether to fetch (default: true)
 */
export function useProductLinks(taskIds = [], authHeaders = {}, enabled = true) {
  const [linksMap, setLinksMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let aborted = false;

    async function fetchBatch() {
      // Skip if disabled or no tasks
      if (!enabled || !taskIds.length) {
        setLinksMap({});
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const idsParam = taskIds.join(',');
        const res = await fetch(
          `${BASE_URL}/task_product_links_batch.php?task_ids=${idsParam}`,
          { headers: { ...authHeaders } }
        );

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();
        
        if (!aborted) {
          if (data?.success) {
            setLinksMap(data.links || {});
          } else {
            throw new Error(data?.error || 'Failed to fetch product links');
          }
        }
      } catch (err) {
        if (!aborted) {
          console.error('Error fetching product links:', err);
          setError(err.message);
          setLinksMap({});
        }
      } finally {
        if (!aborted) {
          setLoading(false);
        }
      }
    }

    fetchBatch();

    return () => {
      aborted = true;
    };
  }, [taskIds.join(','), enabled]); // Stringify taskIds for stable dependency

  return { linksMap, loading, error };
}