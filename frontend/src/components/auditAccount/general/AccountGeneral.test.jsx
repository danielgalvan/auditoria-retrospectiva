import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe, expect, it, vi } from "vitest";

import AccountGeneral from "./AccountGeneral";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AccountGeneral", () => {
  it("recalcula o espaço da lista ao recolher os detalhes sem depender do scroll", () => {
    let detailsExpanded = true;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function () {
      const top = this.classList?.contains("account-general") ? (detailsExpanded ? 200 : 100) : 500;
      return {
        bottom: top + 300,
        height: 300,
        left: 0,
        right: 600,
        top,
        width: 600,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    });

    const props = {
      items: [{ guideNumber: 330, number: "10101012", type: "Guia de consulta" }],
      isTotalDiscounted: false,
      onDiscountItem: vi.fn(),
    };
    const { container, rerender } = render(<AccountGeneral {...props} isDetailsExpanded />);
    const accountGeneral = container.querySelector(".account-general");

    expect(accountGeneral.style.getPropertyValue("--account-guide-list-max-height")).toBe("292px");

    detailsExpanded = false;
    rerender(<AccountGeneral {...props} isDetailsExpanded={false} />);

    expect(accountGeneral.style.getPropertyValue("--account-guide-list-max-height")).toBe("392px");
  });

  it("calcula totais quando a API retorna valores monetários numéricos", () => {
    render(
      <AccountGeneral
        items={[
          {
            guideNumber: 330,
            number: "10101012",
            type: "Guia de consulta",
            status: "V",
            guideItems: [
              {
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
              },
            ],
          },
        ]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    expect(screen.getByText(/Valor total: R\$\s*135,00/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Guia 330.*Guia de consulta/ })).toBeInTheDocument();
    expect(document.querySelector(".guide-status.authorized")).toHaveTextContent(
      "Análise concluída",
    );
  });

  it("apresenta o status de análise nos cards", () => {
    render(
      <AccountGeneral
        items={[
          { guideNumber: 1, number: "1", type: "Guia", status: "A" },
          { guideNumber: 2, number: "2", type: "Guia", status: "V" },
          { guideNumber: 3, number: "3", type: "Guia", status: "E" },
        ]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    expect(screen.getByText("Pendente de análise")).toBeInTheDocument();
    expect(screen.getByText("Análise concluída")).toBeInTheDocument();
    expect(document.querySelector(".guide-status.denied")).toHaveTextContent(
      "Impede o andamento da análise",
    );
  });

  it("exibe itens de uma conta que não possui guia gerada", () => {
    render(
      <AccountGeneral
        items={[
          {
            number: "12506",
            guideNumber: "12506",
            groupLabel: "Conta",
            type: "Guia de honorário individual",
            guideStatus: "",
            guideItems: [
              {
                id: "4",
                number: "10101012",
                date: "11/09/2026",
                startTime: "09:30",
                table: "8",
                type: "Consulta",
                currentValue: 326.74,
                auditedValue: 0,
                finalValue: 326.74,
                unitValue: 326.74,
                billedQuantity: 1,
                finalQuantity: 1,
              },
            ],
          },
        ]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Conta 12506/ }));

    expect(screen.getByText("Consulta")).toBeInTheDocument();
  });

  it("agrupa todas as contas que compartilham o mesmo código de guia", () => {
    render(
      <AccountGeneral
        items={[
          {
            number: "12506",
            guideNumber: "1545803339",
            type: "Guia de honorário individual",
            guideItems: [
              {
                id: "4",
                number: "1",
                type: "Item da conta 12506",
                currentValue: 10,
                auditedValue: 0,
                finalValue: 10,
              },
            ],
          },
          {
            number: "12507",
            guideNumber: "1545803339",
            type: "Guia de honorário individual",
            guideItems: [
              {
                id: "7",
                number: "2",
                type: "Item da conta 12507",
                currentValue: 20,
                auditedValue: 0,
                finalValue: 20,
              },
            ],
          },
        ]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    const guides = screen.getAllByRole("button", { name: /Guia 1545803339/ });
    expect(guides).toHaveLength(1);
    fireEvent.click(guides[0]);
    expect(screen.getByText("Item da conta 12506")).toBeInTheDocument();
    expect(screen.getByText("Item da conta 12507")).toBeInTheDocument();
  });

  it("não duplica os itens da guia quando mais de uma conta envia o mesmo conjunto", () => {
    const repeatedItem = {
      id: "43",
      number: "10104020",
      type: "Item repetido",
      currentValue: 163.37,
      auditedValue: 0,
      finalValue: 163.37,
    };
    render(
      <AccountGeneral
        items={[
          { number: "13401", guideNumber: "390", type: "Guia", guideItems: [repeatedItem] },
          { number: "13407", guideNumber: "390", type: "Guia", guideItems: [repeatedItem] },
        ]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Guia 390/ }));

    expect(screen.getAllByText("Item repetido")).toHaveLength(1);
  });
});
