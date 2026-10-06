import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountHonoraria from "./AccountHonoraria";
import { getAccountHonoraria } from "../../../services/accountHonorariaService";

vi.mock("../../../services/accountHonorariaService", () => ({
  getAccountHonoraria: vi.fn(),
}));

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
    render(
      <AccountHonoraria
        auditNumber="9885"
        accountNumber="13407"
        transactionId="1"
        onDiscountItem={onDiscountItem}
        onSelectOccurrenceItem={onSelectOccurrenceItem}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Conta 13407/ }));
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
    render(
      <AccountHonoraria
        auditNumber="9885"
        accountNumber="13407"
        transactionId="1"
        isReadOnly
        onDiscountItem={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Conta 13407/ }));
    expect(screen.getByRole("button", { name: "Glosar Item" })).toBeDisabled();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("informa falha do serviço e não consulta sem transação", async () => {
    getAccountHonoraria.mockRejectedValue(new Error("Honorários indisponíveis"));
    const { rerender } = render(
      <AccountHonoraria auditNumber="9885" accountNumber="13407" transactionId="1" />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Honorários indisponíveis");
    getAccountHonoraria.mockClear();
    rerender(<AccountHonoraria auditNumber="9885" accountNumber="13407" transactionId={null} />);
    expect(getAccountHonoraria).not.toHaveBeenCalled();
  });
  it("carrega pagamentos reais e os agrupa pela conta", async () => {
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
      ],
    });

    render(
      <AccountHonoraria
        auditNumber="9881"
        accountNumber="13407"
        transactionId="2138"
        isTotalDiscounted
        onDiscountItem={vi.fn()}
      />,
    );

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Conta 13407/ })).toBeInTheDocument(),
    );
    expect(getAccountHonoraria).toHaveBeenCalledWith("9881", "13407", "2138");

    fireEvent.click(screen.getByRole("button", { name: /Conta 13407/ }));

    expect(screen.getByText("Atendimento médico")).toBeInTheDocument();
    expect(screen.getByText("Clínica Exemplo")).toBeInTheDocument();
    expect(screen.getByText("Intensivista")).toBeInTheDocument();
    expect(screen.getAllByText(/163,37/).length).toBeGreaterThan(0);
  });
});
