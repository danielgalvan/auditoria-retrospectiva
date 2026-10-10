import AuditTableFooter from "../../../components/auditTable/auditTableFooter/AuditTableFooter";
import { GROUP_AUDITOR_ROLE_OPTIONS } from "./groupAuditorOptions";

function renderGroupRole(group) {
  return (
    GROUP_AUDITOR_ROLE_OPTIONS.find(([value]) => value === group.role)?.[1] || group.roleName || "—"
  );
}

function renderGroupStatus(group) {
  if (group.configured) {
    return <span className="group-auditor-status is-configured">Configurado</span>;
  }
  if (group.configurationSequence !== null) {
    return <span className="group-auditor-status is-inactive">Inativo</span>;
  }
  return <span className="group-auditor-status">Não configurado</span>;
}

function GroupAuditorsTable({
  groups,
  visibleGroups,
  paginatedGroups,
  loading,
  selectedGroupSequences,
  allFilteredGroupsSelected,
  someFilteredGroupsSelected,
  currentPage,
  itemsPerPage,
  bulkBusy,
  onToggleGroup,
  onToggleFiltered,
  onPageChange,
  onItemsPerPageChange,
}) {
  if (loading) {
    return (
      <p className="group-auditors-empty" role="status">
        Carregando grupos...
      </p>
    );
  }

  if (visibleGroups.length === 0) {
    return (
      <p className="group-auditors-empty">
        {groups.length === 0
          ? "Nenhum grupo ativo foi encontrado para esta classificação."
          : "Nenhum grupo corresponde aos filtros informados."}
      </p>
    );
  }

  return (
    <>
      <div className="group-auditors-table-container">
        <table className="group-auditors-table">
          <thead>
            <tr>
              <th className="group-auditor-selection-cell" scope="col">
                <input
                  ref={(element) => {
                    if (element) {
                      element.indeterminate =
                        someFilteredGroupsSelected && !allFilteredGroupsSelected;
                    }
                  }}
                  type="checkbox"
                  aria-label="Selecionar todos os grupos filtrados"
                  checked={allFilteredGroupsSelected}
                  disabled={bulkBusy}
                  onChange={(event) => onToggleFiltered(event.target.checked)}
                />
              </th>
              <th scope="col">Grupo</th>
              <th scope="col">Código</th>
              <th scope="col">Papel</th>
              <th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            {paginatedGroups.map((group) => {
              const isSelected = selectedGroupSequences.includes(group.sequence);

              return (
                <tr
                  key={group.sequence}
                  className={`group-auditor-row${isSelected ? " is-selected" : ""}`}
                  aria-selected={isSelected}
                >
                  <td className="group-auditor-selection-cell">
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${group.name}`}
                      checked={isSelected}
                      disabled={bulkBusy}
                      onClick={(event) => event.stopPropagation()}
                      onChange={() => onToggleGroup(group.sequence)}
                    />
                  </td>
                  <td>{group.name}</td>
                  <td>{group.sequence}</td>
                  <td>{renderGroupRole(group)}</td>
                  <td>{renderGroupStatus(group)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AuditTableFooter
        total={visibleGroups.length}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        onPageChange={onPageChange}
        onItemsPerPageChange={onItemsPerPageChange}
      />
    </>
  );
}

export default GroupAuditorsTable;
