import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AuditTechnicalData from "./AuditTechnicalData";

afterEach(cleanup);

describe("AuditTechnicalData", () => {
  it("exibe os dados da auditoria e estiliza o status conhecido", () => {
    render(
      <AuditTechnicalData
        data={{
          auditNumber: 9885,
          status: "Atendimento cancelado",
          periodStart: "01/10/2026",
          periodEnd: "06/10/2026",
          amountCalculated: "100,00",
          amountDiscounted: "20,00",
          amountReleased: "80,00",
          auditor: "Daniel",
        }}
      />,
    );

    expect(screen.getByText("9885")).toBeInTheDocument();
    expect(screen.getByText("01/10/2026 – 06/10/2026")).toBeInTheDocument();
    expect(screen.getByText("Atendimento cancelado")).toHaveStyle({
      "--status-color": "#111111",
      "--status-text-color": "#ffffff",
    });
    expect(screen.getByText("20,00")).toHaveClass("value-danger");
  });

  it("usa valores neutros quando os dados estão ausentes ou o status é desconhecido", () => {
    render(<AuditTechnicalData data={{ status: "status externo" }} />);

    expect(screen.getByText("status externo")).toHaveStyle({
      "--status-color": "#a4a4a4",
      "--status-text-color": "#172116",
    });
    expect(screen.getByText("Período").parentElement).toHaveTextContent("—");
  });
});
