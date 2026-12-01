import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { finalizeAuditAnalysis } from "../../../../services/audit/workflow/auditEditabilityService";
import { setResponsibleAccessDecision } from "../../../../utils/auditEditability";
import AuditFinalizeAction from "./AuditFinalizeAction";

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
const editableAudit = {
  isReadOnly: false,
  isResolved: true,
  isResponsible: true,
  message: "",
  status: "Em auditoria",
  statusCode: "A",
  requiresStartConfirmation: false,
  isTechnicalGroup: true,
  responsibleUsername: "t3590",
  finalizedGroupSequence: null,
};

beforeEach(() => {
  globalThis.applicationState.set("username", "t3590");
  finalizeAuditAnalysis.mockResolvedValue({
    audit: { status: "Auditoria técnica finalizada" },
  });
});

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

function renderAction(editability = editableAudit, onRefresh = vi.fn()) {
  if (editability.isResponsible) {
    setResponsibleAccessDecision(auditNumber, "continue");
  }
  return render(
    <AuditFinalizeAction
      auditNumber={auditNumber}
      editability={editability}
      onRefresh={onRefresh}
    />,
  );
}

describe("AuditFinalizeAction", () => {
  it("não repete a escolha de acesso e abre a confirmação sem executar a finalização", async () => {
    renderAction();

    const finalizeButton = await screen.findByRole("button", { name: "Finalizar análise" });
    expect(screen.queryByRole("dialog", { name: "Acessar análise" })).not.toBeInTheDocument();
    expect(finalizeButton).toBeEnabled();
    expect(screen.queryByText(/Itens conferidos:/)).not.toBeInTheDocument();
    fireEvent.click(finalizeButton);
    expect(screen.getByRole("dialog", { name: "Finalizar análise" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog", { name: "Finalizar análise" })).not.toBeInTheDocument();
    expect(finalizeAuditAnalysis).not.toHaveBeenCalled();
  });

  it("confirma a finalização e atualiza a conta", async () => {
    const onRefresh = vi.fn();
    renderAction(editableAudit, onRefresh);

    fireEvent.click(await screen.findByRole("button", { name: "Finalizar análise" }));
    fireEvent.click(screen.getByRole("button", { name: "Finalizar" }));

    await waitFor(() => expect(finalizeAuditAnalysis).toHaveBeenCalledWith(auditNumber));
    expect(onRefresh).toHaveBeenCalled();
  });

  it("bloqueia novas tentativas no diálogo com erro e permite reabrir após correção", async () => {
    let rejectRequest;
    finalizeAuditAnalysis.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          rejectRequest = reject;
        }),
    );
    renderAction();

    fireEvent.click(await screen.findByRole("button", { name: "Finalizar análise" }));
    fireEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    expect(screen.getByRole("button", { name: "Finalizando…" })).toBeDisabled();
    await act(async () =>
      rejectRequest(new Error("ORA-00942: tabela ou visualização inexistente")),
    );

    expect(
      await screen.findByText(
        "Não foi possível finalizar a análise. Tente novamente; se o problema persistir, acione o suporte.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ORA-/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finalizar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Finalizar análise" }));
    expect(
      screen.queryByText(
        "Não foi possível finalizar a análise. Tente novamente; se o problema persistir, acione o suporte.",
      ),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finalizar" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    await waitFor(() => expect(finalizeAuditAnalysis).toHaveBeenCalledTimes(2));
  });

  it("não oferece a ação a quem não é responsável ou está em modo somente leitura", () => {
    renderAction({ ...editableAudit, isReadOnly: true, isResponsible: false });

    expect(screen.queryByRole("button", { name: "Finalizar análise" })).not.toBeInTheDocument();
  });
});
