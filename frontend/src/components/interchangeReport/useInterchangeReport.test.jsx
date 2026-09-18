import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportAccountData } from "../../services/interchangeReportAccountDataService";
import { getSavedInterchangeReport } from "../../services/interchangeReportInterfaceService";
import { useInterchangeReport } from "./useInterchangeReport";

vi.mock("../../services/interchangeReportAccountDataService", () => ({
  getInterchangeReportAccountData: vi.fn(),
}));
vi.mock("../../services/interchangeProcedureOriginsService", () => ({
  getInterchangeProcedureOrigins: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../services/interchangeReportDoctorsService", () => ({
  getInterchangeReportDoctors: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../services/interchangeReportInterfaceService", () => ({
  deleteInterchangeReport: vi.fn(),
  getSavedInterchangeReport: vi.fn(),
  saveInterchangeReport: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

describe("useInterchangeReport", () => {
  it("recupera o relatório salvo e sinaliza alterações posteriores", async () => {
    getSavedInterchangeReport.mockResolvedValue({
      saved: true,
      data: {
        patientName: "Maria",
        procedures: [],
        details: { DS_ACAO_AUDITORIA: "Documentação revisada" },
      },
    });

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.hasSavedReport).toBe(true));

    expect(result.current.accountData.patientName).toBe("Maria");
    expect(result.current.hasUnsavedChanges).toBe(false);

    act(() => result.current.updateReportDetail("DS_ACAO_AUDITORIA", "Novo texto"));

    expect(result.current.hasUnsavedChanges).toBe(true);
  });

  it("carrega os dados iniciais quando não existe relatório salvo", async () => {
    getSavedInterchangeReport.mockResolvedValue({ saved: false });
    getInterchangeReportAccountData.mockResolvedValue({ patientName: "João", procedures: [] });

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.accountData.patientName).toBe("João"));

    expect(result.current.hasSavedReport).toBe(false);
    expect(getInterchangeReportAccountData).toHaveBeenCalledWith(9885, 13470, null);
  });
});
