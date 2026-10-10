import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import { normalizeFilterText } from "../../utils/normalizeFilterText";
import DiscountReasonDetail from "./components/DiscountReasonDetail";
import DiscountReasonsGrid from "./components/DiscountReasonsGrid";
import { useDiscountReasonsCatalog } from "./hooks/useDiscountReasonsCatalog";
import "./DiscountReasonsPage.css";

function DiscountReasonsPage({ motiveType = "N" }) {
  const { motiveSequence } = useParams();
  const navigate = useNavigate();
  const detailSequence = Number(motiveSequence);
  const isDetail = Number.isSafeInteger(detailSequence) && detailSequence > 0;
  const isRelease = motiveType === "S";
  const context = isRelease ? "release_reasons" : "discount_reasons";
  const basePath = isRelease ? "/cadastros/motivos-liberacao" : "/cadastros/motivos-glosa";
  const title = isRelease ? "Motivos para Liberação" : "Motivos de Glosa";
  const {
    catalog,
    loading,
    busySequence,
    bulkBusy,
    error,
    feedback,
    loadCatalog,
    changeReason,
    applyBulkChanges,
  } = useDiscountReasonsCatalog(motiveType, title);
  const filterPreference = useCatalogFilterPreferences({
    context,
    initialFilters: { filter: "", statusFilter: "all", opinionFilter: "all" },
    enabled: !isDetail,
  });
  const filter = filterPreference.filters.filter ?? "";
  const statusFilter = filterPreference.filters.statusFilter ?? "all";
  const opinionFilter = filterPreference.filters.opinionFilter ?? "all";

  const visibleCatalog = useMemo(() => {
    const normalizedFilter = normalizeFilterText(filter);
    return catalog.filter((reason) => {
      const matchesText =
        !normalizedFilter ||
        `${reason.description} ${reason.sequence} ${reason.opinion}`
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedFilter);
      const matchesStatus =
        statusFilter === "all" || (statusFilter === "active" ? reason.active : !reason.active);
      const matchesOpinion =
        opinionFilter === "all" ||
        (opinionFilter === "required" ? reason.requiresOpinion : !reason.requiresOpinion);
      return matchesText && matchesStatus && matchesOpinion;
    });
  }, [catalog, filter, opinionFilter, statusFilter]);

  const selectedReason = catalog.find((reason) => reason.sequence === detailSequence) || null;

  function updateFilter(name, value) {
    filterPreference.setFilters((current) => ({ ...current, [name]: value }));
  }

  async function saveDetail(changes) {
    if (selectedReason) await changeReason(selectedReason, changes);
  }

  return (
    <section className="card-container discount-reasons-page">
      {isDetail ? (
        <DiscountReasonDetail
          basePath={basePath}
          title={title}
          reason={selectedReason}
          loading={loading}
          busy={busySequence === selectedReason?.sequence}
          error={error}
          feedback={feedback}
          onSave={saveDetail}
          onCancel={() => navigate(basePath)}
        />
      ) : (
        <DiscountReasonsGrid
          title={title}
          catalog={catalog}
          visibleCatalog={visibleCatalog}
          loading={loading}
          error={error}
          feedback={feedback}
          loadError={filterPreference.loadError}
          saveError={filterPreference.saveError}
          isSavingFilters={filterPreference.isSaving}
          onRetryLoadFilters={filterPreference.retryLoad}
          onRetrySaveFilters={filterPreference.retrySave}
          onFilterChange={updateFilter}
          onRetryCatalog={loadCatalog}
          onReasonChange={changeReason}
          onBulkChange={applyBulkChanges}
          onOpenDetail={(sequence) => navigate(`${basePath}/${sequence}`)}
          filter={filter}
          statusFilter={statusFilter}
          opinionFilter={opinionFilter}
          busySequence={busySequence}
          bulkBusy={bulkBusy}
        />
      )}
    </section>
  );
}

export default DiscountReasonsPage;
