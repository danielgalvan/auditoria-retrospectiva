import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportAnalysisData } from "../../services/interchange/reports/interchangeReportAnalysisDataService";
import { getInterchangeReportDoctors } from "../../services/interchange/reports/interchangeReportDoctorsService";
import { saveAuthenticatedSession } from "../../utils/authenticatedSession";
import {
  deleteInterchangeReport,
  downloadInterchangeReportPdf,
  saveInterchangeReport,
} from "../../services/interchange/reports/interchangeReportInterfaceService";
import InterchangeReport from "./InterchangeReport";

vi.mock("../../services/interchange/reports/interchangeReportAnalysisDataService", () => ({
  getInterchangeReportAnalysisData: vi.fn(),
}));
vi.mock("../../services/interchange/catalogs/interchangeProcedureOriginsService", () => ({
  getInterchangeProcedureOrigins: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../services/interchange/catalogs/interchangeProceduresService", () => ({
  searchInterchangeProcedures: vi.fn(),
}));
vi.mock("../../services/interchange/reports/interchangeReportDoctorsService", () => ({
  getInterchangeReportDoctors: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../services/interchange/reports/interchangeReportInterfaceService", () => ({
  deleteInterchangeReport: vi.fn(),
  downloadInterchangeReportPdf: vi.fn(),
  getSavedInterchangeReport: vi.fn(),
  saveInterchangeReport: vi.fn(),
}));

import { getSavedInterchangeReport } from "../../services/interchange/reports/interchangeReportInterfaceService";

const analysisData = {
  partialAccount: false,
  periodStart: "2026-09-01T08:00",
  periodEnd: "2026-09-10T17:00",
  patientName: "Maria da Silva",
  requirementNumber: "00114",
  beneficiaryCode: "00320000051987210",
  admissionAt: "2026-09-01T09:00",
  dischargeAt: "2026-09-10T16:00",
  patientAge: "35 anos",
  procedures: [],
};

