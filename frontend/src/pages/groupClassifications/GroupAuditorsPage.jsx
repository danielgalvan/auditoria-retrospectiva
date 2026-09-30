import { Link, useParams } from "react-router-dom";

import GroupAuditorDeleteDialog from "./GroupAuditorDeleteDialog";
import GroupAuditorsTable from "./GroupAuditorsTable";
import GroupAuditorsToolbar from "./GroupAuditorsToolbar";
import { useGroupAuditorsPage } from "./useGroupAuditorsPage";
import "./GroupAuditorsPage.css";

function GroupAuditorsPage() {
  const { classificationSequence } = useParams();
  const page = useGroupAuditorsPage(classificationSequence);

  return (
    <div className="group-auditors-layout">
      <header className="group-auditors-page-header">
        <Link className="group-auditors-back-link" to="/cadastros/grupos">
          ← Voltar
        </Link>
        <h1>{page.pageTitle}</h1>
      </header>

      <section className="card-container group-auditors-page">
        <GroupAuditorsToolbar
          filter={page.filter}
          statusFilter={page.statusFilter}
          roleFilter={page.roleFilter}
          bulkRole={page.bulkRole}
          selectedGroupSequences={page.selectedGroupSequences}
          selectedGroup={page.selectedGroup}
          busySequence={page.busySequence}
          bulkBusy={page.bulkBusy}
          onFilterChange={page.updateTextFilter}
          onStatusFilterChange={page.updateStatusFilter}
          onRoleFilterChange={page.updateRoleFilter}
          onBulkRoleChange={page.setBulkRole}
          onApplyRole={page.applyRoleToSelectedGroups}
          onInactivateGroup={page.inactivateGroup}
          onRequestDelete={page.requestGroupDeletion}
        />

        {page.filterPreferenceLoadError && (
          <div className="group-auditors-message is-error" role="alert">
            <span>
              Não foi possível restaurar os filtros salvos: {page.filterPreferenceLoadError}
            </span>
            <button type="button" onClick={page.retryFilterLoad}>
              Tentar restaurar
            </button>
          </div>
        )}

        {page.filterPreferenceSaveError && (
          <div className="group-auditors-message is-error" role="alert">
            <span>Não foi possível salvar os filtros: {page.filterPreferenceSaveError}</span>
            <button type="button" onClick={page.retryFilterSave}>
              Tentar novamente
            </button>
          </div>
        )}

        {page.filterPreferenceSaving && (
          <p className="group-auditors-message is-saving" role="status">
            Salvando filtros…
          </p>
        )}

        {page.error && (
          <div className="group-auditors-message is-error" role="alert">
            <span>{page.error}</span>
            <button type="button" onClick={page.refreshGroups}>
              Tentar novamente
            </button>
          </div>
        )}
        {page.feedback && (
          <p className="group-auditors-message is-success" role="status">
            {page.feedback}
          </p>
        )}

        <GroupAuditorsTable
          groups={page.groups}
          visibleGroups={page.visibleGroups}
          paginatedGroups={page.paginatedGroups}
          loading={page.loading}
          selectedGroupSequences={page.selectedGroupSequences}
          allFilteredGroupsSelected={page.allFilteredGroupsSelected}
          someFilteredGroupsSelected={page.someFilteredGroupsSelected}
          currentPage={page.currentPage}
          itemsPerPage={page.itemsPerPage}
          bulkBusy={page.bulkBusy}
          onToggleGroup={page.toggleGroupSelection}
          onToggleFiltered={page.toggleFilteredSelection}
          onPageChange={page.setCurrentPage}
          onItemsPerPageChange={page.updateItemsPerPage}
        />

        <GroupAuditorDeleteDialog
          group={page.groupToDelete}
          busySequence={page.busySequence}
          error={page.deleteError}
          onClose={page.closeDeleteDialog}
          onConfirm={page.confirmDelete}
        />
      </section>
    </div>
  );
}

export default GroupAuditorsPage;
