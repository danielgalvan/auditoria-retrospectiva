import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InterfaceConfigurationContext } from "../../../contexts/interfaceConfiguration";
import AdvanceAuditFooterContext from "./AdvanceAuditFooterContext";
import AdvanceAuditGuides from "./AdvanceAuditGuides";

afterEach(cleanup);

function createData(overrides = {}) {
  return {
    guides: [
      {
        sequence: "291",
        guideNumber: "4501",
        providerGuideNumber: "PREST-9",
        provider: "Hospital X",
        status: "2",
        requestedAt: "2026-10-22T16:09:00",
        guideOccurrences: [
          {
            id: "900",
            type: "O",
            code: "GUIA",
            description: "Ocorrência geral da guia",
          },
        ],
      },
      { sequence: "292", guideNumber: "4502", status: "2", guideOccurrences: [] },
    ],
    items: [
      {
        guideSequence: "291",
        id: "45",
        sourceType: "MATERIAL",
        category: "Medicamentos",
        code: "90537041",
        description: "Keytruda",
        requestedQuantity: 3,
        authorizedQuantity: 0,
        status: "A",
        occurrences: [
          {
            id: "1707",
            type: "G",
            code: "1602",
            description: "Material inválido",
            analysisStatus: "N",
            canChangeStatus: true,
          },
        ],
      },
      {
        guideSequence: "292",
        id: "50",
        sourceType: "PROCEDIMENTO",
        category: "Procedimentos",
        code: "40402045",
        description: "Concentrado de hemácias",
        requestedQuantity: 1,
        authorizedQuantity: 0,
        status: "A",
        occurrences: [],
      },
    ],
    occurrences: [
      {
        guideSequence: "291",
        id: "900",
        type: "O",
        code: "GUIA",
        description: "Ocorrência geral da guia",
        procedureItemId: "",
        materialItemId: "",
      },
    ],
    ...overrides,
  };
}

