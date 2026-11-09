import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountHonoraria from "./AccountHonoraria";
import { getAccountHonoraria } from "../../../services/audit/account/accountHonorariaService";
import { InterfaceConfigurationContext } from "../../../contexts/interfaceConfiguration";

vi.mock("../../../services/audit/account/accountHonorariaService", () => ({
  getAccountHonoraria: vi.fn(),
}));

function renderInGlosaMode(ui, configuration = {}) {
  return render(
    <InterfaceConfigurationContext.Provider
      value={{
        showAuditValues: true,
        loading: false,
        discountQuantityInput: "discounted",
        ...configuration,
      }}
    >
      {ui}
    </InterfaceConfigurationContext.Provider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AccountHonoraria", () => {
  const item = {
    id: "10497",
    accountNumber: "13407",
    procedureCode: "10104020",
    procedureDescription: "Atendimento médico",
    billedQuantity: 1,
    currentValue: 100,
    auditedValue: 0,
    finalValue: 100,
  };

  it("seleciona ocorrência e glosa honorário com seu valor unitário", async () => {
    getAccountHonoraria.mockResolvedValue({ items: [item] });
    const onDiscountItem = vi.fn();
    const onSelectOccurrenceItem = vi.fn();
    renderInGlosaMode(
      <AccountHonoraria
        auditNumber="9885"
        transactionId="1"
        onDiscountItem={onDiscountItem}
        onSelectOccurrenceItem={onSelectOccurrenceItem}
      />,
    );
    await screen.findByText("Atendimento médico");
    fireEvent.click(screen.getByText("Atendimento médico"));
    expect(onSelectOccurrenceItem).toHaveBeenCalledWith(expect.objectContaining({ id: "10497" }));
    expect(screen.getByText("Atendimento médico").closest("tr")).toHaveClass("is-selected");
    fireEvent.click(screen.getByRole("button", { name: "Glosar Item" }));
    expect(onDiscountItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: "10497", unitValue: 100 }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Conta 13407/ }));
    expect(screen.queryByText("Atendimento médico")).not.toBeInTheDocument();
  });

  it("bloqueia glosa em somente leitura e informa totais indisponíveis", async () => {
    getAccountHonoraria.mockResolvedValue({ items: [{ ...item, currentValue: null }] });
    renderInGlosaMode(
      <AccountHonoraria auditNumber="9885" transactionId="1" isReadOnly onDiscountItem={vi.fn()} />,
    );
    await screen.findByText("Atendimento médico");
    expect(screen.getByRole("button", { name: "Glosar Item" })).toBeDisabled();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("informa falha do serviço e não consulta sem transação", async () => {
    getAccountHonoraria.mockRejectedValue(new Error("Honorários indisponíveis"));
    const { rerender } = render(<AccountHonoraria auditNumber="9885" transactionId="1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Honorários indisponíveis");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    getAccountHonoraria.mockClear();
    rerender(<AccountHonoraria auditNumber="9885" transactionId={null} />);
    expect(getAccountHonoraria).not.toHaveBeenCalled();
  });

  it("mostra a mensagem vazia somente após carregar honorários sem resultados", async () => {
    let resolveRequest;
    getAccountHonoraria.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );
    render(<AccountHonoraria auditNumber="9885" transactionId="1" />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await act(async () => resolveRequest({ items: [] }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Nenhum honorário encontrado para esta análise.",
    );
    expect(screen.queryByLabelText("Totais da aba")).not.toBeInTheDocument();
  });

  it("oculta valores monetários sem remover quantidade", async () => {
    getAccountHonoraria.mockResolvedValue({ items: [item] });

    renderInGlosaMode(
      <AccountHonoraria auditNumber="9885" transactionId="1" onDiscountItem={vi.fn()} />,
      { showAuditValues: false },
    );

    await screen.findByText("Atendimento médico");
    expect(screen.getByRole("columnheader", { name: "Qtd. autorizada" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor total" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Valor glosa total" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor final" })).not.toBeInTheDocument();
  });

  it("carrega os pagamentos da análise e os agrupa pela conta de origem", async () => {
    getAccountHonoraria.mockResolvedValue({
      items: [
        {
          id: "10497",
          guideNumber: "390",
          accountNumber: "13407",
          procedureCode: "10104020",
          procedureDescription: "Atendimento médico",
          professionalName: "Clínica Exemplo",
          participationDegree: "Intensivista",
          billedQuantity: 1,
          currentValue: 163.37,
          auditedValue: 0,
          finalValue: 163.37,
        },
        {
          id: "10498",
          guideNumber: "391",
          accountNumber: "13408",
          procedureCode: "10104020",
          procedureDescription: "Consulta em outra conta",
          professionalName: "Clínica Exemplo",
          participationDegree: "Intensivista",
          billedQuantity: 1,
          currentValue: 80,
          auditedValue: 0,
          finalValue: 80,
        },
      ],
    });

    render(
      <AccountHonoraria
        auditNumber="9881"
        transactionId="2138"
        isTotalDiscounted
        onDiscountItem={vi.fn()}
      />,
    );

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Conta 13407/ })).toBeInTheDocument(),
    );
    expect(getAccountHonoraria).toHaveBeenCalledWith("9881", "2138");

    await screen.findByText("Atendimento médico");

    expect(screen.getByText("Atendimento médico")).toBeInTheDocument();
    expect(screen.getByText("Consulta em outra conta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Conta 13408/ })).toBeInTheDocument();
    expect(screen.queryByText("Clínica Exemplo")).not.toBeInTheDocument();
    expect(screen.queryByText("Intensivista")).not.toBeInTheDocument();
    expect(screen.getAllByText(/163,37/).length).toBeGreaterThan(0);
  });

  it("renderiza honorários de toda a análise agrupados por conta", async () => {
    getAccountHonoraria.mockResolvedValue({
      items: [
        { ...item, id: "1", accountNumber: "13407", procedureDescription: "Honorário 1" },
        { ...item, id: "2", accountNumber: "13407", procedureDescription: "Honorário 2" },
        { ...item, id: "3", accountNumber: "13407", procedureDescription: "Último honorário" },
        { ...item, id: "4", accountNumber: "13408", procedureDescription: "Honorário seguinte" },
      ],
    });

    render(<AccountHonoraria auditNumber="9885" transactionId="1" onDiscountItem={vi.fn()} />);

    await screen.findByText("Último honorário");
    const cards = document.querySelectorAll(".account-guides-list > .account-guide");
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector("tbody").children).toHaveLength(3);
    expect(cards[1].querySelector("tbody").children).toHaveLength(1);
    expect(within(cards[1]).getByText("Honorário seguinte")).toBeInTheDocument();
    expect(cards[0].nextElementSibling).toBe(cards[1]);
  });
});
