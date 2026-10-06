import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import BeneficiaryData from "./BeneficiaryData";

afterEach(cleanup);

describe("BeneficiaryData", () => {
  it("apresenta dados e valores padrão para campos opcionais", () => {
    render(
      <BeneficiaryData
        data={{ beneficiary: "Maria Silva", cardNumber: "12345", age: 37, gender: "F" }}
      />,
    );

    expect(screen.getByText("Maria Silva")).toBeInTheDocument();
    expect(screen.getByText("12345")).toBeInTheDocument();
    expect(screen.getByText("37")).toBeInTheDocument();
    expect(screen.getByText("F")).toBeInTheDocument();
    expect(screen.getByText("N/A")).toBeInTheDocument();
  });

  it("mostra fallback quando nenhum dado foi carregado", () => {
    render(<BeneficiaryData />);

    expect(screen.getAllByText("Informar Valor")).toHaveLength(3);
    expect(screen.getAllByText("N/A")).toHaveLength(2);
  });
});
