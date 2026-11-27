import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useAuditEditability } from "../../hooks/useAuditEditability";
import { saveStartAnalysisDecision } from "../../services/audit/workflow/auditEditabilityService";
import { getAuditBillingItems } from "../../services/audit/items/billingItemsService";
import { getBeneficiaryData } from "../../services/audit/account/beneficiaryDataService";
import { resolveSelectedAudit } from "../../services/audit/listing/auditSelectionService";
import { startAuditEntry } from "../../utils/auditEditability";
import AuditDetail from "./AuditDetail";

vi.mock("../../hooks/useAuditEditability", () => ({ useAuditEditability: vi.fn() }));
vi.mock("../../hooks/useAuditAccessLog", () => ({
  useAuditAccessLog: () => ({ isActive: true, isStarting: false, error: "", retry: vi.fn() }),
}));
vi.mock("../../services/audit/workflow/auditEditabilityService", () => ({
  saveStartAnalysisDecision: vi.fn(),
}));
vi.mock("../../services/audit/items/billingItemsService", () => ({
  getAuditBillingItems: vi.fn(() => Promise.resolve({ items: [], transactionId: 1 })),
}));
vi.mock("../../services/audit/listing/auditSelectionService", () => ({
  AUDIT_LIST_REFRESH_STATE_KEY: "refreshAuditSearch",
  AUDIT_LIST_RETURN_PATH_KEY: "auditListReturnPath",
  resolveSelectedAudit: vi.fn(),
  updateCachedAudit: vi.fn(),
}));
vi.mock("../../services/audit/account/beneficiaryDataService", () => ({
  getBeneficiaryData: vi.fn(() => Promise.resolve({})),
}));
vi.mock("../../services/audit/account/billingBatchDataService", () => ({
  getBillingBatchData: vi.fn(() => Promise.resolve({})),
}));
vi.mock("../../services/audit/items/auditBillingItemsCache", () => ({
  cacheAuditBillingItems: vi.fn(),
  getCachedAuditBillingItems: vi.fn(() => null),
}));
vi.mock("./auditDetailHeader/AuditDetailHeader", () => ({
  default: ({ isReadOnly, message }) => (
    <>
      <p>{isReadOnly ? message : "Editável"}</p>
    </>
  ),
}));
vi.mock("./auditTechnicalData/AuditTechnicalData", () => ({ default: () => null }));
vi.mock("./beneficiaryData/BeneficiaryData", () => ({ default: () => null }));
vi.mock("./billingBatchData/BillingBatchData", () => ({ default: () => null }));
vi.mock("./billingItems/table/BillingItems", () => ({
  default: ({ isReadOnly, showAccessData, onShowAccessData, preferredAccountNumbers = [] }) => (
    <>
      <p>{isReadOnly ? "Itens bloqueados" : "Itens editáveis"}</p>
      <output data-testid="preferred-accounts">{preferredAccountNumbers.join(",")}</output>
      {showAccessData && (
        <button type="button" onClick={onShowAccessData}>
          Visualizar Dados de Acesso
        </button>
      )}
    </>
  ),
}));

