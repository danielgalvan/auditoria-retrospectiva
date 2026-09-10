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
          type: "Guia de consulta",
          guideStatus: "Autorizado",
          guideItems: [{
            id: "1",
            number: "10101012",
            date: "04/09/2026",
            startTime: "08:25",
            table: "1",
            type: "Consulta",
            currentValue: 135,
            auditedValue: 0,
            finalValue: 135,
            unitValue: 135,
            billedQuantity: 1,
            finalQuantity: 1,
          }],
        }]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    expect(screen.getByText(/Valor total: R\$\s*135,00/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Guia 330.*Guia de consulta/ })).toBeInTheDocument();
    expect(document.querySelector(".guide-status.authorized")).toHaveTextContent("Autorizado");
  });

  it("aplica a cor da situação de autorização retornada pela guia", () => {
    render(
      <AccountGeneral
        items={[
          { guideNumber: 1, number: "1", type: "Guia", guideStatus: "Autorizado" },
          { guideNumber: 2, number: "2", type: "Guia", guideStatus: "Em análise" },
          { guideNumber: 3, number: "3", type: "Guia", guideStatus: "Negado" },
        ]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    expect(document.querySelector(".guide-status.authorized")).toHaveTextContent("Autorizado");
    expect(document.querySelector(".guide-status.in-analysis")).toHaveTextContent("Em análise");
    expect(document.querySelector(".guide-status.denied")).toHaveTextContent("Negado");
  });
});
