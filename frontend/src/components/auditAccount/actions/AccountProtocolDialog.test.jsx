import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditProtocol } from "../../../services/auditProtocolService";
import AccountProtocolDialog from "./AccountProtocolDialog";

vi.mock("../../../services/auditProtocolService", () => ({
  getAuditProtocol: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AccountProtocolDialog", () => {
  it("carrega e apresenta os dados somente para leitura do protocolo", async () => {
    let resolveRequest;
    getAuditProtocol.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );
    render(
      <AccountProtocolDialog
        auditNumber={9741}
        protocolNumber={1527}
        accountNumber={13470}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Consultando protocolo...")).toBeInTheDocument();
    expect(getAuditProtocol).toHaveBeenCalledWith(9741, 1527, 13470);

    await act(async () => {
      resolveRequest({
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
      });
    });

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
  });

  it("informa quando a consulta retorna sem protocolo", async () => {
    getAuditProtocol.mockResolvedValueOnce(null);
    render(
      <AccountProtocolDialog
        auditNumber={9741}
        protocolNumber={null}
        accountNumber={13470}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText("Nenhum protocolo encontrado.")).toBeVisible();
    expect(getAuditProtocol).toHaveBeenCalledWith(9741, null, 13470);
  });

  it("exibe a falha retornada pela consulta do protocolo", async () => {
    getAuditProtocol.mockRejectedValueOnce(new Error("Protocolo não encontrado"));
    render(
      <AccountProtocolDialog
        auditNumber={9741}
        protocolNumber={1527}
        accountNumber={13470}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText("Protocolo não encontrado")).toBeVisible();
  });
});
