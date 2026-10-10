import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import {
  downloadAuditHistory,
  downloadAuditHistoryPdf,
  getAuditHistory,
} from "../../services/audit/history/auditHistoryService";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { getStoredAudit } from "../../utils/auditEditability";
import AuditHistory from "./AuditHistory";

vi.mock("../../services/audit/history/auditHistoryService", () => ({
  downloadAuditHistory: vi.fn(),
  downloadAuditHistoryPdf: vi.fn(),
  getAuditHistory: vi.fn(),
}));
vi.mock("../../hooks/useAuditEditability", () => ({
  useAuditEditability: vi.fn(),
}));
vi.mock("../../utils/auditEditability", () => ({
  getStoredAudit: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const historyWithGuides = {
  status: "Em auditoria",
  guides: [
    {
      accountNumber: "1001",
      number: "G-01",
      provider: "Hospital Alfa",
      issuedDate: "10/09/2026",
      type: "Internação",
      originalValue: 100,
      currentValue: 80,
      discountValue: 20,
      itemQuantity: 3,
      status: "Em auditoria",
    },
    {
      accountNumber: "1002",
      number: "G-02",
      provider: "Hospital Alfa",
      issuedDate: "11/09/2026",
      type: "Internação",
      originalValue: 50,
      currentValue: 40,
      discountValue: 10,
      itemQuantity: 2,
      status: "Aguardando auditoria",
    },
  ],
};

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-path">{location.pathname}</output>;
}

function renderHistory(
  state = { beneficiaryCode: "445566", returnPath: "/audits" },
  storedAudit = null,
) {
  useAuditEditability.mockReturnValue({ isReadOnly: false });
  getStoredAudit.mockReturnValue(storedAudit);

  return render(
    <MemoryRouter initialEntries={[{ pathname: "/audits/149/history", state }]}>
      <LocationProbe />
      <Routes>
        <Route path="/audits/:auditNumber/history" element={<AuditHistory />} />
        <Route path="/audits" element={<p>Lista de auditorias</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function summaryValue(label) {
  return screen.getByText(label).parentElement.querySelector("strong");
}

describe("AuditHistory", () => {
  it("mostra carregamento enquanto a consulta está pendente", () => {
    getAuditHistory.mockReturnValue(new Promise(() => {}));

    renderHistory();

    expect(screen.getByText("Carregando histórico...")).toBeInTheDocument();
    expect(getAuditHistory).toHaveBeenCalledWith("149", "445566");
  });

  it("apresenta os totais, status, guias e detalhamento por prestador", async () => {
    getAuditHistory.mockResolvedValue(historyWithGuides);
    renderHistory(undefined, { status: "Status local" });

    expect(
      await screen.findByRole("heading", { name: "Relatório da Análise – Auditoria nº 0149" }),
    ).toBeInTheDocument();
    expect(getAuditHistory).toHaveBeenCalledWith("149", "445566");
    expect(summaryValue("Valor original total")).toHaveTextContent("150,00");
    expect(summaryValue("Valor vigente total")).toHaveTextContent("120,00");
    expect(summaryValue("Valor glosado total")).toHaveTextContent("30,00");
    expect(summaryValue("Qtd. de guias")).toHaveTextContent("2");
    expect(summaryValue("Qtd. de itens")).toHaveTextContent("5");
    expect(summaryValue("Status da análise")).toHaveTextContent("Status local");
    expect(screen.getByText("1001")).toBeInTheDocument();
    expect(screen.getByText("1002")).toBeInTheDocument();

    const providerToggle = screen.getByRole("button", { name: /Hospital Alfa/ });
    expect(providerToggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(providerToggle);
    expect(providerToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByText("G-01")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Exportar PDF" }));
    fireEvent.click(screen.getByRole("button", { name: "Exportar Excel" }));
    expect(downloadAuditHistoryPdf).toHaveBeenCalledWith("149", "445566");
    expect(downloadAuditHistory).toHaveBeenCalledWith("149", "445566");
  });

  it("mostra totais zerados e nenhum prestador quando não há guias", async () => {
    getAuditHistory.mockResolvedValue({ status: "Aguardando auditoria", guides: [] });

    renderHistory();

    expect(await screen.findByText("Guias anteriores da análise")).toBeInTheDocument();
    expect(summaryValue("Valor original total")).toHaveTextContent("0,00");
    expect(summaryValue("Valor vigente total")).toHaveTextContent("0,00");
    expect(summaryValue("Valor glosado total")).toHaveTextContent("0,00");
    expect(summaryValue("Qtd. de guias")).toHaveTextContent("0");
    expect(summaryValue("Qtd. de itens")).toHaveTextContent("0");
    expect(screen.queryByRole("button", { name: /Hospital Alfa/ })).not.toBeInTheDocument();
    expect(within(screen.getAllByRole("table")[0]).getAllByRole("row")).toHaveLength(1);
  });

  it("mostra erro quando o histórico não pode ser carregado e retorna à origem", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getAuditHistory.mockRejectedValue(new Error("Falha de consulta"));

    renderHistory({ beneficiaryCode: "445566", returnPath: "/audits" });

    expect(await screen.findByRole("dialog", { name: "Dados indisponíveis" })).toBeInTheDocument();
    expect(screen.getByText("Não há dados para exibir para a análise 149.")).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith("Erro ao carregar histórico:", expect.any(Error));

    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(await screen.findByText("Lista de auditorias")).toBeInTheDocument();
    expect(screen.getByTestId("location-path")).toHaveTextContent("/audits");
  });
});
