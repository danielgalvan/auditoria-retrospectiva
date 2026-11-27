import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import SecondConsultationAuditSheetPage from "./SecondConsultationAuditSheetPage";

const mocks = vi.hoisted(() => ({
  getAccountCid: vi.fn(),
  getAuditAccountOpinions: vi.fn(),
  getBeneficiaryData: vi.fn(),
  getSecondConsultationDecision: vi.fn(),
  saveSecondConsultationDecision: vi.fn(),
  searchSecondConsultationAudits: vi.fn(),
}));

vi.mock("../../services/audit/account/accountCidService", () => ({
  getAccountCid: mocks.getAccountCid,
}));

vi.mock("../../services/audit/account/beneficiaryDataService", () => ({
  getBeneficiaryData: mocks.getBeneficiaryData,
}));

vi.mock("../../services/audit/account/secondConsultationDecisionService", () => ({
  getSecondConsultationDecision: mocks.getSecondConsultationDecision,
  saveSecondConsultationDecision: mocks.saveSecondConsultationDecision,
}));

vi.mock("../../services/audit/observations/auditItemOpinionsService", () => ({
  getAuditAccountOpinions: mocks.getAuditAccountOpinions,
}));

vi.mock("../../services/audit/listing/auditSearchService", () => ({
  searchSecondConsultationAudits: mocks.searchSecondConsultationAudits,
}));

function createAudit(overrides = {}) {
  return {
    nrSeqAnalise: 9885,
    nrIdTransacao: 5321,
    status: "Em auditoria",
    provider: "Clínica Central",
    providerCode: "12345",
    beneficiary: "Beneficiário da análise",
    currentGuides: [
      { guideSequence: 7001, guideNumber: "GUIA-1", accountNumbers: ["101", "102"] },
      { guideSequence: 7002, guideNumber: "GUIA-2", accountNumbers: ["103", "104"] },
    ],
    guideAuthorizations: [
      {
        accountNumber: "101",
        guideNumber: "GUIA-1",
        authorization: "SENHA-101",
        requestNumber: "REQ-101",
      },
      {
        accountNumber: "102",
        guideNumber: "GUIA-1",
        authorization: "SENHA-102",
        requestNumber: "REQ-102",
      },
      {
        accountNumber: "102",
        guideNumber: "GUIA-1",
        authorization: "SENHA-102-B",
        requestNumber: "REQ-102-B",
      },
    ],
    accountCooperators: [
      {
        accountNumber: "101",
        beneficiaryName: "Beneficiário 101",
        cooperatorStatus: "identified",
        cooperatorName: "Dra. Ana",
      },
      {
        accountNumber: "102",
        beneficiaryName: "Beneficiário 102",
        cooperatorStatus: "identified",
        cooperatorName: "Dra. Ana",
      },
      { accountNumber: "103", cooperatorStatus: "ambiguous" },
    ],
    accountAttendanceDates: {
      101: "25/11/2026",
      102: "25/11/2026",
      103: "24/11/2026",
    },
    previousAttendances: [
      {
        currentAccountNumber: "101",
        currentAttendanceDate: "25/11/2026",
        accountNumber: "88",
        guideNumber: "GUIA-ANTERIOR",
        attendanceDate: "20/11/2026",
        intervalDays: 5,
        analysisNumber: 4500,
      },
      {
        currentAccountNumber: "999",
        accountNumber: "77",
        guideNumber: "OUTRA-GUIA",
        attendanceDate: "19/11/2026",
        intervalDays: 6,
      },
    ],
    ...overrides,
  };
}

