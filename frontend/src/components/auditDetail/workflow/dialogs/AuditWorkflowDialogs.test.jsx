import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  releaseAuditAssumption,
  saveStartAnalysisDecision,
  undoFinalizeAuditAnalysis,
} from "../../../../services/audit/workflow/auditEditabilityService";
import { startAuditEntry } from "../../../../utils/auditEditability";
import AuditDetailHeader from "../../auditDetailHeader/AuditDetailHeader";
import { AuditAnalysisTimingProvider } from "../../analysisTiming/auditAnalysisTimingContext";
import AuditWorkflowDialogs from "./AuditWorkflowDialogs";
import { useAuditWorkflow } from "../hooks/useAuditWorkflow";

vi.mock("../../../../services/audit/workflow/auditEditabilityService", () => ({
  finalizeAuditAnalysis: vi.fn(),
  forwardAuditToAnotherGroup: vi.fn(),
  releaseAuditAssumption: vi.fn(),
  saveStartAnalysisDecision: vi.fn(),
  undoFinalizeAuditAnalysis: vi.fn(),
}));
vi.mock("../../../../services/audit/listing/auditSelectionService", () => ({
  updateCachedAudit: vi.fn(),
}));

const auditNumber = "9885";
const baseEditability = {
  isReadOnly: false,
  isResolved: true,
  isResponsible: true,
  message: "",
  status: "Em auditoria",
  statusCode: "A",
  requiresStartConfirmation: false,
  requiresResponsibleChoice: true,
  isTechnicalGroup: true,
  responsibleUsername: "t3590",
  finalizedGroupSequence: null,
  refresh: vi.fn(),
};

function WorkflowScreen({ editability }) {
  const workflow = useAuditWorkflow(auditNumber, editability, {
    onAuditUpdate: vi.fn(),
    onRelease: vi.fn(),
    onTechnicalStatusUpdate: vi.fn(),
    onTimingRefresh: vi.fn(),
  });

  return (
    <>
      <AuditDetailHeader
        auditNumber={auditNumber}
        isReadOnly={workflow.effectiveReadOnly}
        status={workflow.status}
        statusCode={workflow.statusCode}
        message={workflow.effectiveReadOnlyMessage}
        canAssumeAudit={workflow.canAssumeAudit}
        onAssumeAudit={workflow.openAssumeDialog}
        canReleaseAudit={workflow.canReleaseAudit}
        onReleaseAudit={workflow.openReleaseDialog}
        canUndoFinalizeAudit={workflow.canUndoFinalizeAudit}
        onUndoFinalizeAudit={workflow.openUndoFinalizeDialog}
        canSendToAnotherGroup={false}
      />
      <AuditWorkflowDialogs auditNumber={auditNumber} workflow={workflow} />
    </>
  );
}

function renderWorkflow(overrides = {}, { chooseAccess = "Continuar análise" } = {}) {
  globalThis.applicationState.set("username", "t3590");
  const view = render(
    <MemoryRouter>
      <AuditAnalysisTimingProvider value={{ currentGroup: "ACM" }}>
        <WorkflowScreen editability={{ ...baseEditability, ...overrides }} />
      </AuditAnalysisTimingProvider>
    </MemoryRouter>,
  );
  const accessDialog = screen.queryByRole("dialog", { name: "Acessar análise" });
  if (chooseAccess && accessDialog) {
    fireEvent.click(within(accessDialog).getByRole("button", { name: chooseAccess }));
  }
  return view;
}

beforeEach(() => {
  undoFinalizeAuditAnalysis.mockResolvedValue({ audit: { status: "Em auditoria" } });
  releaseAuditAssumption.mockResolvedValue({ audit: { status: "Aguardando auditoria" } });
  saveStartAnalysisDecision.mockResolvedValue({ audit: { status: "Em auditoria" } });
});

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

