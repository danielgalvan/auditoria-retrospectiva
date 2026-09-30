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

      {page.filterPreferenceLoadError && (
        <div className="group-classifications-message is-error" role="alert">
          <span>
            Não foi possível restaurar os filtros salvos: {page.filterPreferenceLoadError}
          </span>
          <button type="button" onClick={page.retryFilterLoad}>
            Tentar restaurar
          </button>
        </div>
      )}

      {page.filterPreferenceSaveError && (
        <div className="group-classifications-message is-error" role="alert">
          <span>Não foi possível salvar os filtros: {page.filterPreferenceSaveError}</span>
          <button type="button" onClick={page.retryFilterSave}>
            Tentar novamente
          </button>
        </div>
      )}

      {page.filterPreferenceSaving && (
        <div className="group-classifications-message is-saving" role="status">
          Salvando filtros…
        </div>
      )}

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
