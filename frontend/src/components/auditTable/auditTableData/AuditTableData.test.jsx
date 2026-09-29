import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AuditTableData from "./AuditTableData";

describe("AuditTableData", () => {
  it("exibe separadamente o tipo da conta e o tipo da guia", () => {
    render(
      <AuditTableData
        audits={[
          {
            nrSeqAnalise: 9145,
            status: "Em auditoria",
            responsible: "—",
            batch: "772",
            protocol: "1001",
            operatorGuide: "220",
            accountType: "CONTA AMBULATORIAL",
            type: "Guia de consulta",
            group: "Grupo de Teste",
            providerCode: "27014",
            provider: "Prestador de Teste",
            beneficiary: "Beneficiário de Teste",
            cardNumber: "00320000051987210",
            receivedDate: "24/08/2026",
            startDate: "24/08/2026",
            endDate: "—",
            analysisDeadline: "29/08/2026",
            presentedValue: "R$ 854,98",
            calculatedValue: "R$ 983,68",
            discountedValue: "R$ 5,02",
            releasedValue: "R$ 790,86",
            analysisOrigin: "Contas de prestadores",
          },
        ]}
        selectedAuditNumber={null}
        onAuditSelect={vi.fn()}
        onAuditDoubleClick={vi.fn()}
      />,
    );

    expect(screen.getByTitle("Tipo da conta")).toBeInTheDocument();
    expect(screen.getByTitle("Tipo da guia")).toBeInTheDocument();
    expect(screen.getByText("CONTA AMBULATORIAL")).toBeInTheDocument();
    expect(screen.getByText("27014 - Prestador de Teste")).toBeInTheDocument();
    expect(screen.getByText("Guia de consulta")).toBeInTheDocument();
    expect(screen.getByText("00320000051987210")).toBeInTheDocument();
    expect(screen.getByTitle("Número da carteirinha do beneficiário")).toBeInTheDocument();
    expect(screen.getByTitle("Data limite para análise")).toBeInTheDocument();
    expect(screen.getByText("29/08/2026")).toBeInTheDocument();
    expect(screen.queryByTitle("Valor apresentado")).not.toBeInTheDocument();
    expect(screen.getByTitle("Valor calculado")).toBeInTheDocument();
    expect(screen.getByText("983,68")).toBeInTheDocument();
    expect(screen.getByText("5,02")).toBeInTheDocument();
    expect(screen.getByText("790,86")).toBeInTheDocument();
    expect(screen.queryByText("854,98")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Categoria")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Prioridade")).not.toBeInTheDocument();
  });
});
