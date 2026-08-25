import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AuditTable.css";

import AuditTableHeader from "./auditTableHeader/AuditTableHeader";
import AuditTableFilters from "./auditTableFilters/AuditTableFilters";
import AuditTableData from "./auditTableData/AuditTableData";
import AuditTableFooter from "./auditTableFooter/AuditTableFooter";

import { getAudits, getResponsibleGroups } from "../../services/auditsService";


function AuditTable() {
  const navigate = useNavigate();
  const [audits, setAudits] = useState([]);
  const [filteredAudits, setFilteredAudits] = useState([]);
  const [responsibleGroups, setResponsibleGroups] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedAuditNumber, setSelectedAuditNumber] = useState(null);
  const [loadedRemoteFilters, setLoadedRemoteFilters] = useState({
    auditNumber: "",
    auditorResponsibility: "all",
    guideType: "",
    responsibleGroup: "",
  });


  useEffect(() => {
    async function loadAudits() {
      try {
        const [data, groups] = await Promise.all([getAudits(), getResponsibleGroups()]);

        setAudits(data);
        setFilteredAudits(data);
        setResponsibleGroups(groups);
      } catch (error) {
        console.error("Erro ao carregar auditorias:", error);
      }
    }

    loadAudits();
  }, []);


  async function handleFilter(filters) {
    const requestedAuditNumber = filters.numeroAuditoria.trim();
    const requestedAuditorResponsibility = filters.auditorResponsibility;
    const requestedGuideType = filters.tipo;
    const requestedResponsibleGroup = filters.grupoResponsavel;
    let sourceAudits = audits;

    try {
      if (
        requestedAuditNumber !== loadedRemoteFilters.auditNumber ||
        requestedAuditorResponsibility !== loadedRemoteFilters.auditorResponsibility ||
        requestedGuideType !== loadedRemoteFilters.guideType ||
        requestedResponsibleGroup !== loadedRemoteFilters.responsibleGroup
      ) {
        sourceAudits = await getAudits(
          requestedAuditNumber || undefined,
          requestedAuditorResponsibility,
          requestedGuideType || undefined,
          requestedResponsibleGroup || undefined,
        );
        setAudits(sourceAudits);
        setLoadedRemoteFilters({
          auditNumber: requestedAuditNumber,
          auditorResponsibility: requestedAuditorResponsibility,
          guideType: requestedGuideType,
          responsibleGroup: requestedResponsibleGroup,
        });
      }
    } catch (error) {
      console.error("Erro ao buscar auditorias:", error);
      return;
    }

    const result = sourceAudits.filter((audit) => {

      // Nº auditoria
      if (
        filters.numeroAuditoria &&
        String(audit.nrSeqAnalise) !== String(filters.numeroAuditoria)
      ) {
        return false;
      }


      // Situação
      if (
        filters.situacao &&
        filters.situacao !== "Todas" &&
        audit.status !== filters.situacao
      ) {
        return false;
      }


      // Número do lote
      if (
        filters.numeroLote &&
        !String(audit.batch || "")
          .toLowerCase()
          .includes(filters.numeroLote.toLowerCase())
      ) {
        return false;
      }

      // Protocolo do lote
      if (
        filters.protocoloLote &&
        !String(audit.protocol || "")
          .toLowerCase()
          .includes(filters.protocoloLote.toLowerCase())
      ) {
        return false;
      }

      // Nº guia (operadora)
      if (
        filters.numeroGuiaOperadora &&
        !String(audit.operatorGuide || "")
          .toLowerCase()
          .includes(filters.numeroGuiaOperadora.toLowerCase())
      ) {
        return false;
      }

      // Valor original
      if (
        filters.valorOriginal &&
        !normalizeCurrency(audit.presentedValue).includes(
          normalizeCurrency(filters.valorOriginal)
        )
      ) {
        return false;
      }

      // Período de pesquisa: usa a coluna de data selecionada no formulário.
      if (
        filters.dataPesquisa &&
        (filters.periodoPesquisa || filters.periodoConta) &&
        !isDateWithinRange(
          audit[filters.dataPesquisa],
          filters.periodoPesquisa,
          filters.periodoConta,
        )
      ) {
        return false;
      }

      // A data retornada não possui horário. Assim, Dt. fim > SYSDATE - 1
      // equivale a manter datas a partir de hoje.
      if (
        filters.alertaLiberacao &&
        !hasReleaseAuditAlert(audit.endDate)
      ) {
        return false;
      }

      // Cód. beneficiário
      if (
        filters.codBeneficiario &&
        !String(audit.codBeneficiario || "")
          .toLowerCase()
          .includes(filters.codBeneficiario.toLowerCase())
      ) {
        return false;
      }

      // Beneficiário
      if (
        filters.beneficiario &&
        !String(audit.beneficiary || "")
          .toLowerCase()
          .includes(filters.beneficiario.toLowerCase())
      ) {
        return false;
      }

      // Prestador
      if (
        filters.prestador &&
        !String(audit.provider || "")
          .toLowerCase()
          .includes(filters.prestador.toLowerCase())
      ) {
        return false;
      }


      // Categoria
      if (
        filters.categoria &&
        !String(audit.category || "")
          .toLowerCase()
          .includes(filters.categoria.toLowerCase())
      ) {
        return false;
      }


      return true;
    });


    setFilteredAudits(result);
    setCurrentPage(1);
    setSelectedAuditNumber(null);
  }


  const startIndex = (currentPage - 1) * itemsPerPage;

  const paginatedAudits = filteredAudits.slice(
    startIndex,
    startIndex + itemsPerPage
  );


  function handleItemsPerPageChange(value) {
    setItemsPerPage(value);
    setCurrentPage(1);
  }

  function handleAuditDoubleClick(audit) {
    navigate(`/audits/${audit.nrSeqAnalise}`);
  }

  function handleAuditSelect(audit) {
    setSelectedAuditNumber(audit.nrSeqAnalise);
  }


  return (
    <div className="audit-table-wrapper">

      <AuditTableFilters onFilter={handleFilter} responsibleGroups={responsibleGroups} />

      <div className="audit-table-data card-container">

        <AuditTableHeader total={filteredAudits.length} />

        <AuditTableData
          audits={paginatedAudits}
          selectedAuditNumber={selectedAuditNumber}
          onAuditSelect={handleAuditSelect}
          onAuditDoubleClick={handleAuditDoubleClick}
        />

        <AuditTableFooter
          total={filteredAudits.length}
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

function normalizeCurrency(value) {
  return String(value || "").replace(/\D/g, "");
}

function isDateWithinRange(auditDate, startDate, endDate) {
  const value = parseBrazilianDate(auditDate);
  const start = parseInputDate(startDate);
  const end = parseInputDate(endDate);

  if (value === null) {
    return false;
  }

  return (start === null || value >= start) && (end === null || value <= end);
}

function parseInputDate(value) {
  if (!value) {
    return null;
  }

  const [year, month, day] = String(value).split("-").map(Number);
  return year && month && day ? Date.UTC(year, month - 1, day) : null;
}

function parseBrazilianDate(value) {
  const [day, month, year] = String(value || "").split("/").map(Number);
  return year && month && day ? Date.UTC(year, month - 1, day) : null;
}

function hasReleaseAuditAlert(endDate) {
  const end = parseBrazilianDate(endDate);
  if (end === null) {
    return false;
  }

  const today = new Date();
  const todayAtMidnight = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  return end >= todayAtMidnight;
}
