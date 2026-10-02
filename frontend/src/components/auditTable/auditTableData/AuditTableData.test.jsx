import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditTableData from "./AuditTableData";

afterEach(cleanup);

describe("AuditTableData", () => {
  it("seleciona na primeira ativação e abre na segunda ativação da mesma linha", () => {
    const audit = { nrSeqAnalise: 9145, status: "Em auditoria" };
    const onAuditSelect = vi.fn();
    const onAuditOpen = vi.fn();
    render(
      <AuditTableData
        audits={[audit]}
        selectedAuditNumber={null}
        onAuditSelect={onAuditSelect}
        onAuditOpen={onAuditOpen}
      />,
    );

    const row = screen.getByRole("row", { name: /9145/ });
    fireEvent.click(row);
    expect(onAuditSelect).toHaveBeenCalledWith(audit);
    expect(onAuditOpen).not.toHaveBeenCalled();

    fireEvent.click(row);
    expect(onAuditOpen).toHaveBeenCalledWith(audit);
  });

  it("sincroniza a seleção recebida e só abre a linha correspondente", () => {
    const firstAudit = { nrSeqAnalise: 9145, status: "Em auditoria" };
    const secondAudit = { nrSeqAnalise: 9146, status: "Em auditoria" };
    const onAuditSelect = vi.fn();
    const onAuditOpen = vi.fn();
    const { rerender } = render(
      <AuditTableData
        audits={[firstAudit, secondAudit]}
        selectedAuditNumber={null}
        onAuditSelect={onAuditSelect}
        onAuditOpen={onAuditOpen}
      />,
    );

    rerender(
      <AuditTableData
        audits={[firstAudit, secondAudit]}
        selectedAuditNumber={9145}
        onAuditSelect={onAuditSelect}
        onAuditOpen={onAuditOpen}
      />,
    );

    fireEvent.click(screen.getByRole("row", { name: /9145/ }));
    fireEvent.click(screen.getByRole("row", { name: /9146/ }));
    expect(onAuditOpen).toHaveBeenCalledTimes(1);
    expect(onAuditOpen).toHaveBeenCalledWith(firstAudit);
    expect(onAuditSelect).toHaveBeenCalledWith(secondAudit);
  });

  it("marca prioridade e direção dos critérios ativos no cabeçalho", () => {
    render(
      <AuditTableData
        audits={[]}
        selectedAuditNumber={null}
        onAuditSelect={vi.fn()}
        onAuditOpen={vi.fn()}
        sortCriteria={[
          { columnId: "provider", direction: "asc" },
          { columnId: "auditNumber", direction: "desc" },
        ]}
      />,
    );

    const providerHeader = document.querySelector('[data-column-id="provider"]');
    const numberHeader = document.querySelector('[data-column-id="auditNumber"]');

    expect(providerHeader).toHaveAttribute("aria-sort", "ascending");
    expect(
      within(providerHeader).getByRole("img", { name: "Prioridade 1, crescente" }),
    ).toHaveTextContent("1↑");
    expect(numberHeader).not.toHaveAttribute("aria-sort");
    expect(
      within(numberHeader).getByRole("img", { name: "Prioridade 2, decrescente" }),
    ).toHaveTextContent("2↓");
  });

  it("redimensiona a coluna pelo cabeçalho e associa a medida ao seu identificador", () => {
    const onColumnWidthChange = vi.fn();
    render(
      <AuditTableData
        audits={[]}
        selectedAuditNumber={null}
        onAuditSelect={vi.fn()}
        onAuditOpen={vi.fn()}
        columnWidths={{ auditNumber: 120 }}
        onColumnWidthChange={onColumnWidthChange}
      />,
    );

    const numberColumn = screen.getByRole("button", { name: "Redimensionar coluna Número" });
    const pointerCapture = {
      setPointerCapture: vi.fn(),
      hasPointerCapture: vi.fn(() => true),
      releasePointerCapture: vi.fn(),
    };
    Object.assign(numberColumn, pointerCapture);

    fireEvent.pointerDown(numberColumn, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 175, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1 });

    expect(pointerCapture.setPointerCapture).toHaveBeenCalledWith(1);
    expect(pointerCapture.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(onColumnWidthChange).toHaveBeenCalledWith(
      "auditNumber",
      195,
      expect.objectContaining({ auditNumber: 120 }),
    );
    expect(document.querySelectorAll(".audit-table colgroup col")[1]).toHaveStyle({
      width: "120px",
    });
  });

  it("usa a largura renderizada como ponto inicial do redimensionamento", () => {
    const onColumnWidthChange = vi.fn();
    render(
      <AuditTableData
        audits={[
          {
            nrSeqAnalise: 9145,
            status: "Em auditoria",
            group: "PORTAL | Aguardando Justificativa do Prestador",
          },
        ]}
        selectedAuditNumber={null}
        onAuditSelect={vi.fn()}
        onAuditOpen={vi.fn()}
        onColumnWidthChange={onColumnWidthChange}
      />,
    );

    const groupHeader = screen
      .getAllByRole("columnheader")
      .find((header) => header.textContent.includes("Grupo responsável"));
    vi.spyOn(groupHeader, "getBoundingClientRect").mockReturnValue({ width: 300 });

    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Redimensionar coluna Grupo responsável" }),
      { clientX: 100, pointerId: 1 },
    );
    fireEvent.pointerMove(window, { clientX: 120, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1 });

    expect(onColumnWidthChange).toHaveBeenCalledWith(
      "group",
      320,
      expect.objectContaining({ group: 300 }),
    );
  });

  it("usa a mesma definição para ordenar e exibir cabeçalhos e células", () => {
    render(
      <AuditTableData
        audits={[
          {
            nrSeqAnalise: 9145,
            status: "Em auditoria",
            providerCode: "27014",
            provider: "Prestador de Teste",
          },
        ]}
        selectedAuditNumber={null}
        onAuditSelect={vi.fn()}
        onAuditOpen={vi.fn()}
        columnOrder={["providerCode", "provider", "auditNumber"]}
        visibleColumnIds={["providerCode", "provider"]}
      />,
    );

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Status",
      "Cód. prestador",
      "Prestador",
    ]);
    expect(screen.getAllByRole("cell")).toHaveLength(3);
    expect(screen.getAllByRole("cell")[1]).toHaveTextContent("27014");
    expect(screen.getAllByRole("cell")[2]).toHaveTextContent("Prestador de Teste");
  });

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
        onAuditOpen={vi.fn()}
      />,
    );

    expect(screen.getByTitle("Tipo da conta")).toBeInTheDocument();
    expect(screen.getByTitle("Tipo da guia")).toBeInTheDocument();
    expect(screen.getByText("CONTA AMBULATORIAL")).toBeInTheDocument();
    expect(screen.getByText("27014")).toBeInTheDocument();
    expect(screen.getByText("Prestador de Teste")).toBeInTheDocument();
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
