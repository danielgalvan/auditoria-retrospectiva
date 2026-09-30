import { useEffect, useMemo, useRef, useState } from "react";

import { sortAuditsByCriteria } from "../components/auditTable/auditMultiSort";

function useAuditTablePagination(audits, sortCriteria) {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const previousCriteriaRef = useRef(sortCriteria);

  useEffect(() => {
    if (!haveSameCriteria(previousCriteriaRef.current, sortCriteria)) setCurrentPage(1);
    previousCriteriaRef.current = sortCriteria;
  }, [sortCriteria]);

  const sortedAudits = useMemo(
    () => sortAuditsByCriteria(audits, sortCriteria),
    [audits, sortCriteria],
  );
  const paginatedAudits = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedAudits.slice(startIndex, startIndex + itemsPerPage);
  }, [currentPage, itemsPerPage, sortedAudits]);

  function changeItemsPerPage(value) {
    setItemsPerPage(value);
    setCurrentPage(1);
  }

  return {
    currentPage,
    itemsPerPage,
    paginatedAudits,
    setCurrentPage,
    setPageToFirst: () => setCurrentPage(1),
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
