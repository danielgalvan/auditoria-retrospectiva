import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountAdvanceAudit from "./AccountAdvanceAudit";

afterEach(cleanup);

describe("AccountAdvanceAudit", () => {
  it("não renderiza a seção quando não existem guias para exibir", () => {
    render(<AccountAdvanceAudit data={{ guides: [], items: [], occurrences: [] }} />);

    expect(
      screen.queryByRole("region", { name: "Guias da auditoria antecipada" }),
    ).not.toBeInTheDocument();
  });

  it("exibe os itens das guias de autorização antecipada", () => {
    const onSaveDecision = vi.fn();
    const onUndoDecision = vi.fn();
    render(
      <AccountAdvanceAudit
        onSaveDecision={onSaveDecision}
        onUndoDecision={onUndoDecision}
        data={{
          guides: [{ sequence: "291", guideNumber: "291", status: "2" }],
          items: [
            {
              guideSequence: "291",
              id: "45",
              sourceType: "MATERIAL",
              category: "Medicamentos",
              code: "90537041",
              description: "Keytruda 100 Mg Sol Inj Fa X 4 Ml",
              requestedQuantity: 3,
              authorizedQuantity: 0,
              status: "A",
              occurrences: [],
            },
          ],
          occurrences: [],
        }}
      />,
    );

    expect(
      screen.getByRole("region", { name: "Guias da auditoria antecipada" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Guia 291")).toBeInTheDocument();
    expect(screen.getByText("Keytruda 100 Mg Sol Inj Fa X 4 Ml")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Liberar Item" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desfazer decisão" })).not.toBeInTheDocument();
    expect(onSaveDecision).not.toHaveBeenCalled();
    expect(onUndoDecision).not.toHaveBeenCalled();
  });

  it("mostra o estado de carregamento mesmo antes da primeira resposta", () => {
    render(<AccountAdvanceAudit isLoading data={{ guides: [], items: [], occurrences: [] }} />);

    expect(
      screen.getByRole("region", { name: "Guias da auditoria antecipada" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Carregando guias de autorização...")).toBeInTheDocument();
  });
});
