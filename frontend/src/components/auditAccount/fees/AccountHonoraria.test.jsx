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
