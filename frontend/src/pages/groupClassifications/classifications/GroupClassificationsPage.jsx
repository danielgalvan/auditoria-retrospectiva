import CatalogFilterPreferenceFeedback from "../../../components/catalogs/CatalogFilterPreferenceFeedback";
import "../../../components/shared/adminCatalog/AdminCatalogShared.css";
import GroupClassificationDeleteDialog from "./GroupClassificationDeleteDialog";
import GroupClassificationsTable from "./GroupClassificationsTable";
import GroupClassificationsToolbar from "./GroupClassificationsToolbar";
import { useGroupClassificationsPage } from "./useGroupClassificationsPage";
import "./GroupClassificationsPage.css";

function GroupClassificationsPage() {
  const page = useGroupClassificationsPage();

  return (
    <section className="card-container group-classifications-page">
      <div className="group-classifications-header">
        <h2>Classificações de grupos</h2>
      </div>

      <GroupClassificationsToolbar
        filter={page.filter}
        statusFilter={page.statusFilter}
        selectedClassification={page.selectedClassification}
        busySequence={page.busySequence}
        onFilterChange={page.updateTextFilter}
        onStatusFilterChange={page.updateStatusFilter}
        onChangeStatus={page.changeClassificationStatus}
        onRequestDelete={page.requestDelete}
      />

      <CatalogFilterPreferenceFeedback
        className="group-classifications-message"
        loadError={page.filterPreferenceLoadError}
        saveError={page.filterPreferenceSaveError}
        isSaving={page.filterPreferenceSaving}
        onRetryLoad={page.retryFilterLoad}
        onRetrySave={page.retryFilterSave}
      />

      {page.error && (
        <div className="group-classifications-message is-error" role="alert">
          <span>{page.error}</span>
          <button type="button" onClick={() => page.loadCatalog()}>
            Tentar novamente
          </button>
        </div>
      )}

      <GroupClassificationsTable
        catalog={page.catalog}
        visibleCatalog={page.visibleCatalog}
        loading={page.loading}
        selectedClassificationSequence={page.selectedClassificationSequence}
        onSelect={page.selectClassification}
      />

      <GroupClassificationDeleteDialog
        classification={page.classificationToDelete}
        busySequence={page.busySequence}
        error={page.deleteError}
        onClose={page.closeDeleteDialog}
        onConfirm={page.confirmDelete}
      />
    </section>
  );
}

export default GroupClassificationsPage;
