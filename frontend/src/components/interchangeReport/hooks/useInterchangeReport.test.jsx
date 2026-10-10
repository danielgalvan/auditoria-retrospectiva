import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportAccountData } from "../../../services/interchange/reports/interchangeReportAccountDataService";
import {
  deleteInterchangeReport,
  getSavedInterchangeReport,
  saveInterchangeReport,
} from "../../../services/interchange/reports/interchangeReportInterfaceService";
import { useInterchangeReport } from "./useInterchangeReport";

vi.mock("../../../services/interchange/reports/interchangeReportAccountDataService", () => ({
  getInterchangeReportAccountData: vi.fn(),
}));
vi.mock("../../../services/interchange/catalogs/interchangeProcedureOriginsService", () => ({
  getInterchangeProcedureOrigins: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../../services/interchange/reports/interchangeReportDoctorsService", () => ({
  getInterchangeReportDoctors: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../../services/interchange/reports/interchangeReportInterfaceService", () => ({
  deleteInterchangeReport: vi.fn(),
  getSavedInterchangeReport: vi.fn(),
  saveInterchangeReport: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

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

  it("mantém os dados da conta e os procedimentos sincronizados durante a edição", async () => {
    getSavedInterchangeReport.mockResolvedValue({ saved: false });
    getInterchangeReportAccountData.mockResolvedValue({ patientName: "", procedures: [] });

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.isNewForm).toBe(true));
    act(() => {
      result.current.setDateValidation({ fieldId: "periodStart", message: "Data inválida." });
      result.current.updateAccountData("patientName", "Maria");
      result.current.addProcedure();
    });

    expect(result.current.accountData.patientName).toBe("Maria");
    expect(result.current.accountData.procedures).toHaveLength(1);
    expect(result.current.dateValidation).toBeNull();

    act(() => {
      result.current.updateProcedure(0, {
        originCode: "3",
        code: "812",
        description: "Procedimento de teste",
        performedAt: "2026-09-10",
      });
      result.current.updateReportDetail("DS_ACAO_AUDITORIA", "Dados conferidos.");
    });

    expect(result.current.accountData.procedures[0]).toEqual({
      originCode: "3",
      code: "812",
      description: "Procedimento de teste",
      performedAt: "2026-09-10",
    });
    expect(result.current.reportDetails.DS_ACAO_AUDITORIA).toBe("Dados conferidos.");

    act(() => result.current.removeProcedure(0));
    expect(result.current.accountData.procedures).toEqual([]);
  });

  it("monta o payload do relatório e salva os dados normalizados", async () => {
    getSavedInterchangeReport.mockResolvedValue({ saved: false });
    getInterchangeReportAccountData.mockResolvedValue({
      partialAccount: true,
      periodStart: "2026-09-01",
      periodEnd: "",
      patientName: "Maria da Silva",
      requirementNumber: "00123",
      beneficiaryCode: "00456",
      admissionAt: "2026-09-02T10:30",
      dischargeAt: "",
      patientAge: "42 anos",
      procedures: [
        {
          originCode: "3",
          code: "812",
          description: "Procedimento de teste",
          performedAt: "",
        },
      ],
    });
    saveInterchangeReport.mockResolvedValue({ saved: true });

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.isNewForm).toBe(true));
    await act(async () => {
      expect(await result.current.saveReport(null)).toBe(true);
    });

    expect(saveInterchangeReport).toHaveBeenCalledWith(
      9885,
      expect.objectContaining({
        nr_seq_conta: 13470,
        ie_conta_parcial: true,
        dt_periodo_inicio: "2026-09-01",
        dt_periodo_fim: null,
        nm_beneficiario: "Maria da Silva",
        nr_requisicao: "00123",
        cd_beneficiario: "00456",
        dt_internacao: "2026-09-02T10:30",
        dt_alta: null,
        ds_idade: "42 anos",
        procedures: [
          {
            ie_origem_proced: 3,
            cd_procedimento: 812,
            ds_procedimento: "Procedimento de teste",
            dt_procedimento: null,
          },
        ],
        details: expect.objectContaining({ IE_PROCED_PRINC_AUT: "yes" }),
      }),
    );
    expect(result.current.hasSavedReport).toBe(true);
    expect(result.current.hasUnsavedChanges).toBe(false);
    expect(result.current.isSaving).toBe(false);
  });

  it("retorna falso e encerra o estado de salvamento quando a API falha", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getSavedInterchangeReport.mockResolvedValue({ saved: false });
    getInterchangeReportAccountData.mockResolvedValue({ patientName: "Maria", procedures: [] });
    saveInterchangeReport.mockRejectedValue(new Error("Falha ao salvar"));

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.isNewForm).toBe(true));
    await act(async () => {
      expect(await result.current.saveReport(null)).toBe(false);
    });

    expect(result.current.isSaving).toBe(false);
    expect(result.current.hasSavedReport).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      "Erro ao salvar relatório de intercâmbio:",
      expect.any(Error),
    );
  });

  it("limpa o formulário após excluir e recarrega os dados da conta", async () => {
    getSavedInterchangeReport.mockResolvedValue({
      saved: true,
      data: { patientName: "Maria", procedures: [], details: {} },
    });
    getInterchangeReportAccountData.mockResolvedValue({
      patientName: "Dados atuais",
      procedures: [],
    });
    deleteInterchangeReport.mockResolvedValue({ deleted: true });

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.hasSavedReport).toBe(true));
    const initialFormVersion = result.current.formVersion;

    await act(async () => {
      expect(await result.current.deleteReport()).toBe(true);
    });

    expect(deleteInterchangeReport).toHaveBeenCalledWith(9885, 13470);
    expect(getInterchangeReportAccountData).toHaveBeenCalledWith(9885, 13470, null);
    expect(result.current.accountData.patientName).toBe("Dados atuais");
    expect(result.current.formVersion).toBe(initialFormVersion + 1);
    expect(result.current.hasSavedReport).toBe(false);
    expect(result.current.isDeleting).toBe(false);
  });

  it("mantém o relatório salvo quando a exclusão falha", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getSavedInterchangeReport.mockResolvedValue({
      saved: true,
      data: { patientName: "Maria", procedures: [], details: {} },
    });
    deleteInterchangeReport.mockRejectedValue(new Error("Falha ao excluir"));

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.hasSavedReport).toBe(true));
    await act(async () => {
      expect(await result.current.deleteReport()).toBe(false);
    });

    expect(result.current.hasSavedReport).toBe(true);
    expect(result.current.isDeleting).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      "Erro ao excluir relatório de intercâmbio:",
      expect.any(Error),
    );
  });

  it("mantém o formulário inicial se a leitura do relatório falhar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getSavedInterchangeReport.mockRejectedValue(new Error("Falha ao carregar"));

    const { result } = renderHook(() => useInterchangeReport(9885, 13470));

    await waitFor(() => expect(result.current.isNewForm).toBe(true));

    expect(result.current.accountData.patientName).toBe("");
    expect(result.current.hasSavedReport).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      "Erro ao carregar dados da conta:",
      expect.any(Error),
    );
  });
});
