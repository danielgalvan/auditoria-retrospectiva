import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AccountAdvanceAudit from "./AccountAdvanceAudit";

describe("AccountAdvanceAudit", () => {
  it("não renderiza a seção quando não existem guias para exibir", () => {
    render(<AccountAdvanceAudit data={{ guides: [], items: [], occurrences: [] }} />);

    expect(
      screen.queryByRole("region", { name: "Guias da auditoria antecipada" }),
    ).not.toBeInTheDocument();
  });

  it("exibe os itens das guias de autorização antecipada", () => {
    render(
      <AccountAdvanceAudit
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
  });
});