function renderReport() {
  return render(
    <MemoryRouter initialEntries={["/audits/9748/interchange-report"]}>
      <Routes>
        <Route path="/audits/:auditNumber/interchange-report" element={<InterchangeReport />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  getInterchangeReportAnalysisData.mockResolvedValue(analysisData);
  getInterchangeReportDoctors.mockResolvedValue([
    { code: 82, name: "Dra. Ana Ribeiro" },
    { code: 91, name: "Dr. Bruno Costa" },
  ]);
  getSavedInterchangeReport.mockResolvedValue({ saved: false });
  saveInterchangeReport.mockResolvedValue({ saved: true });
});

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("InterchangeReport", () => {
  it("preseleciona o médico par carregado para o perfil Enfermeiro", async () => {
    saveAuthenticatedSession({ connection: "OPS_Projetos", username: "ENF01", profile_role: "E" });
    getInterchangeReportDoctors.mockResolvedValueOnce([
      { code: "205", name: "Dra. Ana", status: "A" },
    ]);
    renderReport();

    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    const doctorSelect = await screen.findByRole("combobox", { name: "Médico" });
    await waitFor(() => expect(doctorSelect).toHaveValue("205"));
    expect(doctorSelect).toBeRequired();
    expect(within(doctorSelect).getByRole("option", { name: "Dra. Ana" })).toBeInTheDocument();
  });

  it("preseleciona o próprio usuário médico identificado pela API", async () => {
    saveAuthenticatedSession({ connection: "OPS_Projetos", username: "DOC01", profile_role: "M" });
    getInterchangeReportDoctors.mockResolvedValueOnce([
      { code: "205", name: "Dra. Ana", status: "A", isCurrentUser: false },
      { code: "206", name: "Dr. Bruno", status: "A", isCurrentUser: true },
    ]);
    renderReport();

    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    const doctorSelect = await screen.findByRole("combobox", { name: "Médico" });
    await waitFor(() => expect(doctorSelect).toHaveValue("206"));
    expect(doctorSelect).not.toBeRequired();
  });

  it.each(["closed", "login", "cross-origin"])(
    "fecha preview quando a janela principal fica indisponível: %s",
    async (reason) => {
      const location =
        reason === "cross-origin"
          ? {
              get href() {
                throw new DOMException("Bloqueado", "SecurityError");
              },
            }
          : { href: `http://localhost/${reason === "login" ? "login" : "audits"}` };
      vi.stubGlobal("opener", { closed: reason === "closed", location });
      const close = vi.spyOn(window, "close").mockImplementation(() => {});
      renderReport();
      await act(async () => {});
      expect(close).toHaveBeenCalledOnce();
    },
  );

  it("acompanha a janela principal e interrompe a verificação ao desmontar", async () => {
    vi.useFakeTimers();
    const opener = { closed: false, location: { href: "http://localhost/audits" } };
    vi.stubGlobal("opener", opener);
    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    const { unmount } = renderReport();
    await act(async () => {});
    expect(close).not.toHaveBeenCalled();
    opener.closed = true;
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(close).toHaveBeenCalledOnce();
    unmount();
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(close).toHaveBeenCalledOnce();
  });
  it("mapeia os dados do intercâmbio e do paciente ao salvar", async () => {
    renderReport();
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent("Conta nº");

    fireEvent.click(document.querySelectorAll('input[name="parcial"]')[0]);
    fireEvent.change(screen.getByLabelText("Período inicial"), {
      target: { value: "2026-09-02T08:15" },
    });
    fireEvent.change(screen.getByLabelText("Período final"), {
      target: { value: "2026-09-12T18:30" },
    });
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Paciente atualizado" },
    });
    fireEvent.change(screen.getByLabelText("Número de requisição"), {
      target: { value: "REQ-45" },
    });
    fireEvent.change(screen.getByLabelText("Cód. beneficiário"), {
      target: { value: "CARTEIRA-45" },
    });
    fireEvent.change(screen.getByLabelText("Data de internação"), {
      target: { value: "2026-09-03T09:00" },
    });
    fireEvent.change(screen.getByLabelText("Data de alta"), {
      target: { value: "2026-09-11T16:00" },
    });
    fireEvent.change(screen.getByLabelText("Idade"), {
      target: { value: "42 anos" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(saveInterchangeReport).toHaveBeenCalled());
    expect(saveInterchangeReport).toHaveBeenCalledWith(
      "9748",
      expect.objectContaining({
        ie_conta_parcial: true,
        dt_periodo_inicio: "2026-09-02T08:15",
        dt_periodo_fim: "2026-09-12T18:30",
        nm_beneficiario: "Paciente atualizado",
        nr_requisicao: "REQ-45",
        cd_beneficiario: "CARTEIRA-45",
        dt_internacao: "2026-09-03T09:00",
        dt_alta: "2026-09-11T16:00",
        ds_idade: "42 anos",
      }),
    );
  });

  it("gera PDF para o relatório salvo da análise", async () => {
    getSavedInterchangeReport.mockResolvedValue({ saved: true, data: analysisData });
    renderReport();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});

    fireEvent.click(await screen.findByRole("button", { name: "Imprimir" }));
    expect(print).toHaveBeenCalledOnce();
    fireEvent.click(await screen.findByRole("button", { name: "Gerar PDF" }));

    expect(downloadInterchangeReportPdf).toHaveBeenCalledWith("9748");
  });

  it("permite cancelar a exclusão e, ao confirmar, remove e recarrega os dados da análise", async () => {
    getSavedInterchangeReport.mockResolvedValue({ saved: true, data: analysisData });
    deleteInterchangeReport.mockResolvedValue({ deleted: true });
    getInterchangeReportAnalysisData.mockResolvedValue(analysisData);
    renderReport();

    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));
    let dialog = screen.getByRole("dialog", { name: "Excluir relatório" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog", { name: "Excluir relatório" })).not.toBeInTheDocument();
    expect(deleteInterchangeReport).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    dialog = screen.getByRole("dialog", { name: "Excluir relatório" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(deleteInterchangeReport).toHaveBeenCalledWith("9748"));
    expect(getInterchangeReportAnalysisData).toHaveBeenCalledWith("9748");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Excluir relatório" })).not.toBeInTheDocument(),
    );
  });

  it("recarrega os detalhes persistidos dos itens 4 a 8", async () => {
    getSavedInterchangeReport.mockResolvedValue({
      saved: true,
      data: {
        partialAccount: false,
        periodStart: "",
        periodEnd: "",
        patientName: "Maria da Silva",
        requirementNumber: "114",
        beneficiaryCode: "1586532",
        admissionAt: "",
        dischargeAt: "",
        patientAge: "35 anos",
        procedures: [],
        details: {
          IE_PROCED_PRINC_AUT: "no",
          DS_PROCED_PRINC_AUT: "Procedimento não autorizado previamente.",
          IE_ANTIBIOTICO: "yes",
          DS_ANTIBIOTICO: "Amoxicilina",
          DS_ANTIBIOTICO_POSOLOGIA: "500 mg a cada 8 horas",
          DS_ACAO_AUDITORIA: "Documentação revisada.",
        },
      },
    });

    renderReport();

    await waitFor(() => {
      expect(
        screen.getByDisplayValue("Procedimento não autorizado previamente."),
      ).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue("Amoxicilina")).toBeEnabled();
    expect(screen.getByDisplayValue("500 mg a cada 8 horas")).toBeEnabled();
    expect(screen.getByDisplayValue("Documentação revisada.")).toBeInTheDocument();
    expect(
      document.querySelector(
        'input[name="Procedimento principal realizado foi autorizado?"]:checked',
      ),
    ).toBeChecked();
  });

  it("valida os campos obrigatórios do procedimento antes de salvar", async () => {
    renderReport();
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "Adicionar procedimento" }));

    expect(screen.getByRole("combobox", { name: "Origem do procedimento" })).toBeRequired();
    expect(screen.getByPlaceholderText("Código ou descrição")).toBeRequired();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Campo obrigatório.");
    expect(saveInterchangeReport).not.toHaveBeenCalled();
  });

  it("mostra validação para datas e horas incompletas sem enviar o relatório", async () => {
    renderReport();
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    const periodStart = screen.getByLabelText("Período inicial");
    fireEvent.change(periodStart, { target: { value: "2026-09-28T10:30" } });
    Object.defineProperty(periodStart, "validity", {
      configurable: true,
      value: { badInput: false, valid: false },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Informe uma data e hora válidas.")).toBeInTheDocument();
    expect(periodStart).toHaveAttribute("aria-invalid", "true");
    expect(saveInterchangeReport).not.toHaveBeenCalled();
  });

  it("remove a validação da data de análise quando o campo é corrigido", async () => {
    renderReport();
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    const analysisDate = document.querySelector("#questionDate-0");
    fireEvent.change(analysisDate, { target: { value: "2026-09-25" } });
    Object.defineProperty(analysisDate, "validity", {
      configurable: true,
      value: { badInput: true, valid: false },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Informe uma data válida.")).toBeInTheDocument();
    expect(analysisDate).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(analysisDate, { target: { value: "2026-09-26" } });
    Object.defineProperty(analysisDate, "validity", {
      configurable: true,
      value: { badInput: false, valid: true },
    });

    expect(screen.queryByText("Informe uma data válida.")).not.toBeInTheDocument();
    expect(analysisDate).toHaveAttribute("aria-invalid", "false");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(saveInterchangeReport).toHaveBeenCalled());
    expect(saveInterchangeReport).toHaveBeenCalledWith(
      "9748",
      expect.objectContaining({
        details: expect.objectContaining({ DT_PROCED_PRINC_AUT: "2026-09-26" }),
      }),
    );
  });

  it("valida justificativa condicional e campos de utilização e salva após preenchê-los", async () => {
    renderReport();
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());

    const question = screen
      .getByText("Procedimento principal realizado foi autorizado?")
      .closest("article");
    fireEvent.click(within(question).getByLabelText("Não"));
    const justification = within(question).getByPlaceholderText("Informe a justificativa");
    expect(justification).toBeRequired();
    expect(justification).toHaveAttribute("aria-required", "true");
    fireEvent.change(justification, { target: { value: "Autorização não localizada." } });

    const antibioticsNotApplicable = screen.getByLabelText("Não se aplica: Antibióticos");
    expect(antibioticsNotApplicable).toBeChecked();
    const antibioticsRow = antibioticsNotApplicable.closest("tr");
    fireEvent.click(antibioticsNotApplicable);
    const description = within(antibioticsRow).getByPlaceholderText("Descrição / indicação");
    const posology = within(antibioticsRow).getByPlaceholderText("Posologia");
    expect(description).toBeRequired();
    expect(posology).toBeRequired();
    expect(description).toBeEnabled();
    fireEvent.change(description, { target: { value: "Amoxicilina" } });
    fireEvent.change(posology, { target: { value: "500 mg a cada 8 horas" } });

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(saveInterchangeReport).toHaveBeenCalled());
    expect(saveInterchangeReport).toHaveBeenCalledWith(
      "9748",
      expect.objectContaining({
        details: expect.objectContaining({
          IE_PROCED_PRINC_AUT: "no",
          DS_PROCED_PRINC_AUT: "Autorização não localizada.",
          IE_ANTIBIOTICO: "yes",
          DS_ANTIBIOTICO: "Amoxicilina",
          DS_ANTIBIOTICO_POSOLOGIA: "500 mg a cada 8 horas",
        }),
      }),
    );
  });

  it("seleciona o médico e grava seu código no campo submetido", async () => {
    renderReport();
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());

    const doctorSelect = screen.getByRole("combobox", { name: "Médico" });
    fireEvent.change(doctorSelect, { target: { value: "82" } });

    expect(doctorSelect).toHaveValue("82");
    expect(document.querySelector('[name="nr_seq_grupo_membro_med"]')).toHaveValue("82");
  });

  it("permite editar um relatório salvo e habilita salvar quando há alteração", async () => {
    getSavedInterchangeReport.mockResolvedValue({ saved: true, data: analysisData });
    renderReport();
    await waitFor(() => expect(screen.getByDisplayValue("Maria da Silva")).toBeEnabled());

    const saveButton = screen.getByRole("button", { name: "Salvar" });
    expect(saveButton).toBeDisabled();
    fireEvent.change(screen.getByDisplayValue("Maria da Silva"), {
      target: { value: "Maria atualizada" },
    });

    expect(screen.getByDisplayValue("Maria atualizada")).toBeEnabled();
    expect(saveButton).toBeEnabled();
  });

  it("permite alterar e excluir o relatório independentemente da finalização da análise", async () => {
    getSavedInterchangeReport.mockResolvedValue({ saved: true, data: analysisData });
    renderReport();
    const patientName = await screen.findByDisplayValue("Maria da Silva");
    expect(patientName).toBeEnabled();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeEnabled();

    fireEvent.change(patientName, { target: { value: "Maria atualizada" } });
    expect(screen.getByDisplayValue("Maria atualizada")).toBeEnabled();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
  });
});
