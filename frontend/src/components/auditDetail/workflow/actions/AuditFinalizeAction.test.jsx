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
  if (editability.responsibleUsername === "t3590") {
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

  it("exibe falha, bloqueia durante o envio e permite tentar novamente", async () => {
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
    await act(async () => rejectRequest(new Error("Há itens pendentes.")));

    expect(await screen.findByText("Há itens pendentes.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finalizar" })).toBeEnabled();
  });

  it("não oferece a ação a quem não é responsável ou está em modo somente leitura", () => {
    renderAction({ ...editableAudit, isReadOnly: true, responsibleUsername: "outro" });

    expect(screen.queryByRole("button", { name: "Finalizar análise" })).not.toBeInTheDocument();
  });
});
