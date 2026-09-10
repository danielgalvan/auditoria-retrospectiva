import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AccountGeneral from "./AccountGeneral";

describe("AccountGeneral", () => {
  it("calcula totais quando a API retorna valores monetários numéricos", () => {
    render(
      <AccountGeneral
        items={[{
          guideNumber: 330,
          number: "10101012",
          type: "Consulta",
          currentValue: 135,
          auditedValue: 0,
          unitValue: 135,
          billedQuantity: 1,
          finalQuantity: 1,
        }]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    expect(screen.getByText(/Valor total: R\$\s*135,00/)).toBeInTheDocument();
  });
});
