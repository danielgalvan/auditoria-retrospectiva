import { useMemo, useState } from "react";

import { normalizeFilterText } from "../../../utils/normalizeFilterText";

export function useGroupAuditorFilters(groups, clearSelection, filters, setFilters) {
  const filter = filters.filter ?? "";
  const statusFilter = filters.statusFilter ?? "all";
  const roleFilter = filters.roleFilter ?? "all";
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const visibleGroups = useMemo(() => {
    const normalizedFilter = normalizeFilterText(filter);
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

  function updateFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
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
    updateRoleFilter: (value) => updateFilter("roleFilter", value),
    updateStatusFilter: (value) => updateFilter("statusFilter", value),
    updateTextFilter: (value) => updateFilter("filter", value),
    visibleGroups,
  };
}
