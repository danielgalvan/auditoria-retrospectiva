import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe, expect, it, vi } from "vitest";

import AccountGeneral from "./AccountGeneral";
import { InterfaceConfigurationContext } from "../../../contexts/interfaceConfiguration";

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

  it("calcula totais de quantidade para cada conta", () => {
    render(
      <AccountGeneral
        items={[
          {
            accountNumber: "12506",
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

    expect(
      screen.getByText(/Qtd\. cobrada: 1 \| Qtd\. glosada: 0 \| Qtd\. autorizada: 1/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Conta 12506/ })).toBeInTheDocument();
    expect(document.querySelector(".guide-status.authorized")).toHaveTextContent(
      "Análise concluída",
    );
  });

  it("remove as colunas monetárias quando a configuração está desmarcada", () => {
    render(
      <InterfaceConfigurationContext.Provider value={{ showAuditValues: false, loading: false }}>
        <AccountGeneral
          items={[
            {
              accountNumber: "12506",
              guideNumber: 330,
              number: "10101012",
              type: "Guia de consulta",
              guideItems: [
                {
                  id: "1",
                  number: "10101012",
                  type: "Consulta",
                  unitValue: 100,
                  currentValue: 100,
                  auditedValue: 0,
                  finalValue: 100,
                  billedQuantity: 1,
                  finalQuantity: 1,
                },
              ],
            },
          ]}
          isTotalDiscounted={false}
          onDiscountItem={vi.fn()}
        />
      </InterfaceConfigurationContext.Provider>,
    );

    expect(screen.getByRole("columnheader", { name: "Qtd. cobrada" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Qtd. autorizada" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor unit." })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor total" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Valor glosa total" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor final" })).not.toBeInTheDocument();
  });

  it("apresenta o status de análise nos cards", () => {
    render(
      <AccountGeneral
        items={[
          { accountNumber: "1", guideNumber: 1, number: "1", type: "Guia", status: "A" },
          { accountNumber: "2", guideNumber: 2, number: "2", type: "Guia", status: "V" },
          { accountNumber: "3", guideNumber: 3, number: "3", type: "Guia", status: "E" },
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

    expect(screen.getByText("Consulta")).toBeInTheDocument();
  });

  it("mantém contas separadas mesmo quando compartilham o mesmo código de guia", () => {
    render(
      <AccountGeneral
        items={[
          {
            accountNumber: "12506",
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
            accountNumber: "12507",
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

    const firstAccount = screen.getByRole("button", { name: /Conta 12506/ });
    const secondAccount = screen.getByRole("button", { name: /Conta 12507/ });
    expect(firstAccount).toBeInTheDocument();
    expect(secondAccount).toBeInTheDocument();
    expect(screen.getByText("Item da conta 12506")).toBeInTheDocument();
    expect(screen.getByText("Item da conta 12507")).toBeInTheDocument();
    fireEvent.click(firstAccount);
    expect(screen.queryByText("Item da conta 12506")).not.toBeInTheDocument();
    expect(screen.getByText("Item da conta 12507")).toBeInTheDocument();
  });

  it("preserva o conjunto de itens individual de cada conta", () => {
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
          {
            accountNumber: "13401",
            number: "13401",
            guideNumber: "390",
            type: "Guia",
            guideItems: [repeatedItem],
          },
          {
            accountNumber: "13407",
            number: "13407",
            guideNumber: "390",
            type: "Guia",
            guideItems: [repeatedItem],
          },
        ]}
        isTotalDiscounted={false}
        onDiscountItem={vi.fn()}
      />,
    );

    expect(screen.getAllByText("Item repetido")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Conta 13401/ }));
    expect(screen.getAllByText("Item repetido")).toHaveLength(1);
  });
});
