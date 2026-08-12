import { useEffect, useState } from "react";
import "./AuditTable.css";

import AuditTableHeader from "./AuditTableHeader";
import AuditTableFilters from "./AuditTableFilters";
import AuditTableData from "./AuditTableData";
import AuditTableFooter from "./AuditTableFooter";

import { getAudits } from "../../services/auditService";


function AuditTable() {
  const [audits, setAudits] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    async function loadAudits() {
      try {
        const data = await getAudits();
        setAudits(data);
      } catch (error) {
        console.error("Erro ao carregar auditorias:", error);
      }
    }

    loadAudits();
  }, []);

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