describe("AdvanceAuditGuides", () => {
  it("filtra guias por categoria e abre o diálogo de decisão fora da aba demonstrativa", async () => {
    const onOpenDecision = vi.fn(async (item) => item);
    const onSaveDecision = vi.fn();
    render(
      <InterfaceConfigurationContext.Provider value={{ discountQuantityInput: "released" }}>
        <AdvanceAuditGuides
          data={createData()}
          activeTab="Medicamentos"
          onOpenDecision={onOpenDecision}
          onSaveDecision={onSaveDecision}
        />
      </InterfaceConfigurationContext.Provider>,
    );

    expect(screen.getByText("Guia 4501")).toBeInTheDocument();
    expect(screen.queryByText("Guia 4502")).not.toBeInTheDocument();
    expect(screen.getByText("Keytruda")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Liberar Item" }));

    await waitFor(() =>
      expect(onOpenDecision).toHaveBeenCalledWith(expect.objectContaining({ id: "45" })),
    );
    expect(screen.getByRole("dialog", { name: "Liberar item da guia" })).toBeInTheDocument();
    expect(onSaveDecision).not.toHaveBeenCalled();
  });

  it("abre alertas do item e alerta de guia apenas na aba antecipada", () => {
    const onToggleOccurrence = vi.fn();
    const onSaveDecision = vi.fn();
    const onUndoDecision = vi.fn();
    render(
      <AdvanceAuditGuides
        data={createData()}
        activeTab="Aud. antecipada"
        onToggleOccurrence={onToggleOccurrence}
        onSaveDecision={onSaveDecision}
        onUndoDecision={onUndoDecision}
      />,
    );

    expect(screen.queryByRole("button", { name: "Liberar Item" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Glosas/Ocorrências da Guia" }));
    expect(
      screen.getByRole("dialog", { name: "Glosas e ocorrências da guia 4501" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ocorrência geral da guia")).toBeInTheDocument();
    expect(onToggleOccurrence).not.toHaveBeenCalled();
    expect(onSaveDecision).not.toHaveBeenCalled();
    expect(onUndoDecision).not.toHaveBeenCalled();
  });

  it("mostra metadados e desabilita decisão quando a guia já foi autorizada", () => {
    const data = createData({
      guides: [
        {
          sequence: "291",
          guideNumber: "4501",
          status: "1",
          authorizedAt: "2026-10-23T10:00:00",
          guideOccurrences: [],
        },
      ],
      items: [
        {
          guideSequence: "291",
          id: "45",
          sourceType: "MATERIAL",
          category: "Medicamentos",
          code: "90537041",
          description: "Keytruda",
          requestedQuantity: 3,
          authorizedQuantity: 0,
          status: "A",
          occurrences: [],
        },
      ],
    });
    render(<AdvanceAuditGuides data={data} activeTab="Medicamentos" />);

    expect(screen.getByText("Autorizada em")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Liberar Item" })).toBeDisabled();
  });

  it("mostra estado de erro e permite dispensar a mensagem de ação", () => {
    const onDismissActionError = vi.fn();
    render(
      <AdvanceAuditGuides
        data={createData()}
        activeTab="Medicamentos"
        actionError="Não foi possível salvar."
        onDismissActionError={onDismissActionError}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível salvar.");
    fireEvent.click(screen.getByRole("button", { name: "Fechar mensagem" }));
    expect(onDismissActionError).toHaveBeenCalledOnce();
  });

  it("exibe carregamento e erro da consulta sem criar uma lista vazia", () => {
    const { rerender } = render(
      <AdvanceAuditGuides
        data={{ guides: [], items: [], occurrences: [] }}
        activeTab="Medicamentos"
        isLoading
      />,
    );
    expect(screen.getByText("Carregando guias de autorização...")).toBeInTheDocument();

    rerender(
      <AdvanceAuditGuides
        data={{ guides: [], items: [], occurrences: [] }}
        activeTab="Medicamentos"
        error="Falha ao carregar guias."
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Falha ao carregar guias.");
    expect(screen.queryByText(/Nenhum item de medicamentos/)).not.toBeInTheDocument();
  });

  it("recolhe guias, filtra itens de outras abas e abre ocorrências do item", () => {
    const onToggleOccurrence = vi.fn();
    render(
      <AdvanceAuditGuides
        data={createData()}
        activeTab="Medicamentos"
        onToggleOccurrence={onToggleOccurrence}
      />,
    );

    const guideHeader = screen.getByRole("button", { name: /Guia 4501/ });
    fireEvent.click(guideHeader);
    expect(guideHeader).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Keytruda")).not.toBeInTheDocument();
    fireEvent.click(guideHeader);
    expect(guideHeader).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByText("Concentrado de hemácias")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Consultar 1 registro de glosa ou ocorrência/ }),
    );
    expect(screen.getByRole("dialog", { name: /Keytruda/ })).toBeInTheDocument();
    expect(onToggleOccurrence).not.toHaveBeenCalled();
  });

  it("mantém as decisões fechadas quando a atualização prévia falha", async () => {
    const onOpenDecision = vi.fn().mockRejectedValue(new Error("Atualização falhou"));
    render(
      <AdvanceAuditGuides
        data={createData()}
        activeTab="Medicamentos"
        onOpenDecision={onOpenDecision}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Liberar Item" }));
    await waitFor(() => expect(onOpenDecision).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog", { name: "Liberar item da guia" })).not.toBeInTheDocument();
  });

  it("oculta guias sem itens na categoria e renderiza o rodapé da aba antecipada", () => {
    const data = createData();
    const { rerender } = render(
      <AdvanceAuditFooterContext.Provider
        value={{ guides: data.guides, items: data.items, activeTab: "Procedimentos" }}
      >
        <AdvanceAuditGuides data={data} activeTab="Procedimentos" />
      </AdvanceAuditFooterContext.Provider>,
    );
    expect(screen.queryByText("Guia 4501")).not.toBeInTheDocument();
    expect(screen.getByText("Guia 4502")).toBeInTheDocument();

    rerender(
      <AdvanceAuditFooterContext.Provider
        value={{ guides: data.guides, items: data.items, activeTab: "Aud. antecipada" }}
      >
        <AdvanceAuditGuides
          data={data}
          activeTab="Aud. antecipada"
          title="Guias de autorização antecipada"
        />
      </AdvanceAuditFooterContext.Provider>,
    );
    expect(
      screen.getByRole("heading", { name: "Guias de autorização antecipada" }),
    ).toBeInTheDocument();
    const footer = screen.getByLabelText("Totais da aba");
    expect(footer).toHaveTextContent("Qtd. solicitada4");
  });
});
