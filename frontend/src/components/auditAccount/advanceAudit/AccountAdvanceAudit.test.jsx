import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountAdvanceAudit from "./AccountAdvanceAudit";

afterEach(cleanup);

describe("AccountAdvanceAudit", () => {
  it("mostra a mensagem específica quando não existem guias para exibir", () => {
    render(<AccountAdvanceAudit data={{ guides: [], items: [], occurrences: [] }} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Nenhuma guia de auditoria antecipada encontrada para esta análise.",
    );
    expect(screen.getByRole("region", { name: "Guias da auditoria antecipada" })).toBeVisible();
  });

  it("permite abrir a decisão do item na aba de auditoria antecipada", () => {
    const onSaveDecision = vi.fn();
    const onUndoDecision = vi.fn();
    render(
      <AccountAdvanceAudit
        onSaveDecision={onSaveDecision}
        onUndoDecision={onUndoDecision}
        data={{
          guides: [{ sequence: "291", guideNumber: "291", status: "1" }],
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
    expect(screen.getByRole("button", { name: "Liberar Item" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desfazer decisão" })).not.toBeInTheDocument();
    expect(onSaveDecision).not.toHaveBeenCalled();
    expect(onUndoDecision).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Liberar Item" }));
    expect(screen.getByRole("dialog", { name: "Liberar item da guia" })).toBeInTheDocument();
  });

  it("mostra o estado de carregamento mesmo antes da primeira resposta", () => {
    render(<AccountAdvanceAudit isLoading data={{ guides: [], items: [], occurrences: [] }} />);

    expect(
      screen.getByRole("region", { name: "Guias da auditoria antecipada" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Carregando guias de autorização...")).toBeInTheDocument();
  });
});
