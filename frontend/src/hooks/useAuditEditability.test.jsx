import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditEditability } from "../services/audit/workflow/auditEditabilityService";
import { getReadOnlyAuditMessage, setStartAnalysisDecision } from "../utils/auditEditability";
import { useAuditEditability } from "./useAuditEditability";

vi.mock("../services/audit/workflow/auditEditabilityService", () => ({
  getAuditEditability: vi.fn(),
}));

afterEach(() => {
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

describe("useAuditEditability", () => {
  it("propaga a mensagem de bloqueio de responsável retornada pela API", async () => {
    globalThis.applicationState.set(
      "selectedAudit",
      JSON.stringify({ nrSeqAnalise: 9812, status: "Em auditoria" }),
    );
    getAuditEditability.mockResolvedValue({
      status: "Em auditoria",
      statusCode: "A",
      readOnly: true,
      reasonCode: "USER_NOT_RESPONSIBLE",
      message: "Você não é o responsável por esta análise e não pode editá-la.",
    });

    const { result } = renderHook(() => useAuditEditability(9812));

    await waitFor(() => expect(result.current.isResolved).toBe(true));

    expect(result.current).toMatchObject({
      isReadOnly: true,
      statusCode: "A",
      message: "Você não é o responsável por esta análise e não pode editá-la.",
    });
    expect(getReadOnlyAuditMessage()).toBe(
      "Você não é o responsável por esta análise e não pode editá-la.",
    );
  });

  it("mantém somente consulta quando o integrante opta por não iniciar a análise", async () => {
    globalThis.applicationState.set(
      "selectedAudit",
      JSON.stringify({ nrSeqAnalise: 9812, status: "Aguardando auditoria" }),
    );
    setStartAnalysisDecision(9812, "declined");
    getAuditEditability.mockResolvedValue({
      status: "Aguardando auditoria",
      statusCode: "P",
      readOnly: false,
      requiresStartConfirmation: true,
      message: "",
    });

    const { result } = renderHook(() => useAuditEditability(9812));

    await waitFor(() => expect(result.current.isResolved).toBe(true));

    expect(result.current).toMatchObject({
      isReadOnly: true,
      message: "A análise não foi iniciada e está disponível somente para consulta.",
    });
  });

  it("expõe se o grupo responsável atual é técnico", async () => {
    getAuditEditability.mockResolvedValue({
      status: "Aguardando auditoria",
      statusCode: "G",
      readOnly: false,
      isTechnicalGroup: true,
      isFinalized: false,
      isResponsible: true,
      canForward: true,
      requiresResponsibleChoice: true,
      message: "",
    });

    const { result } = renderHook(() => useAuditEditability(9885));

    await waitFor(() => expect(result.current.isResolved).toBe(true));

    expect(result.current.isTechnicalGroup).toBe(true);
    expect(result.current.isResponsible).toBe(true);
    expect(result.current.canForward).toBe(true);
    expect(result.current.requiresResponsibleChoice).toBe(true);
  });

  it("mantém o bloqueio conhecido quando a consulta à API falha", async () => {
    globalThis.applicationState.set(
      "selectedAudit",
      JSON.stringify({ nrSeqAnalise: 9885, status: "Atendimento encerrado" }),
    );
    getAuditEditability.mockRejectedValue(new Error("Oracle indisponível"));

    const { result } = renderHook(() => useAuditEditability(9885));

    await waitFor(() => expect(result.current.isResolved).toBe(true));

    expect(result.current).toMatchObject({
      isReadOnly: true,
      status: "Atendimento encerrado",
      statusCode: "",
      isTechnicalGroup: false,
      requiresStartConfirmation: false,
      message: "",
    });
  });

  it("atualiza os dados de editabilidade quando solicitado", async () => {
    getAuditEditability
      .mockResolvedValueOnce({ status: "Em auditoria", statusCode: "A", readOnly: false })
      .mockResolvedValueOnce({
        status: "Atendimento encerrado",
        statusCode: "F",
        readOnly: true,
        finalizedGroupSequence: 12,
        finalizedGroupNumber: 4,
      });

    const { result } = renderHook(() => useAuditEditability(9885));
    await waitFor(() => expect(result.current.isResolved).toBe(true));

    await act(async () => result.current.refresh());
    await waitFor(() => expect(getAuditEditability).toHaveBeenCalledTimes(2));

    expect(result.current).toMatchObject({
      isReadOnly: true,
      status: "Atendimento encerrado",
      statusCode: "F",
      finalizedGroupSequence: 12,
      finalizedGroupNumber: 4,
    });
  });

  it("ignora a resposta pendente depois de desmontar o hook", async () => {
    let resolveEditability;
    getAuditEditability.mockReturnValue(
      new Promise((resolve) => {
        resolveEditability = resolve;
      }),
    );
    const { unmount } = renderHook(() => useAuditEditability(9885));

    unmount();
    await act(async () => {
      resolveEditability({ status: "Em auditoria", readOnly: false });
      await Promise.resolve();
    });
  });
});