function renderSheet({ audit, routeAuditNumber = "9885", search = "", accountNumbers } = {}) {
  const state = audit
    ? {
        audit,
        returnPath: "/auditorias/segunda-consulta",
        secondConsultationGuideAccountNumbers: accountNumbers,
      }
    : undefined;

  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: `/auditorias/segunda-consulta/${routeAuditNumber}/ficha`,
          search,
          state,
        },
      ]}
    >
      <Routes>
        <Route
          path="/auditorias/segunda-consulta/:auditNumber/ficha"
          element={<SecondConsultationAuditSheetPage />}
        />
        <Route path="/auditorias/segunda-consulta" element={<p>Lista de segunda consulta</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.getAccountCid.mockImplementation((_, __, accountNumber) =>
    Promise.resolve({ display: `CID-${accountNumber}`, auditedCids: [] }),
  );
  mocks.getAuditAccountOpinions.mockResolvedValue({ opinions: [] });
  mocks.getSecondConsultationDecision.mockResolvedValue(null);
  mocks.saveSecondConsultationDecision.mockResolvedValue({});
  mocks.getBeneficiaryData.mockResolvedValue({
    beneficiary: "Beneficiário da análise",
    cardNumber: "0032000000000001",
    age: 42,
  });
  mocks.searchSecondConsultationAudits.mockResolvedValue({ audits: [] });
  vi.spyOn(window, "alert").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("SecondConsultationAuditSheetPage", () => {
  it("exibe a ficha, os campos de eventos e as justificativas", async () => {
    const audit = createAudit();
    mocks.getAuditAccountOpinions.mockImplementation((_, accountNumber) =>
      Promise.resolve(
        accountNumber === "101"
          ? {
              opinions: [
                {
                  createdAt: "2026-11-25T11:00:00",
                  group: "Auditoria Médica",
                  auditor: "Daniel",
                  opinion: "Parecer registrado",
                },
              ],
            }
          : { opinions: [] },
      ),
    );

    renderSheet({ audit, accountNumbers: ["101", "102", "103", "104"] });

    expect(
      await screen.findByRole("heading", { name: "Ficha de auditoria — Segunda Consulta" }),
    ).toBeVisible();
    expect(screen.getByText("Clínica Central")).toBeVisible();
    expect(screen.getByRole("region", { name: "Guia GUIA-1, conta 101" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Guia GUIA-2, conta 103" })).toBeVisible();
    expect(await screen.findByText("CID-101")).toBeVisible();
    expect(screen.getByText("0032000000000001")).toBeVisible();
    expect(screen.getByText("42")).toBeVisible();
    expect(screen.getByText("Solicitados")).toBeVisible();
    expect(screen.getByText("Realizados")).toBeVisible();
    expect(screen.getByText("SENHA-101")).toBeVisible();
    expect(screen.getByRole("region", { name: "Guia GUIA-1, conta 102" })).toHaveTextContent(
      "REQ-102-B",
    );
    expect(screen.getByText("GUIA-ANTERIOR")).toBeVisible();
    expect(screen.getByText("4500")).toBeVisible();
    expect(screen.queryByText("OUTRA-GUIA")).not.toBeInTheDocument();
    expect(screen.getByText("Parecer registrado")).toBeVisible();

    const procedureRows = screen.getAllByRole("row");
    expect(procedureRows).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Glosar" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Liberar" })).toBeVisible();
    expect(screen.getByLabelText("Complemento")).toBeVisible();
    expect(screen.getByRole("button", { name: "Salvar e Sair" })).toBeDisabled();
    expect(mocks.getAuditAccountOpinions).toHaveBeenCalledTimes(4);

    fireEvent.click(screen.getByRole("button", { name: "← Voltar" }));
    expect(await screen.findByText("Lista de segunda consulta")).toBeVisible();
  });

  it("mostra estados vazios quando não há consultas anteriores, eventos ou justificativas", async () => {
    const audit = createAudit({ previousAttendances: [] });

    renderSheet({ audit, accountNumbers: ["101"] });

    expect(
      await screen.findByText("Nenhum atendimento anterior correspondente foi encontrado."),
    ).toBeVisible();
    expect(
      screen.getByText("Nenhum parecer ou justificativa registrado para as contas desta guia."),
    ).toBeVisible();
  });

  it("recupera a análise pela busca de Segunda Consulta quando abre sem estado de navegação", async () => {
    mocks.searchSecondConsultationAudits.mockResolvedValue({
      audits: [createAudit({ nrSeqAnalise: 1234 }), createAudit()],
    });

    renderSheet({
      search: "?date_from=2026-11-01&date_to=2026-11-30&provider_code=12345&accounts=101",
    });

    expect(
      await screen.findByRole("heading", { name: "Ficha de auditoria — Segunda Consulta" }),
    ).toBeVisible();
    expect(mocks.searchSecondConsultationAudits).toHaveBeenCalledWith({
      date_from: "2026-11-01",
      date_to: "2026-11-30",
      provider_code: "12345",
      page_number: 1,
      page_size: null,
      page_only: false,
      sort_criteria: [],
    });
    expect(screen.getByRole("region", { name: "Guia GUIA-1, conta 101" })).toBeVisible();
  });

  it("informa quando a busca não recupera a análise e permite voltar à lista", async () => {
    mocks.searchSecondConsultationAudits.mockRejectedValue(new Error("Falha na busca"));

    renderSheet({ search: "?date_from=2026-11-01&date_to=2026-11-30" });

    expect(
      await screen.findByText(
        "Não foi possível recuperar esta análise na pesquisa de Segunda Consulta. Volte à lista e abra a guia novamente.",
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "← Voltar" }));
    expect(await screen.findByText("Lista de segunda consulta")).toBeVisible();
  });

  it("exibe falha ao carregar justificativas", async () => {
    mocks.getAuditAccountOpinions.mockRejectedValue(new Error("Falha de pareceres"));

    renderSheet({ audit: createAudit(), accountNumbers: ["101"] });

    expect(
      await screen.findByText("Justificativas: não foi possível carregar a conta 101."),
    ).toHaveAttribute("role", "alert");
  });

  it("salva a decisão da guia e retorna à lista", async () => {
    renderSheet({ audit: createAudit(), accountNumbers: ["101"] });

    const glossButton = await screen.findByRole("button", { name: "Glosar" });
    await waitFor(() => expect(glossButton).toBeEnabled());
    fireEvent.click(glossButton);
    fireEvent.change(screen.getByLabelText("Complemento"), {
      target: { value: "Conferência concluída" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar e Sair" }));

    await waitFor(() =>
      expect(mocks.saveSecondConsultationDecision).toHaveBeenCalledWith(
        "9885",
        "7001",
        "glosar",
        "Conferência concluída",
      ),
    );
    expect(await screen.findByText("Lista de segunda consulta")).toBeVisible();
  });

  it("mostra uma orientação se os dados da ficha não estiverem na rota", () => {
    renderSheet({});

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Os dados desta ficha não estão disponíveis. Volte à lista de Segunda Consulta e abra a guia novamente.",
    );
    expect(within(alert).queryByText("Recarregando os dados da ficha...")).not.toBeInTheDocument();
  });
});
