import { useState } from "react";
import audits from "./audits.mock";
import "./AuditTable.css";

import AuditTableHeader from "./AuditTableHeader";
import AuditTableFilters from "./AuditTableFilters";
import AuditTableData from "./AuditTableData";
import AuditTableFooter from "./AuditTableFooter";

function AuditTable() {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const startIndex = (currentPage - 1) * itemsPerPage;

  const paginatedAudits = audits.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  function handleItemsPerPageChange(value) {
    setItemsPerPage(value);
    setCurrentPage(1);
  }

  function handleFilter(filters) {
    console.log("Filtros:", filters);

    // Futuramente:
    // chamada para o backend
  }

  return (
    <div className="audit-table-wrapper">
      <AuditTableFilters onFilter={handleFilter} />

      <div className="audit-table-data card-container">

        <AuditTableHeader total={audits.length} />

        <AuditTableData audits={paginatedAudits} />

        <AuditTableFooter
          total={audits.length}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage} 
          onPageChange={setCurrentPage}
          onItemsPerPageChange={handleItemsPerPageChange}
        />

      </div>
    </div>
  );
}

export default AuditTable;