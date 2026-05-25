import { useState, useEffect, useCallback } from "react";
import { API_BASE } from "../config";
import { normaliser } from "../utils";

/**
 * Hook principal : charge tous les lancements depuis /encours/pool
 * (étagère + en cours en un seul appel)
 * Rafraîchissement automatique toutes les 2 minutes.
 */
export default function usePool() {
  const [data,      setData]      = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [lastFetch, setLastFetch] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const MAX_RETRIES = 3;
    const RETRY_DELAY_MS = 2000;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(`${API_BASE}/encours/pool`);
        if (!res.ok) throw new Error(`Serveur HTTP ${res.status}`);
        const json = await res.json();
        if (!Array.isArray(json)) throw new Error("Réponse inattendue du serveur");
        setData(json.map(normaliser));
        setLastFetch(new Date());
        setLoading(false);
        return;
      } catch (e) {
        if (attempt < MAX_RETRIES) {
          await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
        } else {
          setError(e.message);
          setLoading(false);
        }
      }
    }
  }, []);

  // Chargement initial
  useEffect(() => { fetchData(); }, [fetchData]);

  // Pas d'auto-refresh — bouton Actualiser manuel uniquement

  return { data, loading, error, lastFetch, refetch: fetchData };
}