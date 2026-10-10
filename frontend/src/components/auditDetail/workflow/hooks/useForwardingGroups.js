import { useEffect, useMemo, useState } from "react";

import { getForwardingGroups } from "../../../../services/audit/workflow/forwardingGroupsService";

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

/** Carrega e filtra localmente os grupos de destino de uma auditoria. */
export function useForwardingGroups(auditNumber, isOpen) {
  const [groups, setGroups] = useState([]);
  const [filter, setFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || groups.length) return undefined;

    let active = true;
    getForwardingGroups(auditNumber)
      .then((result) => {
        if (active) setGroups(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [auditNumber, groups.length, isOpen]);

  const filteredGroups = useMemo(() => {
    const normalizedFilter = normalize(filter);
    if (!normalizedFilter) return groups;
    return groups.filter((group) => normalize(group.name).includes(normalizedFilter));
  }, [filter, groups]);

  return { error, filter, filteredGroups, isLoading, setFilter };
}
