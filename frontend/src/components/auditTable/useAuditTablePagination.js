import { useEffect, useMemo, useRef, useState } from "react";

import { sortAuditsByCriteria } from "./preferences/multiSort/auditMultiSort";

function useAuditTablePagination(audits, sortCriteria, options = {}) {
  const {
    serverPaginated = false,
    onServerPageChange,
    initialPage = 1,
    initialItemsPerPage = 10,
  } = options;
  const [currentPage, setCurrentPageState] = useState(initialPage);
  const [itemsPerPage, setItemsPerPage] = useState(initialItemsPerPage);
  const previousCriteriaRef = useRef(sortCriteria);

  useEffect(() => {
    if (!haveSameCriteria(previousCriteriaRef.current, sortCriteria)) setCurrentPageState(1);
    previousCriteriaRef.current = sortCriteria;
  }, [sortCriteria]);

  const sortedAudits = useMemo(
    () => (serverPaginated ? audits : sortAuditsByCriteria(audits, sortCriteria)),
    [audits, serverPaginated, sortCriteria],
  );
  const clientPaginatedAudits = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedAudits.slice(startIndex, startIndex + itemsPerPage);
  }, [currentPage, itemsPerPage, sortedAudits]);

  async function setCurrentPage(page) {
    if (page === currentPage) return;
    if (serverPaginated) {
      const pageLoaded = await onServerPageChange?.(page, itemsPerPage);
      if (pageLoaded) setCurrentPageState(page);
      return;
    }
    setCurrentPageState(page);
  }

  async function changeItemsPerPage(value) {
    if (serverPaginated) {
      const pageLoaded = await onServerPageChange?.(1, value);
      if (!pageLoaded) return;
    }
    setItemsPerPage(value);
    setCurrentPageState(1);
  }

  function setPageToFirst() {
    setCurrentPageState(1);
  }

  return {
    currentPage,
    itemsPerPage,
    paginatedAudits: serverPaginated ? audits : clientPaginatedAudits,
    setCurrentPage,
    setPageToFirst,
    changeItemsPerPage,
  };
}

function haveSameCriteria(left, right) {
  return (
    left.length === right.length &&
    left.every(
      (criterion, index) =>
        criterion.columnId === right[index].columnId &&
        criterion.direction === right[index].direction,
    )
  );
}

export default useAuditTablePagination;
