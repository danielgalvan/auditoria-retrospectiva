import { GROUP_AUDITOR_ROLE_OPTIONS } from "./groupAuditorOptions";

function GroupAuditorsToolbar({
  filter,
  statusFilter,
  roleFilter,
  bulkRole,
  selectedGroupSequences,
  selectedGroup,
  canResetSelection,
  busySequence,
  bulkBusy,
  onFilterChange,
  onStatusFilterChange,
  onRoleFilterChange,
  onBulkRoleChange,
  onApplyRole,
  onInactivateGroup,
  onReactivateGroup,
}) {
  return (
    <div className="group-auditors-toolbar">
      <div className="group-auditors-filters">
        <label className="group-auditors-filter">
          <span>Filtrar grupos</span>
          <input
            type="search"
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
            placeholder="Nome ou código"
          />
        </label>
        <label className="group-auditors-filter">
          <span>Situação</span>
          <select
            aria-label="Filtrar grupos por situação"
            value={statusFilter}
            onChange={(event) => onStatusFilterChange(event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="active">Ativos</option>
            <option value="unconfigured">Não Configurados</option>
            <option value="inactive">Inativos</option>
          </select>
        </label>
        <label className="group-auditors-filter">
          <span>Papel</span>
          <select
            aria-label="Filtrar grupos por papel"
            value={roleFilter}
            onChange={(event) => onRoleFilterChange(event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="none">Sem papel</option>
            {GROUP_AUDITOR_ROLE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="group-auditor-actions" role="toolbar" aria-label="Ações do grupo">
        <div className="group-auditor-bulk-controls">
          <label className="group-auditor-bulk-role">
            <span>Papel para os selecionados</span>
            <select
              aria-label="Papel para os grupos selecionados"
              value={bulkRole}
              disabled={bulkBusy}
              onChange={(event) => onBulkRoleChange(event.target.value)}
            >
              <option value="">Selecione</option>
              <option value="__unconfigured">Não configurado</option>
              {GROUP_AUDITOR_ROLE_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="group-auditor-button is-primary"
            type="button"
            disabled={
              !bulkRole ||
              selectedGroupSequences.length === 0 ||
              (bulkRole === "__unconfigured" && !canResetSelection) ||
              bulkBusy
            }
            onClick={onApplyRole}
          >
            {bulkBusy ? "Aplicando..." : "Aplicar aos selecionados"}
          </button>
        </div>
        {selectedGroup && (
          <>
            {selectedGroup.configured && (
              <button
                className="group-auditor-button"
                type="button"
                disabled={busySequence === selectedGroup.sequence || bulkBusy}
                onClick={() => onInactivateGroup(selectedGroup)}
              >
                Inativar
              </button>
            )}
            {selectedGroup.configurationSequence != null && !selectedGroup.configured && (
              <button
                className="group-auditor-button"
                type="button"
                disabled={busySequence === selectedGroup.sequence || bulkBusy}
                onClick={() => onReactivateGroup(selectedGroup)}
              >
                Reativar
              </button>
            )}
            {busySequence === selectedGroup.sequence && (
              <span className="group-auditor-saving">Salvando...</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default GroupAuditorsToolbar;
