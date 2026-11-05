import AppDialog from "../../../dialog/AppDialog";
import { getReadOnlyAuditMessage } from "../../../../utils/auditEditability";
import SendToAnotherGroupDialog from "./SendToAnotherGroupDialog";
import "./AuditWorkflowDialogs.css";

/** Diálogos de confirmação do ciclo de vida da auditoria. */
function AuditWorkflowDialogs({ auditNumber, workflow, onlyFinalize = false }) {
  const finalizeDialog = workflow.isFinalizeDialogOpen && (
    <ConfirmationDialog
      title="Finalizar análise"
      className="audit-finalize-dialog"
      action="Finalizar"
      loadingAction="Finalizando…"
      error={workflow.finalizeError}
      isLoading={workflow.isFinalizing}
      onCancel={() => workflow.setIsFinalizeDialogOpen(false)}
      onConfirm={workflow.finalizeAudit}
    >
      <div className="audit-finalize-message">
        <p className="audit-finalize-message__intro">
          Confirme o encerramento da etapa de Enfermagem.
        </p>
        <section className="audit-finalize-effects" aria-label="Efeitos da finalização">
          <h3>O que acontece ao finalizar</h3>
          <ul>
            <li>
              <strong>Itens pendentes sem glosa</strong> serão liberados integralmente pelo motivo
              padrão configurado.
            </li>
            <li>
              <strong>O grupo Médico</strong> poderá ajustar as glosas depois, se necessário.
            </li>
          </ul>
        </section>
      </div>
    </ConfirmationDialog>
  );
  const returnToNursingDialog = workflow.isReturnToNursingDialogOpen && (
    <ConfirmationDialog
      title="Solicitar correção à Enfermagem"
      className="audit-return-nursing-dialog"
      action="Solicitar correção"
      loadingAction="Solicitando…"
      error={workflow.returnToNursingError}
      isLoading={workflow.isReturningToNursing}
      onCancel={() => workflow.setIsReturnToNursingDialogOpen(false)}
      onConfirm={workflow.returnAuditToNursing}
    >
      <p>A análise será devolvida ao grupo e ao auditor responsável da Enfermagem.</p>
    </ConfirmationDialog>
  );
  const responsibleAccessDialog = workflow.isResponsibleAccessDialogOpen && (
    <AppDialog
      title="Acessar análise"
      footer={
        <>
          <button type="button" onClick={() => workflow.chooseResponsibleAccess("view")}>
            Apenas visualizar
          </button>
          <button
            type="button"
            className="release-audit-confirm"
            onClick={() => workflow.chooseResponsibleAccess("continue")}
          >
            Continuar análise
          </button>
        </>
      }
    >
      <p>Você é o responsável por esta análise. Como deseja acessá-la?</p>
    </AppDialog>
  );

  if (onlyFinalize) {
    return finalizeDialog;
  }

  return (
    <>
      {(workflow.isStartAnalysisDialogOpen || workflow.isAssumeDialogOpen) && (
        <AppDialog
          title={workflow.isAssumingUnassignedAudit ? "Assumir auditoria" : "Iniciar análise"}
          footer={
            <>
              <button
                type="button"
                disabled={workflow.isSavingStartDecision}
                onClick={() => workflow.startAnalysis("declined")}
              >
                Não
              </button>
              <button
                type="button"
                disabled={workflow.isSavingStartDecision}
                onClick={() => workflow.startAnalysis("started")}
              >
                Sim
              </button>
            </>
          }
        >
          <p>
            {workflow.isAssumingUnassignedAudit
              ? "Deseja assumir esta auditoria pelo grupo selecionado?"
              : "Deseja iniciar a análise do grupo selecionado?"}
          </p>
          {workflow.startAnalysisError && (
            <p className="release-audit-error" role="alert">
              {workflow.startAnalysisError}
            </p>
          )}
        </AppDialog>
      )}
      {responsibleAccessDialog}
      {workflow.isReadOnlyDialogOpen && (
        <AppDialog
          title="Análise finalizada"
          footer={
            <button type="button" onClick={workflow.acknowledgeReadOnly}>
              Entendi
            </button>
          }
        >
          <p>
            {getReadOnlyAuditMessage(
              workflow.status,
              workflow.statusCode,
              workflow.effectiveReadOnlyMessage,
            )}
          </p>
          <p>Os itens podem ser consultados, mas não podem ser alterados.</p>
        </AppDialog>
      )}
      {returnToNursingDialog}
      {workflow.isReleaseDialogOpen && (
        <AppDialog
          title="Desvincular-se da auditoria"
          footer={
            <>
              <button
                type="button"
                disabled={workflow.isReleasing}
                onClick={() => workflow.setIsReleaseDialogOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="release-audit-confirm"
                disabled={workflow.isReleasing}
                onClick={workflow.releaseAudit}
              >
                {workflow.isReleasing ? "Desvinculando…" : "Desvincular"}
              </button>
            </>
          }
        >
          <p>Deseja desvincular-se desta auditoria?</p>
          {workflow.releaseError && <p className="release-audit-error">{workflow.releaseError}</p>}
        </AppDialog>
      )}
      {finalizeDialog}
      {workflow.isUndoFinalizeDialogOpen && (
        <ConfirmationDialog
          title="Desfazer finalização"
          action="Desfazer finalização"
          loadingAction="Desfazendo…"
          error={workflow.finalizeError}
          isLoading={workflow.isFinalizing}
          onCancel={() => workflow.setIsUndoFinalizeDialogOpen(false)}
          onConfirm={workflow.undoFinalizeAudit}
        >
          Deseja desfazer a finalização desta análise?
        </ConfirmationDialog>
      )}
      <SendToAnotherGroupDialog
        auditNumber={auditNumber}
        isOpen={workflow.isSendToAnotherGroupDialogOpen}
        onClose={() => workflow.setIsSendToAnotherGroupDialogOpen(false)}
        onConfirm={workflow.forwardAudit}
        error={workflow.forwardingError}
        isSaving={workflow.isForwarding}
      />
    </>
  );
}

function ConfirmationDialog({
  title,
  className,
  action,
  loadingAction,
  error,
  isLoading,
  onCancel,
  onConfirm,
  children,
}) {
  return (
    <AppDialog
      title={title}
      className={className}
      footer={
        <>
          <button type="button" disabled={isLoading} onClick={onCancel}>
            Cancelar
          </button>
          <button
            type="button"
            className="release-audit-confirm"
            disabled={isLoading}
            onClick={onConfirm}
          >
            {isLoading ? loadingAction : action}
          </button>
        </>
      }
    >
      <div className="audit-confirmation-message">{children}</div>
      {error && <p className="release-audit-error">{error}</p>}
    </AppDialog>
  );
}

export default AuditWorkflowDialogs;
