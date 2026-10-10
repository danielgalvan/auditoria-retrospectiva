import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  finalizeAuditAnalysis,
  forwardAuditToAnotherGroup,
  releaseAuditAssumption,
  saveStartAnalysisDecision,
  undoFinalizeAuditAnalysis,
} from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";
import { startAuditEntry } from "../../../../utils/auditEditability";
import { useAuditWorkflow } from "./useAuditWorkflow";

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
    expect(onTechnicalStatusUpdate).toHaveBeenCalledWith("Em auditoria");
    expect(onTimingRefresh).toHaveBeenCalledOnce();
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
});
