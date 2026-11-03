import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditProtocols } from "../../../../services/audit/context/auditProtocolService";
import AccountProtocolDialog from "./AccountProtocolDialog";

vi.mock("../../../../services/audit/context/auditProtocolService", () => ({
  getAuditProtocols: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AccountProtocolDialog", () => {
  it("usa o layout de janela independente quando aberto fora da auditoria", () => {
    getAuditProtocols.mockResolvedValueOnce([]);
    render(<AccountProtocolDialog auditNumber={9741} onClose={vi.fn()} standalone />);

    expect(screen.getByRole("dialog")).toHaveClass("account-protocol-standalone-dialog");
    expect(screen.getByRole("presentation")).toHaveClass("account-protocol-standalone-backdrop");
    expect(screen.queryByRole("button", { name: "Fechar protocolos" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fechar", exact: true })).toBeVisible();
  });

  it("carrega e apresenta os dados somente para leitura do protocolo", async () => {
    let resolveRequest;
    getAuditProtocols.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );
    render(<AccountProtocolDialog auditNumber={9741} onClose={vi.fn()} />);

    expect(screen.getByText("Consultando protocolos...")).toBeInTheDocument();
    expect(getAuditProtocols).toHaveBeenCalledWith(9741);

    await act(async () => {
      resolveRequest([
        {
          protocolNumber: "1527",
          receivedAt: "28/09/2026",
          protocolAt: "29/09/2026",
          providerProtocolNumber: "PREST-80",
          competenceMonth: "09/2026",
          provider: "Hospital Central",
          providerClassification: "Hospital",
          guideType: "Internação",
          cooperative: "Unimed Curitiba",
          presentationType: "Apresentação",
          maximumQuantity: "10",
          providerTotalValue: "R$ 1.200,00",
          physicalGuide: true,
          observation: "Documentação conferida",
          publishObservation: false,
          protocolOrigin: "Portal",
          status: "Em análise",
          cancellationReason: "",
          cancellationJustification: "",
          providerUf: "PR",
          providerType: "Hospital",
          tissVersion: "4.01",
          analysisBatch: "L-15",
          presentedValue: "R$ 1.200,00",
          releasedValue: "R$ 1.000,00",
          discountedValue: "R$ 200,00",
          coparticipationValue: "R$ 50,00",
          pendingValue: "R$ 0,00",
          beneficiaryValue: "R$ 50,00",
          accountCount: 1,
        },
        {
          protocolNumber: "1528",
          provider: "Hospital Sul",
          protocolAt: "30/09/2026",
          status: "Recebido",
          accountCount: 2,
        },
      ]);
    });

    expect(await screen.findByRole("button", { name: /Protocolo nº 1527/ })).toBeVisible();
    expect(await screen.findByLabelText("Prestador")).toHaveValue("Hospital Central");
    expect(screen.getByLabelText("Protocolo")).toHaveValue("1527");
    expect(screen.getByLabelText("Tipo apresentação")).toHaveValue("Apresentação");
    expect(screen.getByLabelText("Tipo apresentação")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Valor glosado")).toHaveValue("R$ 200,00");
    expect(screen.getByLabelText("Observação")).toHaveTextContent("Documentação conferida");
    expect(screen.getByRole("checkbox", { name: /Guia física apresentada/ })).toBeChecked();
    expect(
      screen.getByRole("checkbox", {
        name: /Disponibilizar observação no demonstrativo de análise TISS/,
      }),
    ).not.toBeChecked();

    fireEvent.click(await screen.findByRole("button", { name: /Protocolo nº 1528/ }));
    expect(screen.getByLabelText("Prestador")).toHaveValue("Hospital Sul");
    expect(screen.getByText("2 contas")).toBeVisible();
    expect(screen.getByRole("checkbox", { name: /Guia física apresentada/ })).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", {
        name: /Disponibilizar observação no demonstrativo de análise TISS/,
      }),
    ).not.toBeChecked();
  });

  it("informa quando a análise não possui protocolos", async () => {
    getAuditProtocols.mockResolvedValueOnce([]);
    render(<AccountProtocolDialog auditNumber={9741} onClose={vi.fn()} />);

    expect(await screen.findByText("Nenhum protocolo encontrado para esta análise.")).toBeVisible();
  });

  it("exibe a falha retornada pela consulta do protocolo", async () => {
    getAuditProtocols.mockRejectedValueOnce(new Error("Falha ao consultar protocolos"));
    render(<AccountProtocolDialog auditNumber={9741} onClose={vi.fn()} />);

    expect(await screen.findByText("Falha ao consultar protocolos")).toBeVisible();
  });
});
