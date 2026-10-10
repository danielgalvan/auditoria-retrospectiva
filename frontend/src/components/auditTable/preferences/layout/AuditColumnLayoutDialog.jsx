import AppDialog from "../../../dialog/AppDialog";
import AuditColumnPreferenceControls from "./AuditColumnPreferenceControls";
import AuditColumnOptionList from "./AuditColumnOptionList";
import useAuditColumnLayoutDraft from "./useAuditColumnLayoutDraft";
import "../AuditPreferenceDialogs.css";
import { REQUIRED_AUDIT_COLUMN_ID } from "../../auditColumns";
import "./AuditColumnLayoutDialog.css";

function AuditColumnLayoutDialog({
  columnOrder,
  visibleColumnIds,
  columnWidths,
  origin,
  preferenceLoadError = "",
  onApply,
  onPreferenceActivated,
  onClose,
}) {
  const draft = useAuditColumnLayoutDraft({
    columnOrder,
    visibleColumnIds,
    columnWidths,
    onApply,
    onPreferenceActivated,
  });

  return (
    <AppDialog
      title="Organizar colunas"
      className="audit-column-layout-dialog"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" onClick={draft.applyLayout}>
            Aplicar
          </button>
        </>
      }
    >
      <AuditColumnPreferenceControls
        origin={origin}
        initialError={preferenceLoadError}
        getLayout={draft.getLayoutDraft}
        onPreferenceActivated={draft.handlePreferenceActivated}
      />
      <div className="audit-column-layout-content">
        <section className="audit-column-list-section">
          <h3>Colunas ocultas ({draft.layout.hiddenIds.length})</h3>
          <AuditColumnOptionList
            ids={draft.layout.hiddenIds}
            selectedId={draft.selectedHiddenId}
            onSelect={draft.selectHiddenColumn}
            listLabel="Colunas ocultas"
          />
        </section>

        <div className="audit-column-layout-controls" aria-label="Ações de organização">
          <button
            type="button"
            onClick={draft.moveToVisible}
            disabled={!draft.selectedHiddenId}
            aria-label="Mostrar coluna"
            title="Mostrar coluna"
          >
            →
          </button>
          <button
            type="button"
            onClick={draft.moveToHidden}
            disabled={
              !draft.selectedVisibleId || draft.selectedVisibleId === REQUIRED_AUDIT_COLUMN_ID
            }
            aria-label="Ocultar coluna"
            title="Ocultar coluna"
          >
            ←
          </button>
          <span className="audit-column-control-spacer" />
          <button
            type="button"
            onClick={() => draft.moveVisible(-1)}
            disabled={draft.selectedVisibleIndex <= 1}
            aria-label="Mover coluna para cima"
            title="Mover para cima"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => draft.moveVisible(1)}
            disabled={
              draft.selectedVisibleIndex < 1 ||
              draft.selectedVisibleIndex >= draft.layout.visibleIds.length - 1
            }
            aria-label="Mover coluna para baixo"
            title="Mover para baixo"
          >
            ↓
          </button>
        </div>

        <section className="audit-column-list-section">
          <h3>Colunas visíveis ({draft.layout.visibleIds.length})</h3>
          <AuditColumnOptionList
            ids={draft.layout.visibleIds}
            selectedId={draft.selectedVisibleId}
            onSelect={draft.selectVisibleColumn}
            listLabel="Colunas visíveis"
            canReorder
            draggedId={draft.draggedVisibleId}
            dropTargetId={draft.dropTargetVisibleId}
            onDragStart={draft.handleVisibleDragStart}
            onDragOver={draft.handleVisibleDragOver}
            onDrop={draft.handleVisibleDrop}
            onDragEnd={draft.clearVisibleDrag}
          />
        </section>
      </div>
      <p className="audit-column-layout-note">Status permanece visível e em primeiro lugar.</p>
    </AppDialog>
  );
}

export default AuditColumnLayoutDialog;
