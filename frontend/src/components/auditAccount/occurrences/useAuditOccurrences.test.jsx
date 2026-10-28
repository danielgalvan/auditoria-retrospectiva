import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useAuditOccurrences from "./useAuditOccurrences";

const mocks = vi.hoisted(() => ({
  getAuditOccurrences: vi.fn(),
  glossAuditOccurrence: vi.fn(),
  releaseAuditOccurrence: vi.fn(),
}));

vi.mock("../../../services/audit/observations/auditOccurrencesService", () => ({
  getAuditOccurrences: mocks.getAuditOccurrences,
  glossAuditOccurrence: mocks.glossAuditOccurrence,
  releaseAuditOccurrence: mocks.releaseAuditOccurrence,
}));

const itemContext = {
  accountNumber: 5546,
  procedureAccountId: 36975,
  materialAccountId: null,
};
const rows = [
  { id: 11, type: "Glosa", active: true, code: "1602" },
  { id: 12, type: "Ocorrência", active: false, code: "AUT0042" },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useAuditOccurrences", () => {
  it("carrega ocorrências do item selecionado e escolhe a primeira linha", async () => {
    mocks.getAuditOccurrences.mockResolvedValue({ occurrences: rows });

    const { result } = renderHook(() =>
      useAuditOccurrences({ auditNumber: 3702, transactionId: 865, itemContext }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mocks.getAuditOccurrences).toHaveBeenCalledWith(3702, 5546, itemContext);
    expect(result.current.occurrences).toEqual(rows);
    expect(result.current.selectedOccurrence).toEqual(rows[0]);
  });

  it("não consulta sem contexto de item e limita a consulta à conta quando solicitado", async () => {
    const { result, rerender } = renderHook(
      ({ accountOnly }) =>
        useAuditOccurrences({
          auditNumber: 3702,
          accountNumber: 5546,
          transactionId: 865,
          itemContext: {},
          accountOnly,
        }),
      { initialProps: { accountOnly: false } },
    );

    expect(result.current.hasContext).toBe(false);
    expect(mocks.getAuditOccurrences).not.toHaveBeenCalled();
    mocks.getAuditOccurrences.mockResolvedValue({ occurrences: rows });
    rerender({ accountOnly: true });
    await waitFor(() => expect(result.current.occurrences).toEqual(rows));

    expect(mocks.getAuditOccurrences).toHaveBeenCalledWith(3702, 5546, {});
  });

  it("filtra por tipo e aplica glosa ou liberação no contexto do item", async () => {
    mocks.getAuditOccurrences.mockResolvedValue({ occurrences: rows });
    mocks.glossAuditOccurrence.mockResolvedValue({ occurrences: [rows[0]] });
    mocks.releaseAuditOccurrence.mockResolvedValue({ occurrences: [] });

    const { result } = renderHook(() =>
      useAuditOccurrences({
        auditNumber: 3702,
        accountNumber: 5546,
        transactionId: 865,
        itemContext,
      }),
    );
    await waitFor(() => expect(result.current.occurrences).toEqual(rows));

    act(() => result.current.setTypeFilter("occurrence"));
    expect(result.current.filteredOccurrences).toEqual([rows[1]]);
    act(() => result.current.setTypeFilter("all"));

    act(() => result.current.handleOccurrenceAction(rows[1]));
    expect(result.current.occurrenceAction).toMatchObject({
      active: true,
      motiveType: "N",
      title: "Glosar",
    });
    await act(async () => {
      await result.current.confirmOccurrenceAction({ reason: 18, opinion: "Revisado" });
    });
    expect(mocks.glossAuditOccurrence).toHaveBeenCalledWith(3702, 5546, 12, {
      reason: 18,
      opinion: "Revisado",
      itemContext,
    });

    act(() => result.current.handleOccurrenceAction(rows[0]));
    expect(result.current.occurrenceAction).toMatchObject({
      active: false,
      motiveType: "S",
      title: "Liberar Item",
    });
    await act(async () => {
      await result.current.confirmOccurrenceAction({ reason: 2, opinion: "Liberado" });
    });
    expect(mocks.releaseAuditOccurrence).toHaveBeenCalledWith(3702, 5546, 11, {
      reason: 2,
      opinion: "Liberado",
      transactionId: 865,
      itemContext,
    });
    expect(result.current.occurrences).toEqual([]);
  });

  it("apresenta falhas de consulta e de atualização", async () => {
    mocks.getAuditOccurrences.mockRejectedValueOnce(new Error("Falha de consulta"));
    const { result, rerender } = renderHook(
      ({ context, auditNumber }) =>
        useAuditOccurrences({ auditNumber, transactionId: 865, itemContext: context }),
      {
        initialProps: { context: itemContext, auditNumber: 3702 },
      },
    );
    await waitFor(() => expect(result.current.error).toBe("Falha de consulta"));

    mocks.getAuditOccurrences.mockResolvedValue({ occurrences: rows });
    rerender({ context: { ...itemContext }, auditNumber: 3703 });
    await waitFor(() => expect(result.current.occurrences).toEqual(rows));
    mocks.glossAuditOccurrence.mockRejectedValue(new Error("Falha de glosa"));
    act(() => result.current.handleOccurrenceAction(rows[1]));
    await act(async () => {
      await result.current.confirmOccurrenceAction({ reason: 18, opinion: "" });
    });
    expect(result.current.error).toBe("Falha de glosa");
    expect(result.current.updatingOccurrenceId).toBe("");
  });
});
