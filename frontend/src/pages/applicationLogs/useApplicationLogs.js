import { useCallback, useEffect, useState } from "react";

import { clearApplicationLogs, getApplicationLogs } from "../../services/applicationLogsService";

export function useApplicationLogs() {
  const [category, setCategory] = useState("error");
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");
  const [expandedLogs, setExpandedLogs] = useState([]);
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    let isCurrentRequest = true;

    getApplicationLogs(category)
      .then((data) => {
        if (!isCurrentRequest) return;
        setLogs(data);
        setError("");
      })
      .catch(() => {
        if (isCurrentRequest) setError("Não foi possível carregar os logs.");
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [category]);

  const clearLogs = useCallback(async () => {
    setIsClearing(true);

    try {
      await clearApplicationLogs(category);
      setLogs([]);
      setExpandedLogs([]);
      setError("");
    } catch {
      setError("Não foi possível limpar os logs.");
    } finally {
      setIsClearing(false);
    }
  }, [category]);

  const toggleLog = useCallback((key) => {
    setExpandedLogs((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }, []);

  return { category, logs, error, expandedLogs, isClearing, setCategory, clearLogs, toggleLog };
}
