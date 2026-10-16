import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportAnalysisData } from "../../../services/interchange/reports/interchangeReportAnalysisDataService";
import {
  deleteInterchangeReport,
  saveInterchangeReport,
} from "../../../services/interchange/reports/interchangeReportInterfaceService";
import {
  validateCompleteDateInputs,
  validateRequiredInputs,
} from "../../../utils/dateInputValidation";
import { useInterchangeReportPersistence } from "./useInterchangeReportPersistence";

vi.mock("../../../services/interchange/reports/interchangeReportAnalysisDataService", () => ({
  getInterchangeReportAnalysisData: vi.fn(),
}));
vi.mock("../../../services/interchange/reports/interchangeReportInterfaceService", () => ({
  deleteInterchangeReport: vi.fn(),
  saveInterchangeReport: vi.fn(),
}));
vi.mock("../../../utils/dateInputValidation", () => ({
  validateCompleteDateInputs: vi.fn(() => true),
  validateRequiredInputs: vi.fn(() => true),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  validateCompleteDateInputs.mockReturnValue(true);
  validateRequiredInputs.mockReturnValue(true);
});

function createPersistenceHook(overrides = {}) {
  const options = {
    auditNumber: 9885,
    analysisData: {
      partialAccount: true,
      periodStart: "2026-09-01",
      periodEnd: "",
      patientName: "Maria",
      requirementNumber: "00123",
      beneficiaryCode: "00456",
      admissionAt: "2026-09-02T10:30",
      dischargeAt: "",
      patientAge: "42 anos",
      procedures: [
        {
          originCode: "3",
          code: "812",
          description: "Procedimento",
          performedAt: "",
        },
      ],
    },
    effectiveReportDetails: { IE_PROCED_PRINC_AUT: "yes" },
    notApplicableUtilizations: { OPME: true },
    onSaveSuccess: vi.fn(),
    onDeleteSuccess: vi.fn(),
    ...overrides,
  };
  return renderHook(() => useInterchangeReportPersistence(options));
}

describe("useInterchangeReportPersistence", () => {
  it("salva e exclui sem depender de uma conta selecionada", async () => {
    saveInterchangeReport.mockResolvedValue({ saved: true });
    deleteInterchangeReport.mockResolvedValue({ deleted: true });
    getInterchangeReportAnalysisData.mockResolvedValue({ procedures: [] });
    const { result } = createPersistenceHook();

    await act(async () => {
      expect(await result.current.saveReport(null)).toBe(true);
      expect(await result.current.deleteReport()).toBe(true);
    });

    expect(saveInterchangeReport).toHaveBeenCalledOnce();
    expect(saveInterchangeReport.mock.calls[0][0]).toBe(9885);
    expect(saveInterchangeReport.mock.calls[0][1]).not.toHaveProperty("nr_seq_conta");
    expect(deleteInterchangeReport).toHaveBeenCalledWith(9885);
  });

  it("interrompe o salvamento quando as datas são inválidas", async () => {
    validateCompleteDateInputs.mockReturnValue(false);
    const { result } = createPersistenceHook();

    await act(async () => {
      expect(await result.current.saveReport(null)).toBe(false);
    });

    expect(validateCompleteDateInputs).toHaveBeenCalledWith(null, expect.any(Function));
    expect(validateRequiredInputs).not.toHaveBeenCalled();
    expect(saveInterchangeReport).not.toHaveBeenCalled();
  });

  it("interrompe o salvamento quando faltam campos obrigatórios", async () => {
    validateRequiredInputs.mockImplementation((_form, onInvalid) => {
      onInvalid({ message: "Preencha os campos obrigatórios." });
      return false;
    });
    const { result } = createPersistenceHook();

    await act(async () => {
      expect(await result.current.saveReport(null)).toBe(false);
    });

    expect(result.current.validationMessage).toBe("Preencha os campos obrigatórios.");
    expect(saveInterchangeReport).not.toHaveBeenCalled();
  });

  it("normaliza e salva os dados, notificando a conclusão", async () => {
    saveInterchangeReport.mockResolvedValue({ saved: true });
    const savedAnalysisData = {
      partialAccount: true,
      periodStart: "2026-09-01",
      periodEnd: "",
      patientName: "Maria",
      requirementNumber: "00123",
      beneficiaryCode: "00456",
      admissionAt: "2026-09-02T10:30",
      dischargeAt: "",
      patientAge: "42 anos",
      procedures: [
        {
          originCode: "3",
          code: "812",
          description: "Procedimento",
          performedAt: "",
        },
      ],
    };
    const onSaveSuccess = vi.fn();
    const { result } = createPersistenceHook({
      analysisData: savedAnalysisData,
      onSaveSuccess,
    });

    await act(async () => {
      expect(await result.current.saveReport(null)).toBe(true);
    });

    expect(saveInterchangeReport).toHaveBeenCalledWith(9885, {
      ie_conta_parcial: true,
      dt_periodo_inicio: "2026-09-01",
      dt_periodo_fim: null,
      nm_beneficiario: "Maria",
      nr_requisicao: "00123",
      cd_beneficiario: "00456",
      dt_internacao: "2026-09-02T10:30",
      dt_alta: null,
      ds_idade: "42 anos",
      procedures: [
        {
          ie_origem_proced: 3,
          cd_procedimento: 812,
          ds_procedimento: "Procedimento",
          dt_procedimento: null,
        },
      ],
      details: { IE_PROCED_PRINC_AUT: "yes" },
    });
    expect(result.current.isSaving).toBe(false);
    expect(result.current.validationMessage).toBe("");
    expect(onSaveSuccess).toHaveBeenCalledWith({ IE_PROCED_PRINC_AUT: "yes" }, savedAnalysisData, {
      OPME: true,
    });
  });

  it("exibe falhas da API e encerra o estado de salvamento", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    saveInterchangeReport.mockRejectedValue(new Error("Falha ao salvar"));
    const { result } = createPersistenceHook();

    await act(async () => {
      expect(await result.current.saveReport(null)).toBe(false);
    });

    expect(result.current.validationMessage).toBe("Falha ao salvar");
    expect(result.current.isSaving).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      "Erro ao salvar relatório de intercâmbio:",
      expect.any(Error),
    );
  });

  it("exclui e recarrega os dados da análise", async () => {
    const analysisData = { patientName: "Dados atuais", procedures: [] };
    deleteInterchangeReport.mockResolvedValue({ deleted: true });
    getInterchangeReportAnalysisData.mockResolvedValue(analysisData);
    const { result } = createPersistenceHook();

    await act(async () => {
      expect(await result.current.deleteReport()).toBe(true);
    });

    expect(deleteInterchangeReport).toHaveBeenCalledWith(9885);
    expect(getInterchangeReportAnalysisData).toHaveBeenCalledWith(9885);
    expect(result.current.isDeleting).toBe(false);
  });

  it("mantém os dados quando a exclusão falha", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    deleteInterchangeReport.mockRejectedValue(new Error("Falha ao excluir"));
    const { result } = createPersistenceHook();

    await act(async () => {
      expect(await result.current.deleteReport()).toBe(false);
    });

    expect(getInterchangeReportAnalysisData).not.toHaveBeenCalled();
    expect(result.current.isDeleting).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      "Erro ao excluir relatório de intercâmbio:",
      expect.any(Error),
    );
  });
});
