import { useCallback, useEffect, useState } from "react";

import { getApplicationLogs } from "../../services/observability/applicationLogsService";
import { defaultApplicationLogPeriod } from "./applicationLogsConfig";

const PAGE_SIZE = 50;
const emptyFilters = () => ({
  ...defaultApplicationLogPeriod(),
  username: "",
  profileCode: "",
  category: "",
  action: "",
  outcome: "",
  resourceType: "",
  resourceId: "",
  operationId: "",
});

export function useApplicationLogs() {
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [pageOffset, setPageOffset] = useState(0);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [expandedLogs, setExpandedLogs] = useState([]);

  useEffect(() => {
    let isCurrentRequest = true;

    getApplicationLogs(appliedFilters, { offset: pageOffset, limit: PAGE_SIZE })
      .then((data) => {
        if (!isCurrentRequest) return;
        setResult(data);
        setExpandedLogs([]);
      })
      .catch((requestError) => {
        if (!isCurrentRequest) return;
        setResult({ items: [], total: 0 });
        setError(
          requestError.status === 403
            ? "Apenas perfis de Gestão podem consultar os logs."
            : "Não foi possível carregar os logs. Verifique a conexão e tente novamente.",
        );
      })
      .finally(() => {
        if (isCurrentRequest) setIsLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [appliedFilters, pageOffset]);

  const updateFilter = useCallback((name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
  }, []);

  const applyFilters = useCallback(
    (event) => {
      event?.preventDefault();
      setIsLoading(true);
      setError("");
      setPageOffset(0);
      setAppliedFilters({ ...filters });
    },
    [filters],
  );

  const resetFilters = useCallback(() => {
    const defaults = emptyFilters();
    setIsLoading(true);
    setError("");
    setFilters(defaults);
    setPageOffset(0);
    setAppliedFilters(defaults);
  }, []);

  const toggleLog = useCallback((key) => {
    setExpandedLogs((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }, []);

  const changePage = useCallback((nextOffset) => {
    setIsLoading(true);
    setError("");
    setPageOffset(Math.max(0, nextOffset));
  }, []);

  return {
    filters,
    updateFilter,
    applyFilters,
    resetFilters,
    logs: result.items,
    total: result.total,
    pageOffset,
    pageSize: PAGE_SIZE,
    changePage,
    error,
    isLoading,
    expandedLogs,
    toggleLog,
  };
}
