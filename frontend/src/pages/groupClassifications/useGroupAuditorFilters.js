import { useMemo, useState } from "react";

export function useGroupAuditorFilters(groups, clearSelection) {
  const [filter, setFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const visibleGroups = useMemo(() => {
    const normalizedFilter = filter.trim().toLocaleLowerCase("pt-BR");
    return groups.filter((group) => {
      const matchesText =
        !normalizedFilter ||
        `${group.name} ${group.sequence}`.toLocaleLowerCase("pt-BR").includes(normalizedFilter);
      const hasConfiguration = group.configurationSequence !== null;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && group.configured) ||
        (statusFilter === "unconfigured" && !hasConfiguration) ||
        (statusFilter === "inactive" && hasConfiguration && !group.configured);
      const matchesRole =
        roleFilter === "all" || (roleFilter === "none" && !group.role) || group.role === roleFilter;

      return matchesText && matchesStatus && matchesRole;
    });
  }, [filter, groups, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(visibleGroups.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageStart = (safeCurrentPage - 1) * itemsPerPage;
  const paginatedGroups = visibleGroups.slice(pageStart, pageStart + itemsPerPage);

  function updateFilter(setter, value) {
    setter(value);
    setCurrentPage(1);
    clearSelection();
  }

  function updateItemsPerPage(value) {
    setItemsPerPage(value);
    setCurrentPage(1);
  }

  return {
    currentPage: safeCurrentPage,
    filter,
    itemsPerPage,
    paginatedGroups,
    roleFilter,
    setCurrentPage,
    statusFilter,
    updateItemsPerPage,
    updateRoleFilter: (value) => updateFilter(setRoleFilter, value),
    updateStatusFilter: (value) => updateFilter(setStatusFilter, value),
    updateTextFilter: (value) => updateFilter(setFilter, value),
    visibleGroups,
  };
}