describe("AuditWorkflowDialogs", () => {
  it("oculta erros Oracle e apresenta ao usuário apenas a orientação funcional", () => {
    render(
      <MemoryRouter>
        <AuditWorkflowDialogs
          auditNumber={auditNumber}
          onlyFinalize
          workflow={{
            isFinalizeDialogOpen: true,
            isMedicalGroup: true,
            isFinalizing: false,
            finalizeError:
              'ORA-20011: Resolva as 4 pendência(s) antes de finalizar a análise. ORA-06512: at "TASY.INTERFACE_AUDITORIA_ACOES_PCK", line 23',
            setIsFinalizeDialogOpen: vi.fn(),
            finalizeAudit: vi.fn(),
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Resolva as 4 pendências antes de finalizar a análise.",
    );
    expect(screen.getByRole("button", { name: "Finalizar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled();
    expect(screen.queryByText(/ORA-|TASY\./)).not.toBeInTheDocument();
    expect(screen.queryByText("Detalhes técnicos")).not.toBeInTheDocument();
  });

  it("pergunta ao responsável se deve continuar ou apenas visualizar", () => {
    renderWorkflow({}, { chooseAccess: null });

    const dialog = screen.getByRole("dialog", { name: "Acessar análise" });
    expect(within(dialog).getByRole("button", { name: "Apenas visualizar" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Continuar análise" })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Apenas visualizar" }));

    expect(screen.queryByRole("dialog", { name: "Acessar análise" })).not.toBeInTheDocument();
    expect(screen.getByText("Esta análise está em modo de visualização.")).toBeInTheDocument();
  });

  it("fecha a escolha de acesso e mantém edição ao continuar a análise", () => {
    renderWorkflow({}, { chooseAccess: null });
    const dialog = screen.getByRole("dialog", { name: "Acessar análise" });

    fireEvent.click(within(dialog).getByRole("button", { name: "Continuar análise" }));

    expect(screen.queryByRole("dialog", { name: "Acessar análise" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desvincular-se desta auditoria" })).toBeEnabled();
  });

  it("não exibe mais Finalizar análise no cabeçalho do detalhe", () => {
    renderWorkflow();

    expect(screen.queryByRole("button", { name: "Finalizar análise" })).not.toBeInTheDocument();
  });

  it("abre e cancela a confirmação de desfazer finalização", () => {
    renderWorkflow({ finalizedGroupSequence: 12 });

    fireEvent.click(screen.getByRole("button", { name: "Desfazer finalização" }));
    expect(screen.getByRole("dialog", { name: "Desfazer finalização" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog", { name: "Desfazer finalização" })).not.toBeInTheDocument();
    expect(undoFinalizeAuditAnalysis).not.toHaveBeenCalled();
  });

  it("exibe falha ao desfazer e permite confirmar novamente", async () => {
    undoFinalizeAuditAnalysis
      .mockRejectedValueOnce(new Error("Não foi possível reabrir a auditoria."))
      .mockResolvedValueOnce({ audit: { status: "Em auditoria" } });
    renderWorkflow({ finalizedGroupSequence: 12 });

    fireEvent.click(screen.getByRole("button", { name: "Desfazer finalização" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Desfazer finalização" })).getByRole("button", {
        name: "Desfazer finalização",
      }),
    );

    expect(await screen.findByText("Não foi possível reabrir a auditoria.")).toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Desfazer finalização" })).getByRole("button", {
        name: "Desfazer finalização",
      }),
    );

    await waitFor(() => expect(undoFinalizeAuditAnalysis).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Desfazer finalização" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("abre e cancela a desvinculação sem executar a ação", () => {
    renderWorkflow();

    fireEvent.click(screen.getByRole("button", { name: "Desvincular-se desta auditoria" }));
    expect(screen.getByRole("dialog", { name: "Desvincular-se da auditoria" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(
      screen.queryByRole("dialog", { name: "Desvincular-se da auditoria" }),
    ).not.toBeInTheDocument();
    expect(releaseAuditAssumption).not.toHaveBeenCalled();
  });

  it("bloqueia a desvinculação durante o processamento e mantém o erro para nova tentativa", async () => {
    let rejectRelease;
    releaseAuditAssumption.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          rejectRelease = reject;
        }),
    );
    renderWorkflow();

    fireEvent.click(screen.getByRole("button", { name: "Desvincular-se desta auditoria" }));
    fireEvent.click(screen.getByRole("button", { name: "Desvincular" }));

    expect(screen.getByRole("button", { name: "Desvinculando…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await act(async () => rejectRelease(new Error("A auditoria não pode ser desvinculada.")));

    expect(await screen.findByText("A auditoria não pode ser desvinculada.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desvincular" })).toBeEnabled();
  });

  it("abre a assunção e confirma o início pelo grupo atual", async () => {
    renderWorkflow({ requiresStartConfirmation: true });

    fireEvent.click(screen.getByRole("button", { name: "Assumir auditoria" }));
    expect(screen.getByRole("dialog", { name: "Assumir auditoria" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sim" }));

    await waitFor(() =>
      expect(saveStartAnalysisDecision).toHaveBeenCalledWith(auditNumber, "started"),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Assumir auditoria" })).not.toBeInTheDocument(),
    );
  });

  it("bloqueia a assunção durante o processamento, mostra erro e permite nova tentativa", async () => {
    let rejectDecision;
    saveStartAnalysisDecision
      .mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            rejectDecision = reject;
          }),
      )
      .mockResolvedValueOnce({ audit: { status: "Em auditoria" } });
    startAuditEntry(auditNumber);
    renderWorkflow({ requiresStartConfirmation: true });

    fireEvent.click(screen.getByRole("button", { name: "Assumir auditoria" }));
    const dialog = screen.getByRole("dialog", { name: "Assumir auditoria" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Sim" }));

    expect(within(dialog).getByRole("button", { name: "Sim" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Não" })).toBeDisabled();
    await act(async () => rejectDecision(new Error("Não foi possível assumir a auditoria.")));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível assumir a auditoria.",
    );
    expect(within(dialog).getByRole("button", { name: "Sim" })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Sim" }));

    await waitFor(() => expect(saveStartAnalysisDecision).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Assumir auditoria" })).not.toBeInTheDocument(),
    );
  });

  it("registra a recusa à assunção", async () => {
    renderWorkflow({ requiresStartConfirmation: true });

    fireEvent.click(screen.getByRole("button", { name: "Assumir auditoria" }));
    fireEvent.click(screen.getByRole("button", { name: "Não" }));

    await waitFor(() =>
      expect(saveStartAnalysisDecision).toHaveBeenCalledWith(auditNumber, "declined"),
    );
    expect(screen.queryByRole("dialog", { name: "Assumir auditoria" })).not.toBeInTheDocument();
  });
});
