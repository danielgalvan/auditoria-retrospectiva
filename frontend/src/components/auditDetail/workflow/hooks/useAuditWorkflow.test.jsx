import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  finalizeAuditAnalysis,
  forwardAuditToAnotherGroup,
  releaseAuditAssumption,
  returnAuditToNursing,
  saveStartAnalysisDecision,
  undoFinalizeAuditAnalysis,
} from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";
import { getResponsibleAccessDecision, startAuditEntry } from "../../../../utils/auditEditability";
import { useAuditWorkflow } from "./useAuditWorkflow";

vi.mock("../../../../services/audit/workflow/auditEditabilityService", () => ({
  finalizeAuditAnalysis: vi.fn(),
  forwardAuditToAnotherGroup: vi.fn(),
  releaseAuditAssumption: vi.fn(),
  returnAuditToNursing: vi.fn(),
  saveStartAnalysisDecision: vi.fn(),
  undoFinalizeAuditAnalysis: vi.fn(),
}));
vi.mock("../../../../services/audit/listing/auditSelectionService", () => ({
  updateCachedAudit: vi.fn(),
}));

afterEach(() => {
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

const editability = {
  isReadOnly: false,
  isResolved: true,
  message: "",
  status: "Aguardando auditoria",
  statusCode: "G",
  requiresStartConfirmation: true,
  isTechnicalGroup: true,
  isResponsible: false,
  canForward: true,
  responsibleUsername: "",
  finalizedGroupSequence: null,
  refresh: vi.fn(),
};

describe("useAuditWorkflow", () => {
  it("assume a análise, atualiza o cache e atualiza o contexto técnico", async () => {
    globalThis.applicationState.set("username", "t3590");
    startAuditEntry(9885);
    saveStartAnalysisDecision.mockResolvedValue({
      audit: { status: "Em auditoria", responsible: "t3590" },
    });
    const onAuditUpdate = vi.fn();
    const onTechnicalStatusUpdate = vi.fn();
    const onTimingRefresh = vi.fn();
    const { result } = renderHook(() =>
      useAuditWorkflow(9885, editability, {
        onAuditUpdate,
        onRelease: vi.fn(),
        onTechnicalStatusUpdate,
        onTimingRefresh,
      }),
    );

    await act(async () => result.current.startAnalysis("started"));

    expect(saveStartAnalysisDecision).toHaveBeenCalledWith(9885, "started");
    expect(updateCachedAudit).toHaveBeenCalledWith(
      9885,
      expect.objectContaining({ status: "Em auditoria" }),
    );
    expect(onAuditUpdate).toHaveBeenCalled();
    expect(onTechnicalStatusUpdate).toHaveBeenCalledWith("Em análise da Enfermagem");
    expect(onTimingRefresh).toHaveBeenCalledOnce();
    expect(result.current.accessType).toBe("A");
  });

  it("mantém acesso A após assumir mesmo antes de Oracle atualizar o responsável", async () => {
    globalThis.applicationState.set("username", "t3590");
    let currentEditability = {
      ...editability,
      requiresStartConfirmation: true,
      status: "Aguardando auditoria",
      statusCode: "G",
    };
    saveStartAnalysisDecision.mockResolvedValue({ audit: { status: "Em auditoria" } });
    const callbacks = {
      onAuditUpdate: vi.fn(),
      onRelease: vi.fn(),
      onTechnicalStatusUpdate: vi.fn(),
    };
    const { result, rerender } = renderHook(() =>
      useAuditWorkflow(9885, currentEditability, callbacks),
    );

    await act(async () => result.current.startAnalysis("started"));
    currentEditability = {
      ...currentEditability,
      requiresStartConfirmation: false,
      status: "Em auditoria",
      statusCode: "A",
      responsibleUsername: "",
    };
    rerender();

    expect(result.current.accessType).toBe("A");
    expect(result.current.effectiveReadOnly).toBe(false);
  });

  it("pede a decisão do responsável ao retornar e seleciona somente visualização", () => {
    globalThis.applicationState.set("username", "t3590");
    startAuditEntry(9885);
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          status: "Em auditoria",
          statusCode: "A",
          requiresStartConfirmation: false,
          responsibleUsername: "T3590",
          isResponsible: true,
          requiresResponsibleChoice: true,
          canForward: true,
        },
        {
          onAuditUpdate: vi.fn(),
          onRelease: vi.fn(),
          onTechnicalStatusUpdate: vi.fn(),
        },
      ),
    );

    expect(result.current.isResponsibleAccessDialogOpen).toBe(true);
    expect(result.current.accessType).toBeNull();
    expect(result.current.effectiveReadOnly).toBe(true);
    expect(result.current.canSendToAnotherGroup).toBe(false);
    expect(result.current.canUndoFinalizeAudit).toBe(false);

    act(() => result.current.chooseResponsibleAccess("view"));

    expect(result.current.isResponsibleAccessDialogOpen).toBe(false);
    expect(result.current.accessType).toBe("V");
    expect(result.current.effectiveReadOnly).toBe(true);
    expect(getResponsibleAccessDecision(9885)).toBe("view");
  });

  it("registra acesso de análise quando o responsável decide continuar", () => {
    globalThis.applicationState.set("username", "t3590");
    startAuditEntry(9885);
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          status: "Em auditoria",
          statusCode: "A",
          requiresStartConfirmation: false,
          responsibleUsername: "t3590",
          isResponsible: true,
          requiresResponsibleChoice: true,
          canForward: true,
        },
        {
          onAuditUpdate: vi.fn(),
          onRelease: vi.fn(),
          onTechnicalStatusUpdate: vi.fn(),
        },
      ),
    );

    act(() => result.current.chooseResponsibleAccess("continue"));

    expect(result.current.accessType).toBe("A");
    expect(result.current.effectiveReadOnly).toBe(false);
  });

  it("mantém somente leitura para quem não é responsável pela análise", () => {
    globalThis.applicationState.set("username", "outra-pessoa");
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          status: "Em auditoria",
          statusCode: "A",
          requiresStartConfirmation: false,
          responsibleUsername: "t3590",
          isResponsible: false,
          canForward: false,
          finalizedGroupSequence: 151,
        },
        {
          onAuditUpdate: vi.fn(),
          onRelease: vi.fn(),
          onTechnicalStatusUpdate: vi.fn(),
        },
      ),
    );

    expect(result.current.accessType).toBe("V");
    expect(result.current.effectiveReadOnly).toBe(true);
    expect(result.current.effectiveReadOnlyMessage).toMatch(/visualização/i);
    expect(result.current.canSendToAnotherGroup).toBe(false);
    expect(result.current.canUndoFinalizeAudit).toBe(false);
  });

  it("expõe erro ao falhar a finalização", async () => {
    globalThis.applicationState.set("username", "t3590");
    finalizeAuditAnalysis.mockRejectedValue(new Error("Pendências encontradas"));
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          status: "Em auditoria",
          statusCode: "A",
          responsibleUsername: "t3590",
          isResponsible: true,
          requiresStartConfirmation: false,
        },
        {
          onAuditUpdate: vi.fn(),
          onRelease: vi.fn(),
          onTechnicalStatusUpdate: vi.fn(),
        },
      ),
    );

    await act(async () => result.current.finalizeAudit());

    expect(result.current.finalizeError).toBe("Pendências encontradas");
    expect(result.current.isFinalizing).toBe(false);
  });

  it("atualiza a auditoria e o contexto técnico após encaminhar", async () => {
    globalThis.applicationState.set("username", "t3590");
    forwardAuditToAnotherGroup.mockResolvedValue({
      audit: { status: "Aguardando auditoria", group: "Auditoria médica", responsible: "—" },
    });
    const onAuditUpdate = vi.fn();
    const onTechnicalStatusUpdate = vi.fn();
    const onTimingRefresh = vi.fn();
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          status: "Em auditoria",
          statusCode: "A",
          responsibleUsername: "t3590",
          isResponsible: true,
          canForward: true,
          requiresStartConfirmation: false,
        },
        { onAuditUpdate, onRelease: vi.fn(), onTechnicalStatusUpdate, onTimingRefresh },
      ),
    );

    await act(async () => result.current.forwardAudit(151, "Encaminhar"));

    expect(forwardAuditToAnotherGroup).toHaveBeenCalledWith(9885, 151, "Encaminhar");
    expect(onAuditUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ group: "Auditoria médica" }),
    );
    expect(onTechnicalStatusUpdate).toHaveBeenCalledWith("Aguardando auditoria");
    expect(onTimingRefresh).toHaveBeenCalledOnce();
  });

  it("atualiza os tempos após finalizar, desfazer e desvincular", async () => {
    globalThis.applicationState.set("username", "t3590");
    finalizeAuditAnalysis.mockResolvedValue({ audit: { status: "Em auditoria" } });
    undoFinalizeAuditAnalysis.mockResolvedValue({ audit: { status: "Em auditoria" } });
    releaseAuditAssumption.mockResolvedValue({ audit: { status: "Aguardando auditoria" } });
    const onTimingRefresh = vi.fn();
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          status: "Em auditoria",
          statusCode: "A",
          responsibleUsername: "t3590",
          isResponsible: true,
          canForward: true,
        },
        {
          onAuditUpdate: vi.fn(),
          onRelease: vi.fn(),
          onTechnicalStatusUpdate: vi.fn(),
          onTimingRefresh,
        },
      ),
    );

    await act(async () => result.current.finalizeAudit());
    await act(async () => result.current.undoFinalizeAudit());
    await act(async () => result.current.releaseAudit());

    expect(onTimingRefresh).toHaveBeenCalledTimes(3);
  });

  it("devolve a análise à Enfermagem e atualiza os contextos dependentes", async () => {
    globalThis.applicationState.set("username", "t3590");
    returnAuditToNursing.mockResolvedValue({
      audit: { status: "Em análise da Enfermagem", group: "ACM | Enfermagem" },
    });
    const onAuditUpdate = vi.fn();
    const onTechnicalStatusUpdate = vi.fn();
    const onTimingRefresh = vi.fn();
    const onReturnedToNursing = vi.fn();
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          status: "Em análise médica",
          statusCode: "A",
          isMedicalGroup: true,
          isResponsible: true,
          requiresStartConfirmation: false,
        },
        {
          onAuditUpdate,
          onRelease: vi.fn(),
          onReturnedToNursing,
          onTechnicalStatusUpdate,
          onTimingRefresh,
        },
      ),
    );

    expect(result.current.canReturnToNursing).toBe(true);
    act(() => result.current.openReturnToNursingDialog());
    expect(result.current.isReturnToNursingDialogOpen).toBe(true);

    await act(async () => result.current.returnAuditToNursing());

    expect(returnAuditToNursing).toHaveBeenCalledWith(9885);
    expect(updateCachedAudit).toHaveBeenCalledWith(
      9885,
      expect.objectContaining({ status: "Em análise da Enfermagem" }),
    );
    expect(onAuditUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ group: "ACM | Enfermagem" }),
    );
    expect(onTechnicalStatusUpdate).toHaveBeenCalledWith("Em análise da Enfermagem");
    expect(onTimingRefresh).toHaveBeenCalledOnce();
    expect(onReturnedToNursing).toHaveBeenCalledOnce();
    expect(result.current.isReturnToNursingDialogOpen).toBe(false);
  });

  it("não permite solicitar ajuste à Enfermagem fora do grupo Médico", () => {
    const { result } = renderHook(() =>
      useAuditWorkflow(
        9885,
        {
          ...editability,
          isMedicalGroup: false,
          isResponsible: true,
          requiresStartConfirmation: false,
        },
        {
          onAuditUpdate: vi.fn(),
          onRelease: vi.fn(),
          onTechnicalStatusUpdate: vi.fn(),
        },
      ),
    );

    expect(result.current.canSendToAnotherGroup).toBe(true);
    expect(result.current.canReturnToNursing).toBe(false);
  });
});