function renderDetail(auditOverrides = {}, routeState = {}) {
  const selectedAudit = {
    nrSeqAnalise: 9812,
    nrIdTransacao: 1,
    ...auditOverrides,
  };
  globalThis.applicationState.set("selectedAudit", JSON.stringify(selectedAudit));
  resolveSelectedAudit.mockResolvedValue(selectedAudit);
  startAuditEntry(9812);
  useAuditEditability.mockReturnValue({
    isReadOnly: false,
    status: "Aguardando auditoria",
    statusCode: "P",
    message: "",
    requiresStartConfirmation: true,
    isResolved: true,
  });
  saveStartAnalysisDecision.mockResolvedValue({ readOnly: false });

  return render(
    <MemoryRouter initialEntries={[{ pathname: "/audits/9812", state: routeState }]}>
      <Routes>
        <Route path="/audits/:auditNumber" element={<AuditDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

function renderDetailWithAuditListRoute() {
  globalThis.applicationState.set(
    "selectedAudit",
    JSON.stringify({ nrSeqAnalise: 9812, nrIdTransacao: 1 }),
  );
  startAuditEntry(9812);
  useAuditEditability.mockReturnValue({ isReadOnly: false, isResolved: true });
  return render(
    <MemoryRouter initialEntries={["/audits/9812"]}>
      <Routes>
        <Route path="/" element={<AuditListLocation />} />
        <Route path="/audits/:auditNumber" element={<AuditDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

function AuditListLocation() {
  const location = useLocation();
  return <p>{location.state?.infoMessage || "Lista de auditorias"}</p>;
}

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

describe("AuditDetail", () => {
  it("encaminha a conta da guia quando a origem é a lista de Segunda Consulta", async () => {
    renderDetail({}, { secondConsultationGuideAccountNumbers: ["100", "101"] });

    expect(await screen.findByTestId("preferred-accounts")).toHaveTextContent("100,101");
  });

  it("apresenta o histórico de consultas no card da análise", async () => {
    renderDetail({
      previousAttendances: [
        {
          guideNumber: "G-101",
          attendanceDate: "12/11/2026",
          intervalDays: 5,
          analysisNumber: 501,
        },
      ],
    });

    const row = await screen.findByRole("row", { name: /G-101 12\/11\/2026 5 dias 501/ });
    expect(within(row).getByText("G-101")).toBeInTheDocument();
  });

  it("mantém editável quando o integrante confirma o início da análise", async () => {
    renderDetail();

    expect(
      await screen.findByText("Deseja iniciar a análise do grupo selecionado?"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sim" }));

    await waitFor(() => expect(saveStartAnalysisDecision).toHaveBeenCalledWith("9812", "started"));
    expect(
      screen.queryByText("Deseja iniciar a análise do grupo selecionado?"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Itens editáveis")).toBeInTheDocument();
  });

  it("mantém somente consulta quando o integrante não inicia a análise", async () => {
    renderDetail();

    await screen.findByText("Deseja iniciar a análise do grupo selecionado?");
    fireEvent.click(screen.getByRole("button", { name: "Não" }));

    await waitFor(() => expect(saveStartAnalysisDecision).toHaveBeenCalledWith("9812", "declined"));
    expect(
      screen.getByText("A análise não foi iniciada e está disponível somente para consulta."),
    ).toBeInTheDocument();
    expect(screen.getByText("Itens bloqueados")).toBeInTheDocument();
  });

  it("exibe dados de acesso somente para o papel Gestão", async () => {
    globalThis.applicationState.set("profileRole", "G");
    const managementView = renderDetail();

    expect(await screen.findByRole("button", { name: "Visualizar Dados de Acesso" })).toBeVisible();

    managementView.unmount();
    globalThis.applicationState.clear();
    globalThis.applicationState.set("profileRole", "E");
    renderDetail();

    await screen.findByText("Deseja iniciar a análise do grupo selecionado?");
    expect(screen.queryByRole("button", { name: "Visualizar Dados de Acesso" })).toBeNull();
  });

  it("cancela as requisições pendentes quando a tela é desmontada", async () => {
    const view = renderDetail();

    await waitFor(() => expect(getAuditBillingItems).toHaveBeenCalled());
    const signal = getAuditBillingItems.mock.calls[0][1].signal;
    view.unmount();

    expect(signal.aborted).toBe(true);
  });

  it("retorna à lista quando a auditoria não existe", async () => {
    resolveSelectedAudit.mockRejectedValueOnce(
      Object.assign(new Error("Não encontrada"), { code: "AUDIT_NOT_FOUND" }),
    );
    renderDetailWithAuditListRoute();

    expect(await screen.findByText("A auditoria nº 9812 não foi encontrada.")).toBeInTheDocument();
  });

  it("retorna à lista quando faltam dados do beneficiário no Tasy", async () => {
    resolveSelectedAudit.mockResolvedValueOnce({ nrSeqAnalise: 9812, nrIdTransacao: 1 });
    getBeneficiaryData.mockRejectedValueOnce(
      Object.assign(new Error("Beneficiário ausente"), { code: "BENEFICIARY_NOT_FOUND" }),
    );
    renderDetailWithAuditListRoute();

    expect(
      await screen.findByText("A auditoria nº 9812 não possui dados de beneficiário no Tasy."),
    ).toBeInTheDocument();
  });

  it("informa quando a auditoria resolvida não contém um registro", async () => {
    resolveSelectedAudit.mockResolvedValueOnce(null);
    renderDetail();

    expect(await screen.findByText("Auditoria não encontrada.")).toBeInTheDocument();
  });
});
