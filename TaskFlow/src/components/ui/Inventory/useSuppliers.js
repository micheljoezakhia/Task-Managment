import { useEffect, useState } from "react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

export function useSuppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE_URL}/get_suppliers.php`, {
      credentials: "include",
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) setSuppliers(data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return { suppliers, loading };
}
